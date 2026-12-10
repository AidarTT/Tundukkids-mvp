// Модуль «Контент и тесты»: уроки по темам учителя, тесты с проверкой на сервере, учебники.
import { requireStudent } from './identity.js';

export default function content(app, { db, ref, bus, services }) {
  const lessonsFor = (studentId) => {
    const st = db.students.get(studentId);
    const mode = services.profile.modeFor(st.grade).mode;
    return ref.lessons.filter((l) => l.mode === mode).map((l) => ({
      ...l, teacher: ref.teachers[l.subject] || 'Учитель', source: 'тема из «Күндөлүк» (мок)',
      watched: db.watched.has(`${studentId}:${l.id}`),
      reward: { xp: ref.rules['lesson.watched'].xp + ref.rules['test.excellent'].xp }
    }));
  };
  services.content = { lessonsFor };

  app.get('/api/lessons', { preHandler: requireStudent(db) }, async (req) => lessonsFor(req.user.sub));

  app.get('/api/lessons/:id', { preHandler: requireStudent(db) }, async (req, reply) => {
    const l = lessonsFor(req.user.sub).find((x) => x.id === req.params.id);
    return l || reply.code(404).send({ error: 'not_found' });
  });

  // Просмотр засчитывается по серверной отметке прогресса (не меньше 90%)
  app.post('/api/lessons/:id/progress', { preHandler: requireStudent(db) }, async (req, reply) => {
    const l = ref.lessons.find((x) => x.id === req.params.id);
    if (!l) return reply.code(404).send({ error: 'not_found' });
    const progress = Number(req.body?.progress || 0);
    if (progress >= 0.9 && !db.watched.has(`${req.user.sub}:${l.id}`)) {
      db.watched.add(`${req.user.sub}:${l.id}`);
      bus.publish('lesson.watched', { studentId: req.user.sub, lessonId: l.id, subject: l.subject });
      return { watched: true, reward: ref.rules['lesson.watched'] };
    }
    return { watched: db.watched.has(`${req.user.sub}:${l.id}`) };
  });

  // Вопросы без правильных ответов
  app.get('/api/tests/:id', { preHandler: requireStudent(db) }, async (req, reply) => {
    const t = ref.tests[req.params.id];
    if (!t) return reply.code(404).send({ error: 'not_found' });
    return { id: req.params.id, questions: t.map((q, i) => ({ index: i, q: q.q, options: q.options })) };
  });

  // Мгновенная проверка одного ответа (для экрана «Верно!» / «Почти!»)
  app.post('/api/tests/:id/check', { preHandler: requireStudent(db) }, async (req, reply) => {
    const t = ref.tests[req.params.id];
    const q = t?.[Number(req.body?.index)];
    if (!q) return reply.code(404).send({ error: 'not_found' });
    return { correct: Number(req.body?.choice) === q.correct, correctIndex: q.correct, explain: q.explain };
  });

  // Итог теста. Оценки в журнал нет: результат — «тема понята» для учителя и XP для ребёнка
  app.post('/api/tests/:id/submit', { preHandler: requireStudent(db) }, async (req, reply) => {
    const t = ref.tests[req.params.id];
    if (!t) return reply.code(404).send({ error: 'not_found' });
    const answers = req.body?.answers || [];
    const right = t.reduce((n, q, i) => n + (Number(answers[i]) === q.correct ? 1 : 0), 0);
    const score = right / t.length;
    const lesson = ref.lessons.find((l) => l.testId === req.params.id);
    db.attempts.push({ studentId: req.user.sub, testId: req.params.id, right, total: t.length, at: new Date().toISOString() });
    const rule = score >= 0.9 ? 'test.excellent' : score >= 0.7 ? 'test.passed' : null;
    // первая успешная попытка — по ключу теста, повтор не начисляет
    const result = rule ? services.game.award(req.user.sub, rule, `test:${req.params.id}`, { subject: lesson?.subject }) : null;
    return {
      right, total: t.length, score, understood: score >= 0.7,
      award: result && !result.duplicate ? { xp: result.entry.xp, coins: result.entry.coins } : null,
      alreadyCounted: Boolean(result?.duplicate),
      achievements: result?.unlocked?.map((a) => ({ title: a.title, emoji: a.emoji, unlocksTheme: a.unlocksTheme })) || [],
      level: services.game.levelInfo(db.students.get(req.user.sub))
    };
  });

  // Электронные учебники (каталог «Окуу китеби», мок)
  app.get('/api/textbooks', { preHandler: requireStudent(db) }, async (req) => {
    const st = db.students.get(req.user.sub);
    const mode = services.profile.modeFor(st.grade).mode;
    return ref.subjects[mode].map((s, i) => ({ id: `book-${mode}-${i}`, title: `${s} ${st.grade}`, subject: s, chapters: 12, cover: ['#3A5BFF', '#FF8A3D', '#20C997', '#8A4DFF', '#FF4FA3'][i % 5], source: '«Окуу китеби» (мок)' }));
  });

  app.post('/api/textbooks/:id/chapters/:n/read', { preHandler: requireStudent(db) }, async (req) => {
    bus.publish('chapter.read', { studentId: req.user.sub, bookId: req.params.id, chapter: Number(req.params.n) });
    return { ok: true, reward: ref.rules['chapter.read'] };
  });
}

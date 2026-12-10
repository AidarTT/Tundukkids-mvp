// Старшеклассники: пробный ОРТ, профориентация, каталог вузов.
// В бою: банк заданий и шкала — от ЦООМО, вузы и проходные баллы — из открытых данных Минобрнауки и самих вузов.
import { requireStudent } from './identity.js';
import { ortSections, ortMax, ortExamDate, ortTrial, directions, careerQuiz, universities } from '../data/senior.js';

const daysUntil = (d) => Math.max(0, Math.ceil((new Date(d) - Date.now()) / 86400000));
// Шкала пробного теста: доля верных → балл 60…245 (условно, мок)
const toScale = (pct) => Math.round(60 + (ortMax - 60) * pct);
const BASE_SCORE = 168; // прогноз до первой попытки (мок)

export default function senior(app, { db, services }) {
  db.ortAttempts ??= new Map();
  db.career ??= new Map();

  const attempts = (id) => db.ortAttempts.get(id) || [];
  function ortSummary(id) {
    const list = attempts(id);
    const best = list.length ? Math.max(...list.map((a) => a.score)) : null;
    const last = list[list.length - 1] || null;
    // владение разделом: последняя попытка, иначе стартовые оценки
    const start = { math: 0.78, analogy: 0.74, reading: 0.8, grammar: 0.55 };
    const sections = ortSections.map((s) => {
      const r = last?.bySection.find((x) => x.key === s.key);
      return { ...s, mastery: r ? r.right / r.total : start[s.key] };
    });
    const weakest = [...sections].sort((a, b) => a.mastery - b.mastery)[0];
    const predicted = best ?? BASE_SCORE;
    return { daysLeft: daysUntil(ortExamDate), examDate: ortExamDate, max: ortMax, predicted, best, last: last && { score: last.score, at: last.at }, readiness: Math.min(0.98, predicted / ortMax + 0.04), weakest: weakest.title, sections, attempts: list.slice(-5).reverse().map((a) => ({ score: a.score, at: a.at, right: a.right, total: a.total })) };
  }

  // ---------- ОРТ ----------
  app.get('/api/ort', { preHandler: requireStudent(db) }, async (req) => ortSummary(req.user.sub));

  app.get('/api/ort/trial', { preHandler: requireStudent(db) }, async () => ({
    id: ortTrial.id, title: ortTrial.title, minutes: ortTrial.minutes, max: ortMax,
    sections: ortSections,
    questions: ortTrial.questions.map(({ a, explain, ...q }) => q) // без ответов
  }));

  app.post('/api/ort/trial', { preHandler: requireStudent(db) }, async (req, reply) => {
    const answers = req.body?.answers || {};
    if (typeof answers !== 'object') return reply.code(400).send({ error: 'bad_answers' });
    const review = ortTrial.questions.map((q) => {
      const chosen = Number.isInteger(answers[q.id]) ? answers[q.id] : null;
      return { id: q.id, section: q.section, q: q.q, chosen, correctIndex: q.a, correct: chosen === q.a, options: q.options, explain: q.explain };
    });
    const right = review.filter((r) => r.correct).length;
    const bySection = ortSections.map((s) => { const rs = review.filter((r) => r.section === s.key); return { key: s.key, title: s.title, emoji: s.emoji, right: rs.filter((r) => r.correct).length, total: rs.length }; });
    const score = toScale(right / review.length);
    const attempt = { score, right, total: review.length, bySection, at: new Date().toISOString() };
    db.ortAttempts.set(req.user.sub, [...attempts(req.user.sub), attempt]);
    const award = services.game.award(req.user.sub, 'ort.trial', `ort:${req.user.sub}:${attempts(req.user.sub).length}`, {});
    const summary = ortSummary(req.user.sub);
    return { score, max: ortMax, right, total: review.length, bySection, review, award: award && !award.duplicate && !award.limited ? award : null, summary, unisPassed: passedCount(score) };
  });

  // ---------- профориентация ----------
  app.get('/api/career/quiz', { preHandler: requireStudent(db) }, async () => careerQuiz.map((q) => ({ id: q.id, q: q.q, options: q.options.map(([t]) => t) })));

  app.get('/api/career', { preHandler: requireStudent(db) }, async (req) => db.career.get(req.user.sub) || null);

  app.post('/api/career', { preHandler: requireStudent(db) }, async (req, reply) => {
    const answers = req.body?.answers || {};
    const score = Object.fromEntries(Object.keys(directions).map((k) => [k, 0]));
    let answered = 0;
    for (const q of careerQuiz) {
      const i = answers[q.id];
      if (!Number.isInteger(i) || !q.options[i]) continue;
      score[q.options[i][1]] += 1; answered += 1;
    }
    if (answered < careerQuiz.length) return reply.code(400).send({ error: 'incomplete', message: 'Ответь на все вопросы' });
    // как часто направление могло выпасть — для честного процента
    const possible = Object.fromEntries(Object.keys(directions).map((k) => [k, careerQuiz.filter((q) => q.options.some((o) => o[1] === k)).length]));
    const list = Object.entries(directions).map(([key, d]) => ({ key, ...d, pct: Math.round((score[key] / possible[key]) * 100) }))
      .sort((a, b) => b.pct - a.pct);
    const result = { at: new Date().toISOString(), top: list[0].key, directions: list };
    db.career.set(req.user.sub, result);
    const award = services.game.award(req.user.sub, 'career.done', `career:${req.user.sub}`, {});
    return { ...result, award: award && !award.duplicate ? award : null };
  });

  // ---------- вузы ----------
  function uniView(u, myScore) {
    const programs = u.programs.map(([title, direction, grant, contract]) => ({ title, direction, directionTitle: directions[direction].title, grant, contract, passes: myScore >= grant, gap: Math.max(0, grant - myScore) }));
    return { id: u.id, name: u.name, short: u.short, city: u.city, type: u.type, color: u.color, programs, minGrant: Math.min(...programs.map((p) => p.grant)), passesAny: programs.some((p) => p.passes) };
  }
  function passedCount(score) { return universities.filter((u) => u.programs.some((p) => score >= p[2])).length; }

  app.get('/api/universities', { preHandler: requireStudent(db) }, async (req) => {
    const myScore = ortSummary(req.user.sub).predicted;
    const { direction, passing, city } = req.query || {};
    let list = universities.map((u) => uniView(u, myScore));
    if (direction && directions[direction]) list = list.filter((u) => u.programs.some((p) => p.direction === direction)).map((u) => ({ ...u, programs: [...u.programs].sort((a, b) => (b.direction === direction) - (a.direction === direction)) }));
    if (city) list = list.filter((u) => u.city === city);
    if (passing === '1') list = list.filter((u) => u.programs.some((p) => p.passes && (!direction || p.direction === direction)));
    list.sort((a, b) => b.passesAny - a.passesAny || a.minGrant - b.minGrant);
    const career = db.career.get(req.user.sub);
    return { myScore, scoreSource: ortSummary(req.user.sub).best ? 'лучший пробный ОРТ' : 'прогноз', directions: Object.entries(directions).map(([key, d]) => ({ key, title: d.title, emoji: d.emoji })), recommended: career?.top || null, cities: [...new Set(universities.map((u) => u.city))], list };
  });

  app.get('/api/universities/:id', { preHandler: requireStudent(db) }, async (req, reply) => {
    const u = universities.find((x) => x.id === req.params.id);
    if (!u) return reply.code(404).send({ error: 'not_found' });
    const myScore = ortSummary(req.user.sub).predicted;
    return { ...uniView(u, myScore), myScore, career: db.career.get(req.user.sub)?.top || null };
  });

  services.senior = { ortSummary };
}

// BFF: главный экран одним запросом, свой набор блоков для каждого режима.
import { requireStudent } from './identity.js';
import { requireRole } from '../core/auth.js';

export default function bff(app, { db, ref, services }) {
  app.get('/api/home', { preHandler: requireStudent(db) }, async (req) => {
    const id = req.user.sub;
    const me = services.profile.get(id);
    const diary = services.diary.forStudent(id);
    const lessons = services.content.lessonsFor(id);
    const catalog = services.rewards.catalogFor(id).filter((r) => !r.locked);
    const nextReward = catalog.filter((r) => !r.affordable).sort((a, b) => a.missing - b.missing)[0] || catalog[0] || null;
    const notifications = (db.notifications.get(id) || []).filter((n) => !n.read);
    const latestGrade = diary.grades[0] || null;
    const base = { me, notifications: notifications.length, latestGrade, nextReward, updatedAt: diary.updatedAt };

    if (me.mode === 'kids') {
      const doneToday = lessons.filter((l) => l.watched).length;
      return { ...base, pet: { name: 'Илби', fullness: Math.min(3, doneToday + 1), joy: 3, hungry: doneToday === 0 }, lessons, tiles: ['diary', 'games', 'stickers', 'books'] };
    }
    if (me.mode === 'senior') {
      return { ...base, today: diary.today, average: diary.average, ort: { readiness: 0.72, daysLeft: daysUntil('2027-05-16'), weakest: 'Практическая грамматика', predicted: 168 }, lessons };
    }
    const prog = db.questProgress.get(`${id}:${new Date().toISOString().slice(0, 10)}`) || {};
    return { ...base, lessons, classQuest: { title: `Квест класса ${me.className}`, done: 340 + (prog['q-lessons'] || 0), target: 500, daysLeft: 2 } };
  });

  // Недельный отчёт родителю в Түндүке
  app.get('/api/parent/report', { preHandler: requireRole('parent') }, async (req) => {
    const parent = db.parents.get(req.user.sub);
    db.accessLog.push({ by: req.user.sub, what: 'report', at: new Date().toISOString() });
    return parent.children.map((cid) => {
      const st = db.students.get(cid);
      const mode = services.profile.modeFor(st.grade);
      const attempts = db.attempts.filter((a) => a.studentId === cid);
      const avg = attempts.length ? Math.round((attempts.reduce((s, a) => s + a.right / a.total, 0) / attempts.length) * 100) : null;
      return { id: cid, name: st.name, className: `${st.grade} «${st.letter}»`, mode: mode.mode, modeTitle: mode.title, linked: db.consents.has(cid), lessons: [...db.watched].filter((w) => w.startsWith(cid)).length, testsAvg: avg, ...services.game.levelInfo(st) };
    });
  });

  function daysUntil(date) { return Math.max(0, Math.ceil((Date.parse(date) - Date.now()) / 86400000)); }
}

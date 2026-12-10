// Модуль «Профиль и режим»: режим приложения определяется классом из «Күндөлүк», ребёнок его не выбирает.
import { requireStudent } from './identity.js';

export default function profile(app, { db, ref, services }) {
  const modeFor = (grade) => ref.modeByGrade.find((m) => grade >= m.from && grade <= m.to) || ref.modeByGrade[1];

  const get = (studentId) => {
    const st = db.students.get(studentId);
    const mode = modeFor(st.grade);
    return {
      id: st.id, name: st.name, lastName: st.lastName, grade: st.grade, letter: st.letter,
      className: `${st.grade} «${st.letter}»`, school: db.schools.get(st.schoolId).name,
      mode: mode.mode, modeTitle: mode.title, assessment: mode.assessment,
      theme: st.theme, frame: st.frame,
      ...services.game.levelInfo(st)
    };
  };

  services.profile = { modeFor, get };

  app.get('/api/me', { preHandler: requireStudent(db) }, async (req) => get(req.user.sub));

  app.get('/api/styles', { preHandler: requireStudent(db) }, async (req) => {
    const st = db.students.get(req.user.sub);
    const unlocked = db.unlockedThemes.get(st.id) || new Set();
    return {
      current: st.theme,
      themes: ref.themes.map((t) => ({ ...t, open: t.open || unlocked.has(t.id) })),
      stickers: st.stickers, outfits: st.outfits
    };
  });

  app.put('/api/me/style', { preHandler: requireStudent(db) }, async (req, reply) => {
    const st = db.students.get(req.user.sub);
    const theme = ref.themes.find((t) => t.id === req.body?.theme);
    const unlocked = db.unlockedThemes.get(st.id) || new Set();
    if (!theme) return reply.code(404).send({ error: 'no_theme' });
    if (!theme.open && !unlocked.has(theme.id)) return reply.code(403).send({ error: 'locked', message: `Откроется за ${theme.need}` });
    st.theme = theme.id;
    return { theme: st.theme };
  });
}

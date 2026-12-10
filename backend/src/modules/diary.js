// Модуль «Дневник»: витрина оценок и расписания. Читается только из своей копии;
// обновляется событиями из адаптера «Күндөлүк».
import { requireStudent } from './identity.js';

export default function diary(app, { db, ref, bus, services }) {
  bus.subscribe('grade.created', (e) => {
    if (db.grades.some((g) => g.id === e.gradeId)) return; // повторная доставка
    db.grades.push({ id: e.gradeId, studentId: e.studentId, date: e.date, subject: e.subject, value: e.value, quality: e.quality, icon: e.icon, kind: e.kind || 'текущая' });
  });

  const forStudent = (studentId) => {
    const st = db.students.get(studentId);
    const mode = services.profile.modeFor(st.grade).mode;
    const grades = db.grades.filter((g) => g.studentId === studentId).sort((a, b) => b.date.localeCompare(a.date));
    const numeric = grades.filter((g) => g.value != null);
    const average = numeric.length ? Math.round((numeric.reduce((s, g) => s + g.value, 0) / numeric.length) * 10) / 10 : null;
    const today = ref.schedule[mode].map(([time, subject, room]) => ({ time, subject, room, teacher: ref.teachers[subject], grade: grades.find((g) => g.subject === subject && g.date === new Date().toISOString().slice(0, 10))?.value ?? null }));
    return { mode, grades: grades.map((g) => ({ ...g, teacher: ref.teachers[g.subject] })), average, today, updatedAt: new Date().toISOString(), source: 'Э-Күндөлүк (мок)' };
  };

  services.diary = { forStudent };

  app.get('/api/diary', { preHandler: requireStudent(db) }, async (req) => forStudent(req.user.sub));
}

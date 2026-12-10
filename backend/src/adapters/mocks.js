// Мок-адаптеры внешних систем. В бою каждый ходит в СЦВ «Түндүк» (или к партнёру напрямую)
// через очередь с лимитом запросов, повторами и circuit breaker.
import { newId } from '../core/auth.js';

export default function adapters(app, { db, bus, services, log }) {
  // «Э-Күндөлүк»: новая оценка → событие grade.created
  function emitGrade({ studentId, subject, value = null, quality = null, kind = 'текущая' }) {
    const st = db.students.get(studentId);
    if (!st) throw new Error('unknown student');
    const gradeId = newId('kdl');
    return bus.publish('grade.created', { id: `grade.created:${gradeId}`, gradeId, studentId, subject, value, quality, icon: quality ? '☀️' : undefined, kind, date: new Date().toISOString().slice(0, 10) });
  }

  // «Тулпар»: пополнение школьной карты (мок API партнёра)
  function tulparTopUp(studentId, orderId) {
    log.info({ studentId, orderId }, 'Тулпар: пополнение школьного проездного (мок)');
    return { ok: true, message: 'Проездной на месяц зачислен на карту «Тулпар» (мок)' };
  }

  services.kundoluk = { emitGrade };
  services.partners = { tulparTopUp };

  // Ручки для демонстрации: «учитель поставил оценку»
  app.post('/api/dev/kundoluk/grade', async (req, reply) => {
    if (process.env.DEV_TOOLS === 'off') return reply.code(404).send();
    const { studentId = 'stu-nursultan', subject = 'Алгебра', value = 5, quality = null } = req.body || {};
    return emitGrade({ studentId, subject, value: quality ? null : value, quality });
  });

  // Автосимуляция потока оценок (SIMULATE_GRADES=1)
  if (process.env.SIMULATE_GRADES === '1') {
    const subjects = { 'stu-nursultan': ['Алгебра', 'История', 'Биология'], 'stu-alina': ['Физика', 'Химия'], 'stu-aigerim': ['Математика'] };
    setInterval(() => {
      const ids = Object.keys(subjects);
      const sid = ids[Math.floor(Math.random() * ids.length)];
      const subject = subjects[sid][Math.floor(Math.random() * subjects[sid].length)];
      if (sid === 'stu-aigerim') emitGrade({ studentId: sid, subject, quality: 'Молодец!' });
      else emitGrade({ studentId: sid, subject, value: Math.random() > 0.4 ? 5 : 4 });
    }, Number(process.env.SIMULATE_EVERY_MS || 60000)).unref();
  }
}

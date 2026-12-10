// Модуль «Уведомления»: ребёнку — в TundukKids, родителю — через основной «Түндүк».
// Тихие часы 21:30–07:00 (кроме срочных): уведомление копится и показывается утром.
import { requireStudent } from './identity.js';
import { requireRole } from '../core/auth.js';

export default function notify(app, { db, bus, services }) {
  const quiet = () => { const h = new Date().getHours() + new Date().getMinutes() / 60; return h >= 21.5 || h < 7; };

  function send(userId, { title, body, kind = 'info', ...rest }) {
    const list = db.notifications.get(userId) || [];
    list.unshift({ id: `ntf-${Date.now()}-${list.length}`, title, body, kind, ...rest, at: new Date().toISOString(), read: false, delayed: quiet() && kind !== 'approval' });
    db.notifications.set(userId, list.slice(0, 100));
  }
  services.notify = { send };

  bus.subscribe('grade.created', (e) => {
    const consent = db.consents.get(e.studentId);
    const text = e.value != null ? `${e.subject}: ${e.value}` : `${e.subject}: ${e.quality}`;
    send(e.studentId, { title: 'Новая оценка', body: text, kind: 'grade' });
    if (consent) send(consent.parentId, { title: `${db.students.get(e.studentId).name}: новая оценка`, body: text, kind: 'grade' });
  });

  app.get('/api/notifications', { preHandler: requireStudent(db) }, async (req) => db.notifications.get(req.user.sub) || []);
  app.post('/api/notifications/read', { preHandler: requireStudent(db) }, async (req) => { (db.notifications.get(req.user.sub) || []).forEach((n) => { n.read = true; }); return { ok: true }; });
  app.get('/api/parent/notifications', { preHandler: requireRole('parent') }, async (req) => db.notifications.get(req.user.sub) || []);
}

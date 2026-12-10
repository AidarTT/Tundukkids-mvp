// Модуль «Идентификация»: QR → родитель подтверждает в Түндүке → ребёнок задаёт PIN.
// В бою личности приходят из ЕСИ, а подтверждение родителя — из основного приложения «Түндүк».
import { randomBytes, randomInt } from 'node:crypto';
import { signToken, verifyToken, hashPin, checkPin, weakPin, newId, requireRole } from '../core/auth.js';

const QR_TTL_MS = 5 * 60 * 1000;
const MAX_PIN_FAILS = 5;

export default function identity(app, { db, services }) {
  // 1. Устройство ребёнка запрашивает одноразовую сессию для QR
  app.post('/api/auth/qr', async (req) => {
    const deviceId = req.body?.deviceId || newId('dev');
    const sessionId = newId('qr');
    const code = String(randomInt(100000, 999999));
    db.qrSessions.set(sessionId, { code, status: 'pending', deviceId, expiresAt: Date.now() + QR_TTL_MS });
    return { sessionId, deviceId, code, qr: `tunduk-kids://enroll/${sessionId}`, expiresAt: new Date(Date.now() + QR_TTL_MS).toISOString() };
  });

  // 2. Устройство опрашивает статус (в бою — push или WebSocket)
  app.get('/api/auth/qr/:sessionId', async (req, reply) => {
    const s = db.qrSessions.get(req.params.sessionId);
    if (!s) return reply.code(404).send({ error: 'not_found' });
    if (s.status === 'pending' && Date.now() > s.expiresAt) s.status = 'expired';
    if (s.status !== 'approved') return { status: s.status };
    const st = db.students.get(s.studentId);
    return { status: 'approved', student: { name: st.name, grade: st.grade, letter: st.letter }, enrollToken: signToken({ type: 'enroll', sub: s.studentId, device: s.deviceId }, 10 * 60) };
  });

  // Мок входа родителя через ЕСИ / Түндүк
  app.post('/api/parent/login', async (req, reply) => {
    const parent = [...db.parents.values()].find((p) => p.pin === (req.body?.pin || '21503199000000'));
    if (!parent) return reply.code(401).send({ error: 'unknown_parent' });
    return { token: signToken({ role: 'parent', sub: parent.id, name: parent.name }, 12 * 3600), parent: { id: parent.id, name: parent.name } };
  });

  app.get('/api/parent/children', { preHandler: requireRole('parent') }, async (req) => {
    const parent = db.parents.get(req.user.sub);
    return parent.children.map((id) => {
      const st = db.students.get(id);
      const mode = services.profile.modeFor(st.grade);
      return { id, name: st.name, grade: st.grade, letter: st.letter, school: db.schools.get(st.schoolId).name, mode: mode.mode, modeTitle: mode.title, linked: db.consents.has(id) };
    });
  });

  // 3. Родитель в Түндүке вводит код (или сканирует QR), выбирает ребёнка и даёт согласие
  app.post('/api/parent/qr/confirm', { preHandler: requireRole('parent') }, async (req, reply) => {
    const { code, studentId, rewardsNeedApproval = true, dailyMinutes = 60 } = req.body || {};
    const parent = db.parents.get(req.user.sub);
    if (!parent.children.includes(studentId)) return reply.code(403).send({ error: 'not_your_child' });
    const entry = [...db.qrSessions.entries()].find(([, s]) => s.code === String(code) && s.status === 'pending' && Date.now() < s.expiresAt);
    if (!entry) return reply.code(404).send({ error: 'code_not_found', message: 'Код не найден или истёк' });
    const [sessionId, s] = entry;
    s.status = 'approved';
    s.studentId = studentId;
    db.consents.set(studentId, { parentId: parent.id, scopes: ['diary', 'textbooks', 'rewards'], rewardsNeedApproval, dailyMinutes, givenAt: new Date().toISOString() });
    return { ok: true, sessionId };
  });

  // Демо-режим (DEV_TOOLS не 'off'): PIN моковый — подходят любые 4 цифры, без блокировок,
  // а устройство восстанавливается после перезапуска сервера (данные мока живут в памяти).
  const demo = () => process.env.DEV_TOOLS !== 'off' && process.env.MOCK_PIN !== 'off';
  const pin4 = (pin) => /^\d{4}$/.test(String(pin ?? ''));
  function ensureConsent(studentId) {
    if (db.consents.has(studentId)) return;
    const parent = [...db.parents.values()].find((p) => p.children.includes(studentId));
    db.consents.set(studentId, { parentId: parent?.id, scopes: ['diary', 'textbooks', 'rewards'], rewardsNeedApproval: true, dailyMinutes: 60, givenAt: new Date().toISOString() });
  }

  // 4. Ребёнок задаёт PIN — устройство привязывается к нему
  app.post('/api/auth/pin', async (req, reply) => {
    const { enrollToken, pin } = req.body || {};
    const t = verifyToken(enrollToken);
    if (!t || t.type !== 'enroll') return reply.code(401).send({ error: 'bad_enroll_token' });
    const st = db.students.get(t.sub);
    if (!pin4(pin)) return reply.code(400).send({ error: 'weak_pin', message: 'Нужно 4 цифры' });
    if (!demo()) {
      const weak = weakPin(pin, Number(st.pin.slice(5, 9)) || null);
      if (weak) return reply.code(400).send({ error: 'weak_pin', message: weak });
    }
    const refresh = randomBytes(24).toString('hex');
    db.devices.set(t.device, { studentId: t.sub, pinHash: hashPin(pin), failed: 0, lockedUntil: 0, refresh });
    return issue(t.sub, t.device, refresh);
  });

  // Повторный вход по PIN
  app.post('/api/auth/login', async (req, reply) => {
    const { deviceId, pin, studentId } = req.body || {};
    let d = db.devices.get(deviceId);
    if (demo()) {
      if (!pin4(pin)) return reply.code(400).send({ error: 'wrong_pin', message: 'Нужно 4 цифры' });
      if (!d && studentId && db.students.has(studentId) && deviceId) {
        d = { studentId, pinHash: hashPin(String(pin)), failed: 0, lockedUntil: 0, refresh: '' };
        db.devices.set(deviceId, d);
      }
      if (d) { ensureConsent(d.studentId); d.failed = 0; d.lockedUntil = 0; d.refresh = randomBytes(24).toString('hex'); return issue(d.studentId, deviceId, d.refresh); }
    }
    if (!d) return reply.code(404).send({ error: 'device_unknown', message: 'Устройство не найдено — войди заново через QR' });
    if (d.lockedUntil > Date.now()) return reply.code(423).send({ error: 'locked', message: 'PIN заблокирован — попроси родителя сбросить его в Түндүке' });
    if (!checkPin(String(pin), d.pinHash)) {
      d.failed += 1;
      if (d.failed >= MAX_PIN_FAILS) d.lockedUntil = Date.now() + 24 * 3600 * 1000;
      return reply.code(401).send({ error: 'wrong_pin', attemptsLeft: Math.max(0, MAX_PIN_FAILS - d.failed) });
    }
    d.failed = 0;
    d.refresh = randomBytes(24).toString('hex');
    return issue(d.studentId, deviceId, d.refresh);
  });

  // Токен доступа живёт 15 минут, обновляется ключом, привязанным к устройству
  app.post('/api/auth/refresh', async (req, reply) => {
    const { deviceId, refresh } = req.body || {};
    const d = db.devices.get(deviceId);
    if (!d || d.refresh !== refresh) return reply.code(401).send({ error: 'bad_refresh' });
    return { accessToken: signToken({ role: 'student', sub: d.studentId, device: deviceId }) };
  });

  // Родитель сбрасывает PIN (после 5 ошибок)
  app.post('/api/parent/children/:id/reset-pin', { preHandler: requireRole('parent') }, async (req, reply) => {
    const parent = db.parents.get(req.user.sub);
    if (!parent.children.includes(req.params.id)) return reply.code(403).send({ error: 'not_your_child' });
    for (const [id, d] of db.devices) if (d.studentId === req.params.id) db.devices.delete(id);
    return { ok: true };
  });

  // Отзыв согласия: доступ закрывается, витрины ребёнка очищаются
  app.delete('/api/parent/children/:id/consent', { preHandler: requireRole('parent') }, async (req, reply) => {
    const parent = db.parents.get(req.user.sub);
    if (!parent.children.includes(req.params.id)) return reply.code(403).send({ error: 'not_your_child' });
    db.consents.delete(req.params.id);
    for (const [id, d] of db.devices) if (d.studentId === req.params.id) db.devices.delete(id);
    return { ok: true };
  });

  // Демо: мгновенный вход за любого ученика, чтобы показывать сегменты по очереди.
  // Выключается переменной DEV_TOOLS=off — в бою этого нет.
  app.post('/api/dev/login-as', async (req, reply) => {
    if (process.env.DEV_TOOLS === 'off') return reply.code(404).send();
    const studentId = req.body?.studentId;
    const st = db.students.get(studentId);
    if (!st) return reply.code(404).send({ error: 'no_student' });
    ensureConsent(studentId);
    const deviceId = newId('dev');
    const refresh = randomBytes(24).toString('hex');
    db.devices.set(deviceId, { studentId, pinHash: hashPin('1111'), failed: 0, lockedUntil: 0, refresh });
    return issue(studentId, deviceId, refresh);
  });

  function issue(studentId, deviceId, refresh) {
    const st = db.students.get(studentId);
    return { accessToken: signToken({ role: 'student', sub: studentId, device: deviceId }), refresh, deviceId, student: { id: st.id, name: st.name } };
  }
}

// Доступ к данным ребёнка — только с действующим согласием родителя
export function requireStudent(db) {
  const base = requireRole('student');
  return async (req, reply) => {
    await base(req, reply);
    if (reply.sent) return;
    if (!db.consents.has(req.user.sub)) return reply.code(403).send({ error: 'no_consent', message: 'Родитель отозвал согласие' });
  };
}

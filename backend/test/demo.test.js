import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../src/server.js';

// Демо-режим: моковый PIN из 4 цифр и восстановление устройства после перезапуска
test('демо: любой PIN, вход за сегмент, восстановление устройства', async () => {
  delete process.env.MOCK_PIN;
  const app = buildApp({ logger: false });
  const call = async (method, url, body) => { const r = await app.inject({ method, url, payload: body }); return { code: r.statusCode, body: r.json() }; };

  const as = await call('POST', '/api/dev/login-as', { studentId: 'stu-alina' });
  assert.equal(as.code, 200);
  const any = await call('POST', '/api/auth/login', { deviceId: as.body.deviceId, pin: '1234' });
  assert.equal(any.code, 200, 'подходит любой PIN');
  for (let i = 0; i < 7; i++) await call('POST', '/api/auth/login', { deviceId: as.body.deviceId, pin: String(1000 + i) });
  assert.equal((await call('POST', '/api/auth/login', { deviceId: as.body.deviceId, pin: '0000' })).code, 200, 'без блокировки');
  assert.equal((await call('POST', '/api/auth/login', { deviceId: as.body.deviceId, pin: '12' })).code, 400, 'нужно 4 цифры');

  // сервер «перезапустился»: устройства нет, но studentId известен
  const restored = await call('POST', '/api/auth/login', { deviceId: 'dev-lost', pin: '1111', studentId: 'stu-aigerim' });
  assert.equal(restored.code, 200);
  assert.equal(restored.body.student.id, 'stu-aigerim');
  await app.close();
});

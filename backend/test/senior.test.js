import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../src/server.js';

test('старшеклассник: пробный ОРТ, профориентация, вузы', async () => {
  const app = buildApp({ logger: false });
  const call = async (method, url, body, token) => { const r = await app.inject({ method, url, payload: body, headers: token ? { authorization: `Bearer ${token}` } : {} }); return { code: r.statusCode, body: r.json() }; };
  const { body: auth } = await call('POST', '/api/dev/login-as', { studentId: 'stu-alina' });
  const t = auth.accessToken;

  const ort = await call('GET', '/api/ort', null, t);
  assert.equal(ort.code, 200); assert.equal(ort.body.sections.length, 4); assert.equal(ort.body.best, null);
  const trial = await call('GET', '/api/ort/trial', null, t);
  assert.equal(trial.body.questions.length, 12);
  assert.ok(trial.body.questions.every((q) => q.a === undefined), 'ответы не уходят на клиент');
  // ответим верно на всё, кроме грамматики
  const key = { m1: 1, m2: 2, m3: 0, a1: 0, a2: 1, a3: 2, r1: 1, r2: 1, r3: 2, g1: 0, g2: 0, g3: 0 };
  const res = await call('POST', '/api/ort/trial', { answers: key }, t);
  assert.equal(res.code, 200); assert.equal(res.body.right, 9);
  assert.equal(res.body.bySection.find((s) => s.key === 'grammar').right, 0);
  assert.ok(res.body.score > 60 && res.body.score <= 245);
  assert.ok(res.body.award?.entry?.xp === 40, 'XP за пробный ОРТ');
  assert.equal(res.body.summary.weakest, 'Практическая грамматика');
  const home = await call('GET', '/api/home', null, t);
  assert.equal(home.body.ort.best, res.body.score, 'главная видит новый балл');

  const quiz = await call('GET', '/api/career/quiz', null, t);
  assert.equal(quiz.body.length, 8);
  assert.equal((await call('POST', '/api/career', { answers: { c1: 0 } }, t)).code, 400);
  const answers = Object.fromEntries(quiz.body.map((q) => [q.id, 0]));
  const career = await call('POST', '/api/career', { answers }, t);
  assert.equal(career.code, 200); assert.equal(career.body.directions.length, 6);

  const unis = await call('GET', '/api/universities?direction=med', null, t);
  assert.ok(unis.body.list.length >= 3);
  assert.ok(unis.body.list.every((u) => u.programs.some((p) => p.direction === 'med')));
  assert.equal(unis.body.myScore, res.body.score);
  const passing = await call('GET', '/api/universities?passing=1', null, t);
  assert.ok(passing.body.list.every((u) => u.passesAny));
  const one = await call('GET', '/api/universities/ksma', null, t);
  assert.equal(one.body.short, 'КГМА');
  await app.close();
});

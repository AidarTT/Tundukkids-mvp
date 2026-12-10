// Сквозной сценарий MVP: регистрация → режим по классу → оценка из «Күндөлүк» → тест → награда → ваучер.
process.env.MOCK_PIN = 'off'; // здесь проверяется боевое поведение PIN
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../src/server.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function enroll(app, studentId, pin = '4826') {
  const call = async (method, url, body, token) => {
    const res = await app.inject({ method, url, payload: body, headers: token ? { authorization: `Bearer ${token}` } : {} });
    return { status: res.statusCode, body: res.json() };
  };
  const qr = await call('POST', '/api/auth/qr', {});
  const parent = await call('POST', '/api/parent/login', {});
  const conf = await call('POST', '/api/parent/qr/confirm', { code: qr.body.code, studentId }, parent.body.token);
  assert.equal(conf.status, 200);
  const poll = await call('GET', `/api/auth/qr/${qr.body.sessionId}`);
  assert.equal(poll.body.status, 'approved');
  const weak = await call('POST', '/api/auth/pin', { enrollToken: poll.body.enrollToken, pin: '1234' });
  assert.equal(weak.status, 400);
  const ok = await call('POST', '/api/auth/pin', { enrollToken: poll.body.enrollToken, pin });
  assert.equal(ok.status, 200);
  return { call, token: ok.body.accessToken, parentToken: parent.body.token, deviceId: ok.body.deviceId };
}

test('полный сценарий школьника 7 «Б»', async () => {
  const app = buildApp({ logger: false });
  const { call, token, parentToken, deviceId } = await enroll(app, 'stu-nursultan');

  const me = await call('GET', '/api/me', null, token);
  assert.equal(me.body.mode, 'teens', 'режим выбран по классу');
  assert.equal(me.body.level, 14);
  assert.equal(me.body.rank, 'Кунан');

  const home = await call('GET', '/api/home', null, token);
  assert.ok(home.body.lessons.length >= 2);

  // учитель ставит 5 → событие → +20 XP; повторная доставка того же события ничего не меняет
  const xp0 = me.body.xp;
  const ev = await call('POST', '/api/dev/kundoluk/grade', { studentId: 'stu-nursultan', subject: 'Алгебра', value: 5 });
  await wait(20);
  app.ctx.bus.publish('grade.created', ev.body);
  await wait(20);
  const me2 = await call('GET', '/api/me', null, token);
  assert.equal(me2.body.xp, xp0 + 20);

  // тест без ошибок → +30 XP, достижение и тема «Северное сияние»
  const t = await call('GET', '/api/tests/test-linear', null, token);
  assert.equal(t.body.questions[0].correct, undefined, 'ответы не уходят на клиент');
  const res = await call('POST', '/api/tests/test-linear/submit', { answers: [1, 1, 0, 2, 1] }, token);
  assert.equal(res.body.right, 5);
  assert.equal(res.body.award.xp, 30);
  const again = await call('POST', '/api/tests/test-linear/submit', { answers: [1, 1, 0, 2, 1] }, token);
  assert.equal(again.body.alreadyCounted, true);
  const styles = await call('GET', '/api/styles', null, token);
  assert.ok(styles.body.themes.find((x) => x.id === 'aurora').open);

  // заказ проезда → резерв тыйынов → родитель одобряет → ваучер → партнёр гасит
  const coins0 = (await call('GET', '/api/me', null, token)).body.coins;
  const order = await call('POST', '/api/rewards/rw-bus/order', {}, token);
  assert.equal(order.body.status, 'pending_parent');
  assert.equal((await call('GET', '/api/me', null, token)).body.coins, coins0 - 600);
  const approved = await call('POST', `/api/parent/orders/${order.body.id}/approve`, {}, parentToken);
  assert.equal(approved.body.status, 'approved');
  const red = await app.inject({ method: 'POST', url: '/api/partner/vouchers/redeem', payload: { code: approved.body.voucher.code }, headers: { 'x-partner-key': 'demo-partner-key' } });
  assert.equal(red.statusCode, 200);
  assert.equal(red.json().holder, 'Нурсултан Э.');

  // театр (уровень 3) закрыт до ранга Дөнөн
  const locked = await call('POST', '/api/rewards/rw-theatre/order', {}, token);
  assert.equal(locked.status, 403);

  // вход по PIN и блокировка после 5 ошибок
  for (let i = 0; i < 5; i++) await call('POST', '/api/auth/login', { deviceId, pin: '9999' });
  const lockedLogin = await call('POST', '/api/auth/login', { deviceId, pin: '4826' });
  assert.equal(lockedLogin.status, 423);
  await app.close();
});

test('режимы по классу и отзыв согласия', async () => {
  const app = buildApp({ logger: false });
  const kid = await enroll(app, 'stu-aigerim', '5917');
  assert.equal((await kid.call('GET', '/api/me', null, kid.token)).body.mode, 'kids');
  const senior = await enroll(app, 'stu-alina', '3852');
  const home = await senior.call('GET', '/api/home', null, senior.token);
  assert.equal(home.body.me.mode, 'senior');
  assert.ok(home.body.ort.readiness > 0);
  await senior.call('DELETE', '/api/parent/children/stu-alina/consent', null, senior.parentToken);
  const denied = await senior.call('GET', '/api/home', null, senior.token);
  assert.equal(denied.status, 403);
  await app.close();
});

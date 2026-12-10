// Модуль «Награды»: заказ → резерв тыйынов → одобрение родителем в Түндүке → ваучер / пополнение «Тулпар».
import { createHmac, randomInt } from 'node:crypto';
import { requireStudent } from './identity.js';
import { requireRole, newId } from '../core/auth.js';

const APPROVAL_TTL_MS = 48 * 3600 * 1000;
const TIER_LEVEL = { 1: 1, 2: 6, 3: 21 };
const MAX_TIER3_PER_MONTH = 2;
const VOUCHER_SECRET = process.env.VOUCHER_SECRET || 'dev-voucher-secret';

export default function rewards(app, { db, ref, services }) {
  const catalogFor = (studentId) => {
    const st = db.students.get(studentId);
    const mode = services.profile.modeFor(st.grade).mode;
    const { level } = services.game.levelInfo(st);
    return ref.rewards.filter((r) => r.modes.includes(mode)).map((r) => ({
      ...r, levelNeeded: TIER_LEVEL[r.tier], locked: level < TIER_LEVEL[r.tier],
      affordable: st.coins >= r.price, missing: Math.max(0, r.price - st.coins)
    }));
  };
  services.rewards = { catalogFor };

  const expireOld = () => {
    for (const o of db.orders.values()) {
      if (o.status === 'pending_parent' && Date.now() - Date.parse(o.createdAt) > APPROVAL_TTL_MS) {
        o.status = 'expired';
        services.game.refund(o.studentId, o.price, `order:${o.id}:release`, { order: o.id });
      }
    }
  };

  app.get('/api/rewards', { preHandler: requireStudent(db) }, async (req) => { expireOld(); return catalogFor(req.user.sub); });

  app.post('/api/rewards/:id/order', { preHandler: requireStudent(db) }, async (req, reply) => {
    const item = catalogFor(req.user.sub).find((r) => r.id === req.params.id);
    if (!item) return reply.code(404).send({ error: 'not_found' });
    if (item.locked) return reply.code(403).send({ error: 'locked', message: `Откроется с уровня ${item.levelNeeded}` });
    if (item.stock <= 0) return reply.code(409).send({ error: 'out_of_stock' });
    const month = new Date().toISOString().slice(0, 7);
    if (item.tier === 3 && [...db.orders.values()].filter((o) => o.studentId === req.user.sub && o.tier === 3 && o.createdAt.startsWith(month) && o.status !== 'rejected').length >= MAX_TIER3_PER_MONTH) {
      return reply.code(409).send({ error: 'monthly_limit', message: 'Не больше 2 крупных призов в месяц' });
    }
    const id = newId('ord');
    if (!services.game.debit(req.user.sub, item.price, `order:${id}:reserve`, { order: id })) return reply.code(402).send({ error: 'not_enough', message: `Не хватает ${item.missing} тыйын` });
    const consent = db.consents.get(req.user.sub);
    const needApproval = !item.virtual && consent?.rewardsNeedApproval !== false;
    const order = { id, studentId: req.user.sub, rewardId: item.id, title: item.title, emoji: item.emoji, price: item.price, tier: item.tier, partner: item.partner, status: needApproval ? 'pending_parent' : 'approved', createdAt: new Date().toISOString() };
    db.orders.set(id, order);
    if (needApproval) {
      services.notify.send(consent.parentId, { title: `${db.students.get(req.user.sub).name} просит награду`, body: `${item.title} за ${item.price} тыйын`, kind: 'approval', orderId: id });
    } else {
      fulfil(order);
    }
    return order;
  });

  app.get('/api/rewards/orders', { preHandler: requireStudent(db) }, async (req) => { expireOld(); return [...db.orders.values()].filter((o) => o.studentId === req.user.sub).reverse(); });

  // Родитель: заказы детей и решение
  app.get('/api/parent/orders', { preHandler: requireRole('parent') }, async (req) => {
    expireOld();
    const kids = db.parents.get(req.user.sub).children;
    return [...db.orders.values()].filter((o) => kids.includes(o.studentId)).map((o) => ({ ...o, child: db.students.get(o.studentId).name })).reverse();
  });

  app.post('/api/parent/orders/:id/:decision', { preHandler: requireRole('parent') }, async (req, reply) => {
    const o = db.orders.get(req.params.id);
    const kids = db.parents.get(req.user.sub).children;
    if (!o || !kids.includes(o.studentId)) return reply.code(404).send({ error: 'not_found' });
    if (o.status !== 'pending_parent') return reply.code(409).send({ error: 'already_decided', status: o.status });
    if (req.params.decision === 'approve') {
      o.status = 'approved';
      fulfil(o);
      services.notify.send(o.studentId, { title: 'Мама одобрила!', body: `${o.title} — ваучер готов`, kind: 'reward' });
    } else if (req.params.decision === 'reject') {
      o.status = 'rejected';
      services.game.refund(o.studentId, o.price, `order:${o.id}:release`, { order: o.id });
      services.notify.send(o.studentId, { title: 'Награда не одобрена', body: 'Тыйыны вернулись на счёт', kind: 'reward' });
    } else return reply.code(400).send({ error: 'bad_decision' });
    return o;
  });

  // Партнёр проверяет и гасит ваучер (касса, веб-страница кассира или API)
  app.post('/api/partner/vouchers/redeem', async (req, reply) => {
    if (req.headers['x-partner-key'] !== (process.env.PARTNER_KEY || 'demo-partner-key')) return reply.code(401).send({ error: 'bad_partner_key' });
    const o = [...db.orders.values()].find((x) => x.voucher?.code === req.body?.code);
    if (!o) return reply.code(404).send({ error: 'not_found' });
    if (o.voucher.signature !== sign(o.voucher.code, o.id)) return reply.code(400).send({ error: 'bad_signature' });
    if (o.status === 'redeemed') return reply.code(409).send({ error: 'already_redeemed' });
    o.status = 'redeemed';
    o.redeemedAt = new Date().toISOString();
    const st = db.students.get(o.studentId);
    // партнёр получает только имя, класс и номер ваучера
    return { ok: true, voucher: o.voucher.code, holder: `${st.name} ${st.lastName[0]}.`, className: `${st.grade} «${st.letter}»`, title: o.title };
  });

  function fulfil(order) {
    const item = ref.rewards.find((r) => r.id === order.rewardId);
    item.stock -= 1;
    if (item.virtual) { order.status = 'redeemed'; return; }
    const code = `TK-${randomInt(100000, 999999)}`;
    order.voucher = { code, signature: sign(code, order.id), validUntil: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10) };
    if (item.partner === 'Тулпар') {
      const res = services.partners.tulparTopUp(order.studentId, order.id);
      order.voucher.note = res.message;
    }
  }

  function sign(code, orderId) {
    return createHmac('sha256', VOUCHER_SECRET).update(`${code}:${orderId}`).digest('hex').slice(0, 16);
  }
}

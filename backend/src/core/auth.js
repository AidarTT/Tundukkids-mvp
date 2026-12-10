// Токены доступа (HMAC, формат как у JWT) и хэш PIN. В бою: ЕСИ / OIDC + хранилище секретов.
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const SECRET = process.env.TOKEN_SECRET || 'dev-only-secret-change-me';
const b64 = (v) => Buffer.from(JSON.stringify(v)).toString('base64url');

export function signToken(payload, ttlSec = 15 * 60) {
  const body = { ...payload, exp: Math.floor(Date.now() / 1000) + ttlSec };
  const head = b64({ alg: 'HS256', typ: 'JWT' });
  const data = `${head}.${b64(body)}`;
  const sig = createHmac('sha256', SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyToken(token) {
  if (!token) return null;
  const [head, body, sig] = token.split('.');
  if (!sig) return null;
  const expected = createHmac('sha256', SECRET).update(`${head}.${body}`).digest('base64url');
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  const payload = JSON.parse(Buffer.from(body, 'base64url').toString());
  if (payload.exp < Date.now() / 1000) return null;
  return payload;
}

export function hashPin(pin) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(pin, salt, 32).toString('hex')}`;
}

export function checkPin(pin, stored) {
  const [salt, hash] = stored.split(':');
  const probe = scryptSync(pin, salt, 32);
  return timingSafeEqual(probe, Buffer.from(hash, 'hex'));
}

// Слабые PIN: одинаковые цифры, подряд, год рождения.
export function weakPin(pin, birthYear) {
  if (!/^\d{4}$/.test(pin)) return 'PIN — 4 цифры';
  if (/^(\d)\1{3}$/.test(pin)) return 'Слишком простой PIN';
  const seq = '0123456789012';
  if (seq.includes(pin) || seq.split('').reverse().join('').includes(pin)) return 'Цифры не должны идти подряд';
  if (birthYear && pin === String(birthYear)) return 'Не используй год рождения';
  return null;
}

export const newId = (prefix) => `${prefix}-${randomBytes(6).toString('hex')}`;

export function requireRole(role) {
  return async (req, reply) => {
    const token = (req.headers.authorization || '').replace(/^Bearer /, '');
    const user = verifyToken(token);
    if (!user || (role && user.role !== role)) {
      return reply.code(401).send({ error: 'unauthorized', message: 'Нужен вход' });
    }
    req.user = user;
  };
}

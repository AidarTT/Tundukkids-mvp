// TundukKids MVP — модульный монолит. Порядок модулей важен: сервисы регистрируются по очереди.
import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { existsSync } from 'node:fs';
import { createStore, ref } from './core/store.js';
import { createBus } from './core/bus.js';
import notify from './modules/notify.js';
import game from './modules/game.js';
import profile from './modules/profile.js';
import identity from './modules/identity.js';
import diary from './modules/diary.js';
import content from './modules/content.js';
import rewards from './modules/rewards.js';
import bff from './modules/bff.js';
import senior from './modules/senior.js';
import adapters from './adapters/mocks.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

export function buildApp(opts = {}) {
  const app = Fastify({ logger: opts.logger ?? { level: process.env.LOG_LEVEL || 'info' } });
  const ctx = { db: createStore(), ref, bus: createBus(app.log), services: {}, log: app.log };

  // API-шлюз в миниатюре: простой лимит запросов на IP (в бою — шлюз + WAF)
  const hits = new Map();
  const LIMIT = Number(process.env.RATE_LIMIT_PER_MIN || 600);
  app.addHook('onRequest', async (req, reply) => {
    if (!req.url.startsWith('/api/')) return;
    const minute = Math.floor(Date.now() / 60000);
    const k = `${req.ip}:${minute}`;
    const n = (hits.get(k) || 0) + 1;
    hits.set(k, n);
    if (hits.size > 10000) hits.clear();
    if (n > LIMIT) return reply.code(429).send({ error: 'rate_limited' });
  });

  for (const mod of [notify, game, profile, identity, diary, content, rewards, senior, bff, adapters]) mod(app, ctx);

  app.get('/health', async () => ({ status: 'ok', version: '0.1.0', mode: 'mock' }));

  const web = process.env.WEB_DIR || join(__dirname, '../../frontend/public');
  if (existsSync(web)) app.register(fastifyStatic, { root: web });

  app.decorate('ctx', ctx);
  return app;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const app = buildApp();
  const port = Number(process.env.PORT || 8080);
  app.listen({ port, host: '0.0.0.0' }).catch((err) => { app.log.error(err); process.exit(1); });
}

// Модуль «Игровой движок»: XP и тыйыны как журнал записей, идемпотентность по ключу события,
// дневные лимиты и достижения — по правилам-данным из seed.rules.
import { requireStudent } from './identity.js';

const today = () => new Date().toISOString().slice(0, 10);

export default function game(app, { db, ref, bus, services }) {
  const levelInfo = (st) => {
    const level = Math.floor(st.xp / ref.xpPerLevel) + 1;
    const rank = ref.ranks.find((r) => level >= r.from && level <= r.to);
    return {
      xp: st.xp, coins: st.coins, streak: st.streak, level,
      rank: rank.name, rankEmoji: rank.emoji,
      levelProgress: (st.xp % ref.xpPerLevel) / ref.xpPerLevel,
      xpToNext: ref.xpPerLevel - (st.xp % ref.xpPerLevel)
    };
  };

  // Начисление: одна запись на один ключ события (повторная доставка ничего не меняет)
  function award(studentId, ruleKey, eventKey, meta = {}) {
    const rule = ref.rules[ruleKey];
    if (!rule) return null;
    const key = `${studentId}:${eventKey}`;
    if (db.ledgerKeys.has(key)) return { duplicate: true };
    if (rule.dailyLimit) {
      const ck = `${studentId}:${ruleKey}:${today()}`;
      const n = db.counters.get(ck) || 0;
      if (n >= rule.dailyLimit) return { limited: true };
      db.counters.set(ck, n + 1);
    }
    const st = db.students.get(studentId);
    const before = levelInfo(st);
    st.xp += rule.xp;
    st.coins += rule.coins;
    const entry = { id: `led-${db.ledger.length + 1}`, studentId, key, rule: ruleKey, xp: rule.xp, coins: rule.coins, at: new Date().toISOString(), meta };
    db.ledger.push(entry);
    db.ledgerKeys.add(key);
    const after = levelInfo(st);
    progressQuests(studentId, ruleKey);
    const unlocked = checkAchievements(studentId, ruleKey, meta);
    if (after.level > before.level) {
      services.notify.send(studentId, { title: `Новый уровень ${after.level}!`, body: after.rank !== before.rank ? `Ты теперь ${after.rank} ${after.rankEmoji}` : 'Так держать!', kind: 'level' });
    }
    return { entry, levelUp: after.level > before.level, rankUp: after.rank !== before.rank, unlocked, ...after };
  }

  // Списание и возврат тыйынов (резерв под заказ приза)
  function debit(studentId, amount, key, meta) {
    const st = db.students.get(studentId);
    if (st.coins < amount) return null;
    st.coins -= amount;
    const entry = { id: `led-${db.ledger.length + 1}`, studentId, key: `${studentId}:${key}`, rule: 'reward.reserve', xp: 0, coins: -amount, at: new Date().toISOString(), meta };
    db.ledger.push(entry);
    return entry;
  }
  function refund(studentId, amount, key, meta) {
    const st = db.students.get(studentId);
    st.coins += amount;
    db.ledger.push({ id: `led-${db.ledger.length + 1}`, studentId, key: `${studentId}:${key}`, rule: 'reward.release', xp: 0, coins: amount, at: new Date().toISOString(), meta });
  }

  function progressQuests(studentId, ruleKey) {
    const pk = `${studentId}:${today()}`;
    const prog = db.questProgress.get(pk) || {};
    const evt = ruleKey === 'test.excellent' ? ['test.excellent', 'test.passed'] : [ruleKey];
    for (const q of ref.quests) {
      if (!evt.includes(q.event)) continue;
      const was = prog[q.id] || 0;
      if (was >= q.target) continue;
      prog[q.id] = was + 1;
      if (prog[q.id] === q.target) {
        db.students.get(studentId).coins += q.coins;
        db.ledger.push({ id: `led-${db.ledger.length + 1}`, studentId, key: `${studentId}:quest:${q.id}:${today()}`, rule: 'quest.done', xp: 0, coins: q.coins, at: new Date().toISOString(), meta: { quest: q.id } });
        services.notify.send(studentId, { title: 'Задание выполнено', body: `${q.title}: +${q.coins} тыйын`, kind: 'quest' });
      }
    }
    db.questProgress.set(pk, prog);
  }

  function checkAchievements(studentId, ruleKey, meta) {
    const have = db.achievements.get(studentId) || new Set();
    const got = [];
    for (const a of ref.achievements) {
      if (have.has(a.id)) continue;
      const w = a.when;
      const matches = w.event === ruleKey || (w.event === 'test.passed' && ruleKey === 'test.excellent');
      if (!matches) continue;
      if (w.subject && w.subject !== meta.subject) continue;
      if (w.count && db.ledger.filter((e) => e.studentId === studentId && e.rule === ruleKey).length < w.count) continue;
      have.add(a.id);
      got.push(a);
      if (a.unlocksTheme) {
        const set = db.unlockedThemes.get(studentId) || new Set();
        set.add(a.unlocksTheme);
        db.unlockedThemes.set(studentId, set);
      }
      services.notify.send(studentId, { title: `Достижение: ${a.title}`, body: a.unlocksTheme ? 'Открыта новая тема в «Моём стиле»' : 'Загляни в профиль', kind: 'achievement' });
    }
    db.achievements.set(studentId, have);
    return got;
  }

  // Подписки на события шины
  bus.subscribe('grade.created', (e) => {
    const rule = e.value === 5 ? 'grade.5' : e.value === 4 ? 'grade.4' : e.value == null && e.quality ? 'grade.quality' : null;
    if (rule) award(e.studentId, rule, `grade:${e.gradeId}`, { subject: e.subject });
  });
  bus.subscribe('lesson.watched', (e) => award(e.studentId, 'lesson.watched', `lesson:${e.lessonId}`, { subject: e.subject }));
  bus.subscribe('chapter.read', (e) => award(e.studentId, 'chapter.read', `chapter:${e.bookId}:${e.chapter}`, {}));

  services.game = { levelInfo, award, debit, refund };

  app.get('/api/game/profile', { preHandler: requireStudent(db) }, async (req) => {
    const st = db.students.get(req.user.sub);
    const info = levelInfo(st);
    const mode = services.profile.modeFor(st.grade).mode;
    const idx = ref.ranks.findIndex((r) => r.name === info.rank);
    return {
      ...info,
      ranks: ref.ranks.map((r, i) => ({ name: r.name, levels: r.to > 100 ? `${r.from}+` : `${r.from}–${r.to}`, emoji: r.emoji, perk: r.perks[mode], state: i < idx ? 'done' : i === idx ? 'current' : 'locked' })),
      rules: Object.entries(ref.rules).map(([k, v]) => ({ key: k, xp: v.xp, coins: v.coins }))
    };
  });

  app.get('/api/game/ledger', { preHandler: requireStudent(db) }, async (req) => db.ledger.filter((e) => e.studentId === req.user.sub).slice(-50).reverse());

  app.get('/api/game/quests', { preHandler: requireStudent(db) }, async (req) => {
    const prog = db.questProgress.get(`${req.user.sub}:${today()}`) || {};
    return ref.quests.map((q) => ({ ...q, progress: Math.min(prog[q.id] || 0, q.target) }));
  });

  app.get('/api/game/leaderboard', { preHandler: requireStudent(db) }, async (req) => {
    const st = db.students.get(req.user.sub);
    const mates = ref.classmates[`${st.schoolId}:${st.grade}${st.letter}`] || [];
    const rows = [...mates, { name: `${st.name} (ты)`, avatar: '😎', xp: st.xp, me: true }].sort((a, b) => b.xp - a.xp);
    return rows.map((r, i) => ({ place: i + 1, ...r }));
  });

  app.get('/api/game/achievements', { preHandler: requireStudent(db) }, async (req) => {
    const have = db.achievements.get(req.user.sub) || new Set();
    return ref.achievements.map((a) => ({ id: a.id, title: a.title, emoji: a.emoji, got: have.has(a.id) }));
  });
}

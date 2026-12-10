// Түндүк Kids — MVP клиента. Один файл без сборки: экраны рисуются строками, действия — через data-атрибуты.
const $app = document.getElementById('app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mem = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* приватный режим */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* */ } }
};

const S = { auth: mem.get('tk-auth'), screen: 'welcome', params: {}, view: 'kid', me: null, test: null, qr: null, parentToken: null, pin: '' };

// ---------- API ----------
async function api(path, { method = 'GET', body, as = 'kid' } = {}) {
  const headers = body ? { 'content-type': 'application/json' } : {};
  const token = as === 'parent' ? S.parentToken : S.auth?.accessToken;
  if (token) headers.authorization = `Bearer ${token}`;
  let res = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  if (res.status === 401 && as === 'kid' && S.auth?.refresh) {
    const r = await fetch('/api/auth/refresh', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ deviceId: S.auth.deviceId, refresh: S.auth.refresh }) });
    if (r.ok) {
      S.auth.accessToken = (await r.json()).accessToken; mem.set('tk-auth', S.auth);
      headers.authorization = `Bearer ${S.auth.accessToken}`;
      res = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    } else { go('pinLogin'); throw new Error('auth'); }
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const err = new Error(data.message || data.error || res.statusText); err.status = res.status; err.data = data; throw err; }
  return data;
}
async function parentLogin() { if (!S.parentToken) S.parentToken = (await api('/api/parent/login', { method: 'POST', body: {} })).token; }

// ---------- утилиты ----------
function toast(text) { const t = document.getElementById('toast'); t.textContent = text; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2600); }
function log(text) { const l = document.getElementById('demo-log'); const d = document.createElement('div'); d.textContent = `${new Date().toLocaleTimeString().slice(0, 5)} ${text}`; l.prepend(d); }
const TABS = ['home', 'diary', 'lessons', 'ort', 'ranks', 'quests', 'rewards', 'me', 'books', 'path', 'docs', 'unis'];
function go(screen, params = {}, opts = {}) {
  if (screen !== S.screen) S.anim = opts.back ? 'enter-back' : TABS.includes(screen) && TABS.includes(S.screen) ? '' : 'enter';
  S.screen = screen; S.params = params;
  const tabSwitch = TABS.includes(screen) && TABS.includes(history.state?.screen);
  if (!opts.fromHistory) { try { history[tabSwitch ? 'replaceState' : 'pushState']({ screen, params }, ''); } catch { /* */ } }
  if (screen === 'qr') { S.qr = null; S.qrConfirmed = false; startQr(); } // новая одноразовая сессия на каждый вход
  render();
}
const fmt = (n) => Number(n).toLocaleString('ru-RU');
const confetti = () => `<div class="confetti">${Array.from({ length: 36 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${['#B6F23C', '#FFC531', '#4FC3FF', '#fff', '#FF4FA3'][i % 5]};animation-delay:${(i % 9) * 0.12}s"></i>`).join('')}</div>`;
function drawQR(canvas, seedText) {
  const ctx = canvas.getContext('2d'); const n = 25; const s = canvas.width / n;
  let seed = [...seedText].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rnd = () => { seed = (seed * 1103515245 + 12345) >>> 0; return seed / 4294967296; };
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const finder = (x < 7 && y < 7) || (x > n - 8 && y < 7) || (x < 7 && y > n - 8);
    if (finder) continue;
    if (rnd() > 0.52) { ctx.fillStyle = '#14213D'; ctx.fillRect(x * s, y * s, s - 1, s - 1); }
  }
  for (const [fx, fy] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
    ctx.fillStyle = '#3A5BFF'; ctx.fillRect(fx * s, fy * s, 7 * s, 7 * s);
    ctx.fillStyle = '#fff'; ctx.fillRect((fx + 1) * s, (fy + 1) * s, 5 * s, 5 * s);
    ctx.fillStyle = '#3A5BFF'; ctx.fillRect((fx + 2) * s, (fy + 2) * s, 3 * s, 3 * s);
  }
}

// ---------- вход ----------
const screens = {};

screens.welcome = () => `
  <div class="grad" style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;position:relative">
    <img class="mascot bounce" src="/img/ilbi.svg" alt="Илби" style="width:min(220px,52vw)">
    <h1 style="font-size:44px;margin-top:8px">Түндүк</h1>
    <span class="chip solid" style="font-family:var(--head);letter-spacing:.3em;margin-top:8px">KIDS</span>
    <p style="margin-top:18px;opacity:.9">Окуу — оюн. Учёба — игра.</p>
  </div>
  <div style="background:#fff;padding:28px 24px 36px;border-radius:32px 32px 44px 44px;margin-top:-30px;position:relative">
    <h2 style="font-size:24px">Салам! Я — Илби 👋</h2>
    <p class="muted" style="margin:12px 0 22px">Твой снежный барс-помощник. Учись, собирай тыйыны и меняй их на кино, каток и проезд.</p>
    <button class="btn" data-go="qr">Начать</button>
    ${S.auth?.deviceId ? '<button class="btn ghost" style="margin-top:12px" data-go="pinLogin">У меня уже есть PIN</button>' : ''}
  </div>`;

screens.qr = () => {
  const q = S.qr;
  return `<div class="grad" style="flex:1;padding:0 20px 24px;display:flex;flex-direction:column">
    <div class="topbar" style="padding-left:0"><button class="back" data-go="welcome">←</button><h3>Покажи маме или папе</h3></div>
    <div class="card" style="text-align:center;color:#14213D;background:#fff">
      ${q ? `<canvas class="qr" id="qr" width="220" height="220"></canvas>
      <div class="head" style="font-size:34px;letter-spacing:.15em;margin-top:14px">${esc(q.code.slice(0, 3))} ${esc(q.code.slice(3))}</div>
      <span class="chip" style="background:#FFF4D6;color:#B7791F;margin-top:8px">⏱ код живёт 5 минут</span>` : '<p style="padding:80px 0">Готовим код…</p>'}
    </div>
    <div class="col" style="margin-top:16px">
      ${[['📱', 'Родитель открывает Түндүк'], ['📷', 'Сканирует QR или вводит код'], ['✅', 'Выбирает тебя и подтверждает']].map(([e, t]) => `<div class="row" style="background:rgba(255,255,255,.16);border-radius:18px;padding:12px 14px"><span style="font-size:22px">${e}</span><b class="small">${t}</b></div>`).join('')}
    </div>
    <p class="small" style="text-align:center;margin:16px 0;opacity:.85">Ждём подтверждения…</p>
    <button class="btn white" data-act="openParent">Демо: открыть Түндүк родителя</button>
    ${segQuick()}
  </div>`;
};

screens.pinSet = () => pinScreen('Придумай PIN', '4 цифры. Не 1234 и не год рождения 😉', 'pinSet');
screens.pinLogin = () => pinScreen('Введи PIN', S.auth?.name ? `Салам, ${esc(S.auth.name)}!` : 'Вход на этом устройстве', 'pinLogin');
// Демо: войти сразу в нужный функционал (на экранах входа)
const segQuick = () => `<div class="segquick"><span>Демо · войти как</span><div>${[['stu-aigerim', '👧', 'Малыши'], ['stu-nursultan', '🧑', 'Школьники'], ['stu-alina', '🎓', 'Старшие']].map(([id, e, t]) => `<button data-act="loginAs" data-id="${id}">${e} ${t}</button>`).join('')}</div></div>`;
async function loginAs(studentId) {
  const r = await api('/api/dev/login-as', { method: 'POST', body: { studentId } });
  S.auth = { accessToken: r.accessToken, refresh: r.refresh, deviceId: r.deviceId, name: r.student?.name, studentId: r.student?.id };
  mem.set('tk-auth', S.auth);
  S.view = 'kid'; S.qr = null; S.test = null; S.pin = '';
  S.me = await api('/api/me');
  log(`Вход: ${S.me.name}`);
  toast(`${S.me.name} · ${{ kids: 'Малыши', teens: 'Школьники', senior: 'Старшеклассники' }[S.me.mode]}`);
  go('home');
}
function pinScreen(title, sub, kind) {
  return `<div class="grad" style="flex:1;display:flex;flex-direction:column;justify-content:center;padding:24px">
    <img class="mascot" src="/img/ilbi-think.svg" alt="" style="width:min(120px,30vw);margin:0 auto">
    <h2 style="text-align:center;font-size:26px;margin-top:8px">${title}</h2>
    <p class="small" style="text-align:center;opacity:.85;margin-top:8px">${sub}</p>
    <div class="dots">${[0, 1, 2, 3].map((i) => `<i class="${i < S.pin.length ? 'on' : ''}"></i>`).join('')}</div>
    <div class="keypad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((k) => k ? `<button data-key="${k}" data-kind="${kind}">${k}</button>` : '<span></span>').join('')}</div>
    <p class="tiny" style="text-align:center;opacity:.85;margin-top:14px">Демо: подойдёт любой PIN из 4 цифр, например 1111</p>
    ${segQuick()}
  </div>`;
}

screens.mode = () => {
  const m = S.me;
  const modes = [['🧸', 'Малыши', '1–4 кл.', 'kids'], ['🚀', 'Школьники', '5–9 кл.', 'teens'], ['🎓', 'Старшие', '10–11 кл.', 'senior']];
  const icon = { kids: '🧸', teens: '🚀', senior: '🎓' }[m.mode];
  return `<div class="grad" style="flex:1;padding:64px 20px 24px;text-align:center">
    <h2 style="font-size:28px">Режим подобран</h2>
    <p class="small" style="opacity:.85;margin-top:8px">по данным «Күндөлүк» — выбирать ничего не нужно</p>
    <div class="row" style="background:rgba(255,255,255,.16);border-radius:22px;padding:14px;margin-top:22px;text-align:left">
      <span class="ico" style="background:#fff">📒</span><div style="flex:1"><b>${esc(m.name)} ${esc(m.lastName)}</b><div class="small" style="opacity:.85">${esc(m.school)} · ${esc(m.className)} класс</div></div><span class="chip solid">✓</span>
    </div>
    <div style="font-size:28px;margin:10px 0">↓</div>
    <div class="card" style="color:#14213D;text-align:left;background:#fff"><div class="row"><span class="ico" style="font-size:32px;width:64px;height:64px">${icon}</span><div><h2 style="font-size:24px">${esc(m.modeTitle)}</h2><div class="small muted">определено по классу: ${m.grade}</div></div></div></div>
    <div class="row" style="background:rgba(255,255,255,.14);border-radius:22px;padding:8px;margin-top:16px">${modes.map(([e, t, c, id]) => `<div style="flex:1;padding:10px;border-radius:16px;${id === m.mode ? 'background:#fff;color:#8A4DFF' : 'opacity:.6'}"><div style="font-size:22px">${e}</div><b class="small">${t}</b><div class="tiny">${c}</div></div>`).join('')}</div>
    <p class="small" style="opacity:.85;margin:16px 10px">Режим сменится сам, когда ты перейдёшь в 5-й или 10-й класс.</p>
    <button class="btn white" data-go="home">Поехали! 🚀</button>
  </div>`;
};

// ---------- главная по режимам ----------
async function loadHome() { S.home = await api('/api/home'); S.me = S.home.me; }

screens.home = async () => {
  await loadHome();
  const h = S.home; const m = h.me;
  if (m.mode === 'kids') return kidsHome(h);
  if (m.mode === 'senior') return seniorHome(h);
  const diary = await api('/api/diary').catch(() => null);
  const last = (diary?.grades || []).slice(0, 3);
  return `${teensHero(m, h)}
    ${last.length ? `<div class="section-title">Дневник <button class="chip soft tiny" data-go="diary">все оценки ›</button></div>
    <div class="pad"><button class="card" data-go="diary" style="width:100%;text-align:left;padding:6px 16px">${last.map((g) => `<div class="list-row"><span class="ico" style="width:40px;height:40px;font-size:18px">📘</span><div style="flex:1;min-width:0"><b class="small">${esc(g.subject)}</b><div class="tiny muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(g.date)} · ${esc(g.teacher || '')}</div></div><span class="badge-num">${g.value ?? esc(g.quality || '')}</span></div>`).join('')}</button></div>` : ''}
    <div class="section-title">Задано учителем <span class="chip soft tiny">«Күндөлүк»</span></div>
    <div class="grid2 pad">${h.lessons.map((l) => `<button class="lesson-card" style="background:linear-gradient(135deg,${l.color[0]},${l.color[1]})" data-go="lesson" data-id="${l.id}">
      <div class="row between"><span style="width:44px;height:44px;border-radius:22px;background:#fff;display:grid;place-items:center;color:${l.color[0]}">${l.watched ? '✓' : '▶'}</span><span style="font-size:28px">${l.emoji}</span></div>
      <div><b style="font-size:16px;line-height:1.2;display:block">${esc(l.title)}</b><span class="tiny" style="opacity:.85">${esc(l.subject)} · ${l.minutes} мин</span><br><span class="chip" style="background:#fff;color:${l.color[0]};margin-top:6px">+${l.reward.xp} XP</span></div></button>`).join('')}</div>
    <div class="pad col" style="margin-top:12px">
      <button class="card row" data-go="quests" style="text-align:left"><span class="ico">🏔️</span><div style="flex:1"><b>${esc(h.classQuest.title)}</b><div class="tiny muted">${h.classQuest.done} / ${h.classQuest.target} уроков · ${h.classQuest.daysLeft} дня</div><div class="bar" style="margin-top:8px"><i style="width:${(h.classQuest.done / h.classQuest.target) * 100}%"></i></div></div></button>
      ${h.nextReward ? `<button class="card row" data-go="rewards" style="text-align:left;background:linear-gradient(90deg,#FFF2C7,#FFE0EE)"><span style="font-size:36px">${h.nextReward.emoji}</span><div style="flex:1"><b>${esc(h.nextReward.title)}</b><div class="tiny" style="color:#8A5A00">${h.nextReward.missing ? `ещё ${fmt(h.nextReward.missing)} 🪙 до награды` : 'можно забрать!'}</div><div class="bar" style="margin-top:8px;background:#fff"><i style="width:${Math.min(100, (1 - h.nextReward.missing / h.nextReward.price) * 100)}%;background:linear-gradient(90deg,#FFC531,#FF8A3D)"></i></div></div></button>` : ''}
    </div>${tabbar('home')}`;
};

function teensHero(m, h) {
  return `<div class="hero grad">
    <div class="row"><button class="ring" style="--p:${m.levelProgress}" data-go="me" aria-label="Мой профиль"><div>😎</div></button>
      <div style="flex:1"><h2 style="font-size:19px">Салам, ${esc(m.name)}!</h2><button class="small" style="opacity:.9;margin-top:4px" data-go="ranks">${esc(m.rank)} · уровень ${m.level} · все звания ›</button><div><span class="chip tiny" style="margin-top:8px">${esc(m.className)} · ${esc(m.school)}</span></div></div></div>
    <div class="row" style="margin-top:16px"><span class="chip">🔥 ${m.streak} дней</span><span class="chip">🪙 ${fmt(m.coins)}</span><span class="chip">⚡ ${fmt(m.xp)} XP</span></div>
    ${h.latestGrade ? `<button class="row" data-go="diary" style="margin-top:14px;width:100%;background:rgba(255,255,255,.16);border-radius:18px;padding:12px;text-align:left"><span style="font-size:22px">📒</span><div><b class="small">Новая оценка: ${esc(h.latestGrade.subject)} — ${h.latestGrade.value ?? esc(h.latestGrade.quality)}</b><div class="tiny" style="opacity:.8">из «Күндөлүк» · обновлено ${new Date(h.updatedAt).toLocaleTimeString().slice(0, 5)}</div></div></button>` : ''}
  </div>`;
}

function kidsHome(h) {
  const m = h.me; const p = h.pet;
  return `<div class="hero grad" style="padding-bottom:30px;border-radius:0 0 40px 40px">
    <div class="row between"><button class="chip" style="background:#fff;color:var(--ink);font-size:18px" data-go="ranks">👧 ⭐ ${m.coins}</button><button class="chip" style="background:#fff;font-size:22px" data-act="speak">🔊</button></div>
    <div class="row" style="margin-top:12px"><img class="mascot bounce" src="/img/${p.hungry ? 'ilbi-think' : 'ilbi-cheer'}.svg" alt="Илби" style="width:min(150px,38vw);flex:none">
      <div class="col" style="gap:8px"><div class="card" style="color:var(--ink);font-weight:900;font-family:var(--head)">${p.hungry ? 'Я проголодался! Сыграем? 🍎' : 'Спасибо! Я сыт 💛'}</div><div class="small" style="font-weight:800">Сытость ${'🍎'.repeat(p.fullness)}${'⚪'.repeat(3 - p.fullness)}</div></div></div>
  </div>
  <div class="grid2 pad" style="margin-top:18px">
    <button class="tile" style="background:linear-gradient(135deg,#FFD84D,#FFB020)" data-go="diary"><span>📒</span>Дневник</button>
    <button class="tile" style="background:linear-gradient(135deg,#FF7BAC,#FF4F8B)" data-go="lesson" data-id="${h.lessons[0]?.id}"><span>🎮</span>Игры</button>
    <button class="tile" style="background:linear-gradient(135deg,#53E0B4,#20C997)" data-go="stickers"><span>🌟</span>Наклейки</button>
    <button class="tile" style="background:linear-gradient(135deg,#A58BFF,#7A5CFF)" data-go="books"><span>📖</span>Книжки</button>
  </div>${kidsnav('home')}`;
}

function seniorHome(h) {
  const m = h.me;
  return `<div class="pad" style="padding-top:var(--top)">
    <div class="row between"><div><h2 style="font-size:22px;font-family:var(--body)">Доброе утро, ${esc(m.name)}</h2><div class="small muted">${esc(m.className)} · ${esc(m.school)} · ${esc(m.rank)}, ур. ${m.level}</div></div><button class="ico" style="background:linear-gradient(135deg,#2EE6C9,#3A5BFF)" data-go="ranks">👩</button></div>
    <div class="row grad" style="border-radius:28px;padding:20px;margin-top:18px;gap:18px">
      <div class="ring" style="--p:${h.ort.readiness};width:110px;height:110px"><div style="width:90px;height:90px;background:#1A3A8A;color:#fff;font-family:var(--head);font-size:26px">${Math.round(h.ort.readiness * 100)}%</div></div>
      <div style="flex:1"><b>Готовность к ОРТ</b><div class="tiny" style="opacity:.85;margin:4px 0 10px">до основного тура ${h.ort.daysLeft} дн. · слабое место: ${esc(h.ort.weakest)}</div><button class="btn white" style="height:40px;font-size:14px" data-go="ort">Пробный тест</button></div></div>
    <div class="small muted" style="margin:20px 0 8px">Сегодня</div>
    <div class="card">${h.today.map((r) => `<div class="list-row"><b style="color:#2EE6C9;width:52px" class="small">${r.time}</b><div style="flex:1"><b>${esc(r.subject)}</b><div class="tiny muted">${esc(r.room)}</div></div>${r.grade ? `<span class="badge-num">${r.grade}</span>` : ''}</div>`).join('')}</div>
    <div class="grid2" style="margin-top:14px">${[['path', '🧭', 'Профориентация', 'тест · 8 вопросов'], ['unis', '🏛️', 'Вузы', 'куда проходишь по баллу'], ['docs', '📄', 'Документы', 'справки и табель'], ['rewards', '🎟️', 'Награды', `🪙 ${fmt(m.coins)}`]].map(([id, e, t, sub]) => `<button class="card" style="text-align:left" data-go="${id}"><span style="font-size:24px">${e}</span><br><b class="small">${t}</b><div class="tiny muted">${sub}</div></button>`).join('')}</div>
    <div class="card row between" style="margin-top:14px"><span class="small muted">Средний балл за четверть</span><b class="head" style="font-size:22px">${h.average ?? '—'}</b></div>
  </div>${tabbar('home')}`;
}


// ================= СТАРШЕКЛАССНИКИ: ОРТ, профориентация, вузы =================
const fmtDate = (iso) => new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
const pctBar = (v, style = '') => `<div class="bar" style="${style}"><i style="width:${Math.round(v * 100)}%"></i></div>`;

// ---------- ОРТ: подготовка ----------
screens.ort = async () => {
  const o = await api('/api/ort');
  return `${head('Подготовка к ОРТ', 'home', `основной тур через ${o.daysLeft} дн. · ${fmtDate(o.examDate)}`)}
    <div class="pad col">
      <div class="card row" style="gap:16px">
        <div class="ring" style="--p:${o.readiness};width:92px;height:92px;flex:none"><div style="width:74px;height:74px;background:var(--bg);color:var(--ink);font-family:var(--head);font-size:20px">${Math.round(o.readiness * 100)}%</div></div>
        <div style="flex:1;min-width:0"><b>Готовность</b><div class="tiny muted" style="margin-top:4px">${o.best ? `лучший пробный: <b>${o.best}</b> из ${o.max}` : `прогноз: ~${o.predicted} из ${o.max}`}</div><div class="tiny muted">слабое место: ${esc(o.weakest)}</div></div>
      </div>
      <div class="grad" style="border-radius:26px;padding:20px">
        <div class="tiny" style="opacity:.85;font-weight:800;letter-spacing:.08em">ПРОБНЫЙ ТЕСТ</div>
        <h3 style="font-size:20px;margin:6px 0 4px">ОРТ · 4 раздела</h3>
        <div class="small" style="opacity:.9">12 заданий · 20 минут · балл по шкале ОРТ</div>
        <button class="btn white" style="margin-top:14px" data-act="ortStart">Начать пробный ОРТ</button>
      </div>
      <div class="section-title" style="margin:10px 0 0">Разделы</div>
      <div class="card">${o.sections.map((x) => `<div class="list-row"><span class="ico" style="width:42px;height:42px;font-size:20px">${x.emoji}</span><div style="flex:1;min-width:0"><b class="small">${esc(x.title)}</b>${pctBar(x.mastery, 'margin-top:8px')}</div><b class="small">${Math.round(x.mastery * 100)}%</b></div>`).join('')}</div>
      ${o.attempts.length ? `<div class="section-title" style="margin:10px 0 0">Мои попытки</div><div class="card">${o.attempts.map((a) => `<div class="list-row"><span class="small muted" style="width:64px">${fmtDate(a.at)}</span><div style="flex:1" class="small">${a.right} из ${a.total} верно</div><b class="head">${a.score}</b></div>`).join('')}</div>` : ''}
      <button class="card row" data-go="unis" style="text-align:left"><span class="ico">🏛️</span><div style="flex:1"><b>Куда проходишь по баллу</b><div class="tiny muted">вузы и программы с грантами</div></div>›</button>
    </div>${tabbar('ort')}`;
};

// ---------- ОРТ: прохождение ----------
let ortTimer = null;
function stopOrtTimer() { clearInterval(ortTimer); ortTimer = null; }
function tickOrt() {
  const el = document.getElementById('ortTimer');
  if (!S.ort) return stopOrtTimer();
  const left = Math.max(0, Math.round((S.ort.deadline - Date.now()) / 1000));
  if (el) { el.textContent = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`; el.classList.toggle('late', left < 120); }
  if (left === 0) { stopOrtTimer(); toast('Время вышло — проверяем ответы'); submitOrt(); }
  if (S.screen !== 'ortTest') stopOrtTimer();
}
screens.ortTest = () => {
  if (!S.ort) return screens.ort();
  const o = S.ort; const q = o.trial.questions[o.i]; const sec = o.trial.sections.find((x) => x.key === q.section);
  const n = o.trial.questions.length; const answered = Object.keys(o.answers).length;
  setTimeout(() => { if (!ortTimer) ortTimer = setInterval(tickOrt, 500); tickOrt(); }, 0);
  return `<div class="topbar"><button class="back" data-act="ortQuit">✕</button><div style="flex:1;min-width:0"><div class="tiny muted" style="font-weight:800">${sec.emoji} ${esc(sec.title).toUpperCase()}</div><div class="bar" style="margin-top:6px"><i style="width:${((o.i + 1) / n) * 100}%"></i></div></div><span class="chip soft" id="ortTimer">--:--</span></div>
    <div class="pad">
      <div class="tiny muted" style="font-weight:800;letter-spacing:.08em">ЗАДАНИЕ ${o.i + 1} ИЗ ${n}</div>
      ${q.passage ? `<div class="card small" style="margin-top:10px;line-height:1.5">${esc(q.passage)}</div>` : ''}
      <div class="card" style="margin:12px 0;font-family:var(--head);font-size:19px;line-height:1.35">${esc(q.q)}</div>
      <div class="col" style="gap:10px">${q.options.map((t, i) => `<button class="opt ${o.answers[q.id] === i ? 'sel' : ''}" data-act="ortPick" data-id="${i}"><span class="tiny muted">${'АБВГ'[i]}</span> ${esc(t)}</button>`).join('')}</div>
      <div class="row" style="margin-top:18px;gap:10px">
        <button class="btn ghost" style="flex:1" data-act="ortPrev" ${o.i === 0 ? 'disabled' : ''}>← Назад</button>
        ${o.i < n - 1 ? `<button class="btn" style="flex:1" data-act="ortNext">Далее →</button>` : `<button class="btn green" style="flex:1" data-act="ortFinish">Завершить</button>`}
      </div>
      <div class="ortdots">${o.trial.questions.map((x, i) => `<button class="${i === o.i ? 'cur' : ''} ${o.answers[x.id] != null ? 'done' : ''}" data-act="ortJump" data-id="${i}">${i + 1}</button>`).join('')}</div>
      <p class="tiny muted" style="text-align:center;margin-top:8px">Отвечено ${answered} из ${n}</p>
    </div>`;
};
async function submitOrt() {
  if (!S.ort || S.ort.sending) return;
  S.ort.sending = true; stopOrtTimer();
  try {
    S.ortResult = await api('/api/ort/trial', { method: 'POST', body: { answers: S.ort.answers } });
    S.ort = null; S.me = await api('/api/me');
    log(`Пробный ОРТ: ${S.ortResult.score} из ${S.ortResult.max}`);
    go('ortResult');
  } catch (e) { S.ort.sending = false; toast(e.message); }
}

// ---------- ОРТ: результат ----------
screens.ortResult = () => {
  const r = S.ortResult; if (!r) return screens.ort();
  return `<div class="grad" style="padding:var(--top) 20px 24px;text-align:center;position:relative;border-radius:0 0 32px 32px">${r.right / r.total >= 0.75 ? confetti() : ''}
      <div class="tiny" style="opacity:.85;font-weight:800;letter-spacing:.08em">ПРОБНЫЙ ОРТ</div>
      <div style="font-family:var(--head);font-size:56px;line-height:1.1;margin-top:8px">${r.score}<span style="font-size:22px;opacity:.7"> / ${r.max}</span></div>
      <div class="small" style="opacity:.9">${r.right} из ${r.total} верно · готовность ${Math.round(r.summary.readiness * 100)}%</div>
      ${r.award ? `<div class="row" style="justify-content:center;margin-top:12px"><span class="chip">⚡ +${r.award.entry.xp} XP</span><span class="chip">🪙 +${r.award.entry.coins}</span></div>` : ''}
    </div>
    <div class="pad col" style="margin-top:16px">
      <div class="card">${r.bySection.map((x) => `<div class="list-row"><span class="ico" style="width:42px;height:42px;font-size:20px">${x.emoji}</span><div style="flex:1;min-width:0"><b class="small">${esc(x.title)}</b>${pctBar(x.right / x.total, 'margin-top:8px')}</div><b class="small">${x.right}/${x.total}</b></div>`).join('')}</div>
      <button class="card row" data-go="unis" style="text-align:left"><span class="ico">🏛️</span><div style="flex:1"><b>С таким баллом — грант в ${r.unisPassed} вуз${r.unisPassed === 1 ? 'е' : 'ах'}</b><div class="tiny muted">посмотреть программы</div></div>›</button>
      <div class="section-title" style="margin:6px 0 0">Разбор ошибок</div>
      ${r.review.filter((x) => !x.correct).map((x) => `<div class="card"><b class="small">${esc(x.q)}</b><div class="tiny" style="margin-top:8px;color:#FF8A8A">${x.chosen == null ? 'нет ответа' : `твой ответ: ${esc(x.options[x.chosen])}`}</div><div class="tiny" style="color:#2EE6C9">верно: ${esc(x.options[x.correctIndex])}</div><div class="tiny muted" style="margin-top:6px">${esc(x.explain)}</div></div>`).join('') || '<div class="card small">Ошибок нет — отлично! 🎉</div>'}
      <div class="row" style="gap:10px"><button class="btn ghost" style="flex:1" data-go="ort">К подготовке</button><button class="btn" style="flex:1" data-act="ortStart">Ещё раз</button></div>
    </div>${tabbar('ort')}`;
};

// ---------- Профориентация ----------
screens.path = async () => {
  const c = await api('/api/career');
  if (!c) {
    return `${head('Мой путь', 'home', 'профориентация')}
      <div class="pad col">
        <div class="grad" style="border-radius:26px;padding:22px">
          <span style="font-size:40px">🧭</span>
          <h3 style="font-size:21px;margin:8px 0 6px">Кем тебе быть?</h3>
          <p class="small" style="opacity:.9">8 коротких вопросов об интересах. Покажем направления, специальности и вузы, куда ты проходишь по баллу ОРТ.</p>
          <button class="btn white" style="margin-top:14px" data-act="careerStart">Пройти тест · 3 минуты</button>
        </div>
        <div class="card small muted">В бою к ответам добавятся оценки из «Күндөлүк» и результаты олимпиад — с согласия родителя.</div>
      </div>${tabbar('path')}`;
  }
  const top = c.directions.slice(0, 3);
  return `${head('Мой путь', 'home', `тест пройден ${fmtDate(c.at)}`)}
    <div class="pad col">
      <div class="grad" style="border-radius:26px;padding:20px"><div class="tiny" style="opacity:.85;font-weight:800;letter-spacing:.08em">ТЕБЕ ПОДХОДИТ</div><h3 style="font-size:22px;margin-top:6px">${top[0].emoji} ${esc(top[0].title)}</h3><div class="row" style="flex-wrap:wrap;gap:6px;margin-top:10px">${top[0].specialties.map((x) => `<span class="chip">${esc(x)}</span>`).join('')}</div><button class="btn white" style="margin-top:14px" data-go="unis" data-id="${top[0].key}">Вузы по направлению</button></div>
      <div class="section-title" style="margin:8px 0 0">Все направления</div>
      ${c.directions.map((d) => `<button class="card" style="text-align:left" data-go="unis" data-id="${d.key}"><div class="row"><span class="ico">${d.emoji}</span><div style="flex:1;min-width:0"><b>${esc(d.title)}</b>${pctBar(d.pct / 100, 'margin-top:8px')}</div><b class="head">${d.pct}%</b></div><div class="tiny muted" style="margin-top:8px">${d.specialties.map(esc).join(' · ')}</div></button>`).join('')}
      <button class="btn ghost" data-act="careerStart">Пройти заново</button>
    </div>${tabbar('path')}`;
};
screens.career = () => {
  if (!S.career) return screens.path();
  const c = S.career; const q = c.quiz[c.i];
  return `<div class="topbar"><button class="back" data-go="path">✕</button><div style="flex:1"><div class="bar"><i style="width:${((c.i + 1) / c.quiz.length) * 100}%"></i></div></div><span class="small muted">${c.i + 1}/${c.quiz.length}</span></div>
    <div class="pad">
      <div class="grad" style="border-radius:26px;padding:24px 20px;margin:8px 0 16px;font-family:var(--head);font-size:21px;line-height:1.3">${esc(q.q)}</div>
      <div class="col" style="gap:10px">${q.options.map((t, i) => `<button class="opt ${c.answers[q.id] === i ? 'sel' : ''}" data-act="careerPick" data-id="${i}">${esc(t)}</button>`).join('')}</div>
      ${c.i > 0 ? '<button class="btn ghost" style="margin-top:16px" data-act="careerPrev">← Предыдущий вопрос</button>' : ''}
    </div>`;
};

// ---------- Вузы ----------
screens.unis = async () => {
  if (S.params.id) S.uniFilter = { ...(S.uniFilter || {}), direction: S.params.id };
  const f = S.uniFilter || {};
  const qs = new URLSearchParams({ ...(f.direction ? { direction: f.direction } : {}), ...(f.passing ? { passing: '1' } : {}) });
  const u = await api(`/api/universities?${qs}`);
  if (!f.direction && u.recommended && f.auto !== false) { S.uniFilter = { ...f, direction: u.recommended, auto: false }; return screens.unis(); }
  const chip = (key, label, on) => `<button class="chip ${on ? 'solid' : 'soft'}" data-act="uniDir" data-id="${key}">${label}</button>`;
  return `${head('Вузы Кыргызстана', 'home', `твой балл: ${u.myScore} (${u.scoreSource})`)}
    <div class="hscroll">${chip('', 'Все', !f.direction)}${u.directions.map((d) => chip(d.key, `${d.emoji} ${esc(d.title)}`, f.direction === d.key)).join('')}</div>
    <div class="pad col">
      <button class="card row" data-act="uniPassing" style="text-align:left;padding:12px 16px"><span class="switch ${f.passing ? 'on' : ''}"><i></i></span><span class="small" style="flex:1"><b>Прохожу на грант</b> по своему баллу</span><span class="tiny muted">${u.list.length}</span></button>
      ${u.list.map((x) => {
        // по направлению — его программа; иначе — лучшая, куда проходишь, или с самым низким порогом
        const p = f.direction ? x.programs[0] : ([...x.programs].filter((y) => y.passes).sort((a, b) => b.grant - a.grant)[0] || [...x.programs].sort((a, b) => a.grant - b.grant)[0]);
        return `<button class="card" style="text-align:left" data-go="uni" data-id="${x.id}">
          <div class="row"><span class="ico" style="background:linear-gradient(135deg,${x.color[0]},${x.color[1]});color:#fff;font-family:var(--head);font-size:${x.short.length > 4 ? 11 : 14}px;font-weight:800">${esc(x.short)}</span><div style="flex:1;min-width:0"><b class="small" style="display:block;line-height:1.3">${esc(x.name)}</b><div class="tiny muted">${esc(x.city)} · ${esc(x.type)} · ${x.programs.length} прогр.</div></div></div>
          <div class="row between" style="margin-top:10px;gap:8px"><span class="tiny" style="min-width:0">${esc(p.title)}</span><span class="chip ${p.passes ? 'pass' : 'soft'} tiny" style="flex:none">${p.passes ? '✓ грант' : `грант от ${p.grant}`}</span></div>
        </button>`;
      }).join('') || '<div class="card small muted">По фильтру ничего нет. Поднимите балл на пробном ОРТ или выключите фильтр.</div>'}
      <p class="tiny muted">Проходные баллы и цены — условные (мок). В бою — данные вузов и ЦООМО.</p>
    </div>${tabbar('unis')}`;
};
screens.uni = async () => {
  const u = await api(`/api/universities/${S.params.id}`);
  return `<div class="ghead" style="background:linear-gradient(135deg,${u.color[0]},${u.color[1]});color:#fff"><div class="topbar"><button class="back" data-go="unis">←</button><div style="min-width:0"><h3 style="font-size:20px">${esc(u.short)}</h3><div class="small" style="opacity:.85">${esc(u.city)} · ${esc(u.type)}</div></div></div><p class="small" style="margin-top:12px;opacity:.95;position:relative">${esc(u.name)}</p></div>
    <div class="pad col">
      <div class="card row between"><span class="small muted">Твой балл ОРТ</span><b class="head" style="font-size:22px">${u.myScore}</b></div>
      <div class="section-title" style="margin:6px 0 0">Программы</div>
      ${u.programs.map((p) => `<div class="card"><div class="row between" style="gap:8px"><b class="small" style="min-width:0">${esc(p.title)}</b><span class="chip ${p.passes ? 'pass' : 'soft'} tiny" style="flex:none">${p.passes ? '✓ проходишь' : `не хватает ${p.gap}`}</span></div>
        <div class="tiny muted" style="margin-top:6px">${esc(p.directionTitle)}${u.career === p.direction ? ' · <b style="color:var(--accent)">твоё направление</b>' : ''}</div>
        <div class="row" style="margin-top:10px;gap:16px"><div><div class="tiny muted">грант от</div><b>${p.grant}</b></div><div><div class="tiny muted">контракт в год</div><b>${p.contract ? `${fmt(p.contract)} сом` : 'нет, только грант'}</b></div></div>
        ${pctBar(Math.min(1, u.myScore / p.grant), 'margin-top:10px')}</div>`).join('')}
      <button class="btn" data-act="ortStart">Поднять балл: пробный ОРТ</button>
    </div>${tabbar('unis')}`;
};

// ---------- навигация ----------
function tabbar(active) {
  const senior = S.me?.mode === 'senior';
  const items = senior ? [['home', '🏠', 'Главная'], ['ort', '📈', 'ОРТ'], ['path', '🧭', 'Путь'], ['unis', '🏛️', 'Вузы'], ['me', '👤', 'Профиль']] : [['home', '🏠', 'Главная'], ['diary', '📒', 'Дневник'], ['lessons', '▶️', 'Уроки'], ['quests', '🎯', 'Квесты'], ['rewards', '🎁', 'Награды']];
  return `<nav class="tabbar">${items.map(([id, e, l]) => `<button class="${id === active ? 'on' : ''}" data-go="${id}"><span>${e}</span>${l}</button>`).join('')}</nav>`;
}
function kidsnav(active) { return `<nav class="kidsnav">${[['home', '🏠'], ['lessons', '🎮'], ['stickers', '🧸']].map(([id, e]) => `<button class="${id === active ? 'on' : ''}" data-go="${id}">${e}</button>`).join('')}</nav>`; }
// градиентная шапка экрана с орнаментом тюндюка, как в прототипе
const head = (title, back = 'home', sub = '') => `<div class="ghead grad"><div class="topbar"><button class="back" data-go="${back}">←</button><div><h3 style="font-size:22px">${title}</h3>${sub ? `<div class="small" style="opacity:.85;margin-top:2px">${sub}</div>` : ''}</div></div></div>`;
const top = (title, back = 'home') => `<div class="topbar"><button class="back" data-go="${back}">←</button><h3 style="font-size:20px">${title}</h3></div>`;
const navFor = (id) => (S.me?.mode === 'kids' ? kidsnav(id) : tabbar(id));

// ---------- дневник ----------
screens.diary = async () => {
  const d = await api('/api/diary');
  const kids = d.mode === 'kids';
  return `${head(kids ? 'Мой дневник' : 'Дневник', 'home', 'оценки из «Күндөлүк»')}
    <div class="pad col">
      <div class="tiny muted">Источник: ${esc(d.source)} · обновлено ${new Date(d.updatedAt).toLocaleTimeString().slice(0, 5)}</div>
      ${d.grades.map((g) => `<div class="card row"><span class="ico">${kids ? (g.icon || '⭐') : '📘'}</span><div style="flex:1"><b>${esc(g.subject)}</b><div class="tiny muted">${esc(g.date)} · ${esc(g.teacher || '')}${g.kind ? ` · ${esc(g.kind)}` : ''}</div></div><span class="badge-num" style="${kids ? 'background:#FFF4D6;color:#E59A00;min-width:auto;padding:0 12px' : ''}">${g.value ?? esc(g.quality)}</span></div>`).join('') || '<p class="muted">Пока нет оценок</p>'}
      ${d.average ? `<div class="card row between"><b>Средний балл</b><b class="head">${d.average}</b></div>` : ''}
    </div>${navFor('diary')}`;
};

// ---------- уроки и тесты ----------
screens.lessons = async () => {
  const ls = await api('/api/lessons');
  return `${head(S.me.mode === 'kids' ? 'Игры-уроки' : 'Уроки от учителя', 'home', 'задано в «Күндөлүк»')}<div class="pad col">${ls.map((l) => `<button class="card row" style="text-align:left" data-go="lesson" data-id="${l.id}"><span class="ico" style="background:linear-gradient(135deg,${l.color[0]},${l.color[1]})">${l.emoji}</span><div style="flex:1"><b>${esc(l.title)}</b><div class="tiny muted">${esc(l.subject)} · ${esc(l.teacher)} · ${l.minutes} мин</div></div>${l.watched ? '✅' : '▶'}</button>`).join('')}</div>${navFor('lessons')}`;
};

screens.lesson = async () => {
  const l = await api(`/api/lessons/${S.params.id}`);
  S.lesson = l;
  return `<div class="dark" style="height:290px;background:linear-gradient(135deg,#1A1F6B,${l.color[0]},${l.color[1]});color:#fff;position:relative;padding:var(--top) 20px 20px">
      <button class="back" data-go="home">←</button>
      <div style="text-align:center;font-size:64px;margin-top:-6px">${l.emoji}</div>
      <button id="play" data-act="play" style="position:absolute;left:50%;top:150px;transform:translateX(-50%);width:64px;height:64px;border-radius:32px;background:#fff;color:${l.color[0]};font-size:24px">${l.watched ? '✓' : '▶'}</button>
      <div class="bar" style="position:absolute;left:20px;right:20px;bottom:20px;height:6px;background:rgba(255,255,255,.3)"><i id="vprog" style="width:${l.watched ? 100 : 0}%;background:var(--accent,#B6F23C)"></i></div>
    </div>
    <div class="pad" style="margin-top:18px"><h2 style="font-size:22px">${esc(l.title)}</h2><div class="small muted" style="margin:6px 0 14px">${esc(l.teacher)} · ${esc(l.source)}</div>
    <div class="card">${l.chapters.map(([t, n], i) => `<div class="list-row"><span class="ico" style="width:40px;height:40px;font-size:14px">${i + 1}</span><div><b class="small">${esc(n)}</b><div class="tiny muted">${t}</div></div></div>`).join('')}</div>
    <div class="card small" style="margin-top:12px">📖 Учебник: ${esc(l.textbook)}</div>
    <button class="btn" style="margin-top:16px" data-act="startTest" ${l.watched ? '' : 'disabled id="startTest"'}>Пройти тест</button>
    <p class="tiny muted" style="text-align:center;margin-top:8px">${l.watched ? 'Видео засчитано' : 'Тест откроется после просмотра'}</p></div>`;
};

screens.test = () => {
  const t = S.test; const q = t.questions[t.i]; const kids = S.me.mode === 'kids';
  const opts = q.options.map((o, i) => {
    let cls = kids ? 'kopt' : 'opt';
    if (t.checked) cls += i === t.checked.correctIndex ? ' ok' : i === t.choice ? ' bad' : '';
    else if (i === t.choice) cls += ' sel';
    return `<button class="${cls}" data-choice="${i}">${kids ? esc(o) : `<span class="tiny muted">${'ABCD'[i]}</span> ${esc(o)}`}</button>`;
  }).join('');
  return `<div class="topbar"><button class="back" data-go="lesson" data-id="${S.lesson.id}">✕</button><div class="row" style="flex:1;gap:6px">${t.questions.map((_, i) => `<i style="flex:1;height:10px;border-radius:5px;background:${i < t.i ? 'linear-gradient(90deg,var(--g1),var(--g2))' : i === t.i ? 'var(--g2)' : '#E3E6F3'}"></i>`).join('')}</div></div>
    <div class="pad"><div class="tiny" style="color:var(--g2);font-weight:800;letter-spacing:.1em">ВОПРОС ${t.i + 1} ИЗ ${t.questions.length}</div>
    <div class="grad" style="border-radius:28px;padding:26px 20px;margin:12px 0 18px;font-family:var(--head);font-size:${kids ? 26 : 22}px;text-align:center">${esc(q.q)}</div>
    <div class="${kids ? 'row' : 'grid2'}" style="${kids ? 'gap:12px' : ''}">${opts}</div></div>
    ${t.checked ? `<div class="sheet ${t.checked.correct ? 'ok' : 'bad'}"><h2 style="font-size:22px">${t.checked.correct ? 'Верно! 👍' : 'Почти! Опыт не сгорает'}</h2><p class="small" style="margin:8px 0 16px">${esc(t.checked.explain)}</p><button class="btn ${t.checked.correct ? 'green' : ''}" data-act="next">Дальше</button></div>`
      : `<div class="pad" style="position:absolute;left:0;right:0;bottom:28px"><button class="btn" data-act="check" ${t.choice == null ? 'disabled' : ''}>Проверить</button></div>`}`;
};

screens.result = () => {
  const r = S.result; const pct = r.right / r.total;
  return `<div class="grad" style="flex:1;padding:60px 20px 24px;text-align:center;position:relative">${confetti()}
    ${S.me?.mode === 'kids' ? '<img class="mascot bounce" src="/img/ilbi-cheer.svg" alt="" style="width:min(200px,50vw);margin:0 auto 8px">' : ''}<div class="ring" style="--p:${pct};width:170px;height:170px;margin:0 auto"><div style="width:140px;height:140px;background:transparent;color:#fff;font-family:var(--head);font-size:44px;background:rgba(0,0,0,.08)">${r.right}/${r.total}</div></div>
    <h2 style="font-size:28px;margin-top:18px">${r.understood ? 'Тема понята!' : 'Попробуй ещё раз'}</h2>
    <div class="row" style="margin-top:18px;justify-content:center">${r.award ? `<span class="chip" style="font-size:18px">⚡ +${r.award.xp} XP</span><span class="chip" style="font-size:18px">🪙 +${r.award.coins}</span>` : `<span class="chip">${r.alreadyCounted ? 'Уже засчитано раньше' : 'Без начисления'}</span>`}</div>
    ${r.achievements.map((a) => `<div class="card row" style="background:#fff;color:#14213D;margin-top:18px;text-align:left"><span class="ico" style="background:linear-gradient(135deg,#FFD84D,#FF8A3D);font-size:30px;width:64px;height:64px">${a.emoji}</span><div><div class="tiny" style="color:#FF8A3D;font-weight:800">НОВОЕ ДОСТИЖЕНИЕ</div><b>${esc(a.title)}</b>${a.unlocksTheme ? '<div class="tiny muted">Открыта новая тема в «Моём стиле»</div>' : ''}</div></div>`).join('')}
    <p class="small" style="opacity:.85;margin:18px 0">👩‍🏫 Учитель увидит, что тема ${r.understood ? 'понята' : 'требует повторения'} — без оценки в журнал</p>
    <button class="btn white" data-go="home">Забрать награды</button></div>`;
};

// ---------- игровые экраны ----------
const RULE_LABELS = { 'grade.5': 'пятёрка', 'grade.4': 'четвёрка', 'grade.quality': 'похвала учителя', 'lesson.watched': 'видео-урок', 'test.passed': 'тест 70%+', 'test.excellent': 'тест 90%+', 'chapter.read': 'глава учебника', 'ort.trial': 'пробный ОРТ', 'career.done': 'профориентация' };
screens.ranks = async () => {
  const g = await api('/api/game/profile'); const kids = S.me.mode === 'kids';
  const colors = [['#53E0B4', '#20C997'], ['#4FC3FF', '#3A5BFF'], ['#A58BFF', '#8A4DFF'], ['#FF8A3D', '#FF4FA3'], ['#FFD84D', '#C9932B']];
  return `<div class="hero grad" style="padding-bottom:20px">${top(kids ? 'Илби растёт' : 'Звания').replace('topbar', 'topbar" style="padding:0 0 12px')}
    <div class="row"><span class="ico" style="width:72px;height:72px;font-size:36px;background:rgba(255,255,255,.25)">${g.rankEmoji}</span><div style="flex:1"><h3>${esc(g.rank)} · уровень ${g.level}</h3><div class="small" style="opacity:.9">ещё ${g.xpToNext} ${kids ? '⭐' : 'XP'} до уровня ${g.level + 1}</div><div class="bar" style="margin-top:8px;background:rgba(255,255,255,.25)"><i style="width:${g.levelProgress * 100}%;background:var(--accent)"></i></div></div></div>
    <div class="row" style="flex-wrap:wrap;gap:6px;margin-top:12px">${g.rules.map((r) => `<span class="chip tiny">${esc(RULE_LABELS[r.key] || r.key)} +${r.xp}</span>`).join('')}</div></div>
    <div class="pad col" style="margin-top:16px">${g.ranks.map((r, i) => `<div class="card row" style="${r.state === 'current' ? `border:2.5px solid ${colors[i][1]}` : ''};${r.state === 'locked' ? 'opacity:.6' : ''}"><span class="ico" style="background:${r.state === 'locked' ? '#DDE2EE' : `linear-gradient(135deg,${colors[i][0]},${colors[i][1]})`};font-size:28px">${r.emoji}</span><div style="flex:1"><b class="head">${r.name}</b> <span class="chip soft tiny">ур. ${r.levels}</span><div class="tiny muted" style="margin-top:4px">${esc(r.perk)}</div></div><b>${r.state === 'done' ? '✓' : r.state === 'current' ? `${Math.round(g.levelProgress * 100)}%` : '🔒'}</b></div>`).join('')}</div>${navFor('me')}`;
};

screens.quests = async () => {
  const [qs, lb] = await Promise.all([api('/api/game/quests'), api('/api/game/leaderboard')]);
  return `<div class="hero grad"><h2 style="font-size:26px">Квесты</h2><div class="small" style="opacity:.85">обновятся завтра</div></div>
    <div class="pad"><div class="card" style="margin-top:-10px">${qs.map((q) => `<div class="list-row"><span class="ico">${q.progress >= q.target ? '✅' : q.emoji}</span><div style="flex:1"><b class="small">${esc(q.title)}</b><div class="bar" style="margin-top:6px"><i style="width:${(q.progress / q.target) * 100}%"></i></div></div><span class="chip" style="background:#FFF4D6;color:#8A5A00">+${q.coins} 🪙</span></div>`).join('')}</div>
    <div class="section-title" style="margin:20px 0 10px">Рейтинг класса · неделя</div>
    <div class="card">${lb.map((r) => `<div class="list-row" style="${r.me ? 'background:rgba(138,77,255,.1);border-radius:14px;padding:12px 8px' : ''}"><b style="width:28px">${['🥇', '🥈', '🥉'][r.place - 1] || r.place}</b><span style="font-size:22px">${r.avatar}</span><b style="flex:1" class="small">${esc(r.name)}</b><b class="small">${fmt(r.xp)} XP</b></div>`).join('')}</div></div>${tabbar('quests')}`;
};

screens.rewards = async () => {
  const [items, orders] = await Promise.all([api('/api/rewards'), api('/api/rewards/orders')]);
  const kids = S.me.mode === 'kids';
  const tiers = [[1, 'Уровень 1 · для всех'], [2, 'Уровень 2 · с ранга Тай'], [3, 'Уровень 3 · с ранга Дөнөн']];
  return `<div class="hero grad"><h2 style="font-size:26px">Награды</h2><span class="chip" style="margin-top:10px">${kids ? '⭐' : '🪙'} ${fmt(S.me.coins)} ${kids ? 'звёзд' : 'тыйын'}</span></div>
    <div class="pad">
    ${orders.length ? `<div class="section-title" style="margin:16px 0 10px">Мои заказы</div><div class="col">${orders.slice(0, 3).map((o) => `<button class="card row" style="text-align:left" data-go="voucher" data-id="${o.id}"><span style="font-size:28px">${o.emoji}</span><div style="flex:1"><b class="small">${esc(o.title)}</b><div class="tiny muted">${{ pending_parent: '⏳ ждёт одобрения родителя', approved: '✅ ваучер готов', rejected: '↩ не одобрено, тыйыны вернулись', redeemed: '🎉 использован', expired: '⌛ истёк срок одобрения' }[o.status]}</div></div>›</button>`).join('')}</div>` : ''}
    ${tiers.map(([t, title]) => { const list = items.filter((i) => i.tier === t); return list.length ? `<div class="small muted" style="margin:18px 0 8px;font-weight:700">${title}</div><div class="grid2">${list.map((r) => `<button class="card" style="text-align:left;${r.locked ? 'opacity:.55' : ''}" data-act="order" data-id="${r.id}"><div class="row between"><span style="font-size:36px">${r.emoji}</span>${r.locked ? '🔒' : ''}</div><b class="small" style="display:block;margin:8px 0">${esc(r.title)}</b><span class="chip" style="background:#FFF4D6;color:#8A5A00">${kids ? '⭐' : '🪙'} ${fmt(r.price)}</span><div class="tiny muted" style="margin-top:6px">${esc(r.partner)}</div></button>`).join('')}</div>` : ''; }).join('')}
    </div>${navFor('rewards')}`;
};

screens.voucher = async () => {
  const o = (await api('/api/rewards/orders')).find((x) => x.id === S.params.id);
  S.voucher = o;
  return `<div class="grad" style="flex:1;padding:0 20px 24px">${top('Мой ваучер', 'rewards')}
    <span class="chip solid">${o.status === 'pending_parent' ? '⏳ Ждём одобрения в Түндүке' : o.status === 'rejected' ? '↩ Не одобрено' : '✓ Одобрено родителем'}</span>
    <div class="card" style="background:#fff;color:#14213D;margin-top:14px;padding:0;overflow:hidden">
      <div style="background:linear-gradient(135deg,#FF8A3D,#FFC531);padding:18px;color:#fff"><span style="font-size:40px">${o.emoji}</span><h3 style="font-size:22px;margin-top:6px">${esc(o.title)}</h3><div class="small">${esc(o.voucher?.note || o.partner)}</div></div>
      <div style="padding:18px;text-align:center">${o.voucher ? `<canvas class="qr" id="qr" width="180" height="180" style="width:180px;height:180px"></canvas><div class="head" style="margin-top:10px">${esc(o.voucher.code)}</div><div class="tiny muted">Именной · передать нельзя · до ${esc(o.voucher.validUntil)}</div>` : '<p class="muted" style="padding:40px 0">QR появится после одобрения</p>'}
      <div class="list-row" style="text-align:left"><span class="muted small" style="flex:1">Стоимость</span><b class="small">${fmt(o.price)} 🪙</b></div></div></div>
    <button class="btn white" style="margin-top:16px" data-go="rewards">Готово</button></div>`;
};

screens.me = async () => {
  const [g, ach] = await Promise.all([api('/api/game/profile'), api('/api/game/achievements')]);
  return `<div class="hero grad"><div class="row"><div class="ring" style="--p:${g.levelProgress}"><div>${S.me.mode === 'senior' ? '👩' : '😎'}</div></div><div><h2 style="font-size:20px">${esc(S.me.name)} ${esc(S.me.lastName[0])}.</h2><div class="small" style="opacity:.9">${esc(g.rank)} · уровень ${g.level}</div></div></div></div>
    <div class="pad col" style="margin-top:16px">
      ${[['ranks', '🏆', 'Звания и уровни'], ['style', '🎨', 'Мой стиль'], ['diary', '📒', 'Дневник'], ['rewards', '🎁', 'Награды и ваучеры'], ...(S.me.mode === 'senior' ? [['docs', '📄', 'Документы'], ['unis', '🏛️', 'Вузы']] : [])].map(([id, e, t]) => `<button class="card row" style="text-align:left" data-go="${id}"><span class="ico">${e}</span><b style="flex:1">${t}</b>›</button>`).join('')}
      <div class="section-title" style="margin:8px 0 0">Достижения</div>
      <div class="grid2">${ach.map((a) => `<div class="card" style="${a.got ? '' : 'opacity:.5'}"><span style="font-size:30px">${a.got ? a.emoji : '🔒'}</span><div class="small" style="font-weight:700;margin-top:6px">${esc(a.title)}</div></div>`).join('')}</div>
    </div>${tabbar('me')}`;
};

screens.style = async () => {
  const s = await api('/api/styles');
  return `${head('Мой стиль', 'me', 'темы и рамки за достижения')}<div class="pad"><p class="small muted">Темы открываются достижениями</p>
    <div class="grid2" style="grid-template-columns:repeat(4,1fr);margin-top:12px">${s.themes.map((t) => `<button data-act="theme" data-id="${t.id}" style="text-align:center"><div style="height:72px;border-radius:22px;background:linear-gradient(135deg,${t.colors[0]},${t.colors[1]});display:grid;place-items:center;font-size:22px;${s.current === t.id ? 'outline:3px solid var(--ink);outline-offset:2px' : ''}">${t.open ? (s.current === t.id ? '✓' : '') : '🔒'}</div><div class="tiny" style="margin-top:6px;${t.open ? '' : 'color:var(--muted)'}">${esc(t.open ? t.name : t.need)}</div></button>`).join('')}</div></div>${navFor('me')}`;
};

screens.stickers = async () => {
  const s = await api('/api/styles');
  return `${head('Мой альбом')}<div class="pad"><div class="card row"><span style="font-size:26px">🌟</span><div class="bar" style="flex:1"><i style="width:${(s.stickers.length / 30) * 100}%;background:linear-gradient(90deg,#FFD84D,#FF7BAC)"></i></div><b>${s.stickers.length} / 30</b></div>
    <div class="grid2" style="grid-template-columns:repeat(4,1fr);margin-top:14px">${[...s.stickers, '🔒', '🔒', '🔒', '🔒'].map((e) => `<div class="card" style="text-align:center;font-size:34px;padding:12px 0">${e}</div>`).join('')}</div>
    <h3 style="margin:18px 0 10px">Наряды для Илби</h3><div class="grid2" style="grid-template-columns:repeat(4,1fr)">${['🧢', '🎩', '👑', '🧣'].map((e, i) => `<div class="card" style="text-align:center;font-size:30px;${i > 1 ? 'opacity:.4' : ''}">${e}<div class="tiny">${i > 1 ? '🔒' : 'есть'}</div></div>`).join('')}</div>
    <button class="btn" style="margin-top:16px" data-go="rewards">Семейные призы ⭐</button></div>${kidsnav('stickers')}`;
};

screens.books = async () => {
  const b = await api('/api/textbooks');
  return `${head('Книжки', 'home', 'учебники и сказки')}<div class="pad col">${b.map((x) => `<div class="card row"><span class="ico" style="background:${x.cover};color:#fff">📖</span><div style="flex:1"><b>${esc(x.title)}</b><div class="tiny muted">${x.chapters} глав · ${esc(x.source)}</div></div><button class="chip soft" data-act="read" data-id="${x.id}">Читать</button></div>`).join('')}</div>${navFor('home')}`;
};

screens.docs = async () => `${head('Документы', 'home', 'справки с подписью школы')}<div class="pad col"><div class="card"><b>Справка с места учёбы</b><div class="tiny muted">для ОРТ · подпись школы · мок</div><canvas class="qr" id="qr" width="140" height="140" style="width:140px;height:140px;margin:12px 0"></canvas></div><div class="card small">📘 Табель · 1 четверть<br>🏅 Диплом олимпиады · химия</div><p class="tiny muted">Заказ справки 16+ — с подтверждением родителя в Түндүке</p></div>${tabbar('docs')}`;

// ---------- родитель в Түндүке ----------
screens.parent = async () => {
  await parentLogin();
  const [kids, orders, notes] = await Promise.all([api('/api/parent/children', { as: 'parent' }), api('/api/parent/orders', { as: 'parent' }), api('/api/parent/notifications', { as: 'parent' })]);
  const pending = orders.filter((o) => o.status === 'pending_parent');
  const code = S.screen === 'qr' && !S.qrConfirmed ? S.qr?.code : null;
  return `<div class="thead"><div class="row between"><div><h2 style="font-family:var(--body);font-size:24px">Түндүк</h2><div class="small" style="opacity:.85">Кабинет родителя · Эркин Т.</div></div><button class="back" data-act="closeParent">✕</button></div></div>
    <div class="pad col" style="margin-top:16px">
      ${code ? `<div class="card"><b>Запрос на вход в Түндүк Kids</b><div class="small muted" style="margin:6px 0 10px">Код ${esc(code)} совпадает с экраном ребёнка. Кому даём доступ? Класс берётся из «Күндөлүк» и определяет режим.</div>
        ${kids.map((k) => `<button class="list-row" style="width:100%;text-align:left" data-act="confirm" data-id="${k.id}"><span class="ico">${{ kids: '👧', teens: '👦', senior: '👩' }[k.mode]}</span><div style="flex:1"><b>${esc(k.name)}</b><div class="tiny muted">${k.grade} «${esc(k.letter)}» · ${esc(k.school)}</div></div><span class="chip soft tiny">${esc(k.modeTitle)}</span></button>`).join('')}</div>` : ''}
      ${pending.map((o) => `<div class="card"><div class="row"><span style="font-size:34px">${o.emoji}</span><div style="flex:1"><b>${esc(o.child)} просит: ${esc(o.title)}</b><div class="small muted">${fmt(o.price)} тыйын · ${esc(o.partner)}</div></div></div><div class="row" style="margin-top:12px"><button class="btn" style="height:44px" data-act="approve" data-id="${o.id}">Одобрить</button><button class="btn ghost" style="height:44px" data-act="reject" data-id="${o.id}">Отклонить</button></div></div>`).join('')}
      <div class="section-title" style="margin:6px 0 0">Дети</div>
      ${kids.map((k) => `<div class="card row"><span class="ico">${{ kids: '👧', teens: '👦', senior: '👩' }[k.mode]}</span><div style="flex:1"><b>${esc(k.name)} · ${k.grade} кл.</b><div class="tiny muted">${esc(k.modeTitle)} · ${k.linked ? 'подключён' : 'не подключён'}</div></div></div>`).join('')}
      <div class="section-title" style="margin:6px 0 0">Уведомления</div>
      <div class="card">${notes.slice(0, 6).map((n) => `<div class="list-row"><div><b class="small">${esc(n.title)}</b><div class="tiny muted">${esc(n.body)}</div></div></div>`).join('') || '<span class="small muted">Пока пусто</span>'}</div>
    </div>`;
};

// ---------- рендер и действия ----------
async function render() {
  const fn = screens[S.screen] || screens.welcome;
  const parent = S.view === 'parent';
  $app.className = `phone s-${parent ? 'parent' : S.screen} ${parent ? 'tunduk' : ''} ${!parent && S.me ? `m-${S.me.mode} t-${S.me.theme}` : ''}`;
  document.querySelectorAll('#demo [data-demo=as],#demo [data-demo=parent]').forEach((x) => x.classList.toggle('on', x.dataset.demo === 'parent' ? parent : !parent && S.me?.id === x.dataset.id));
  const tc = parent ? '#1E5EF3' : !S.me ? '#3A5BFF' : { kids: '#FFC94D', teens: '#3A5BFF', senior: '#0B1530' }[S.me.mode];
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', tc);

  try {
    const html = await (parent ? screens.parent() : fn());
    $app.innerHTML = `<div class="scroll ${S.anim || ''}">${html}</div>`;
    S.anim = '';
    // панели навигации и листы должны висеть поверх прокрутки
    $app.querySelectorAll('.tabbar,.kidsnav,.sheet').forEach((n) => $app.appendChild(n));
    const qr = $app.querySelector('#qr');
    if (qr) drawQR(qr, S.voucher?.voucher?.code || S.qr?.sessionId || 'doc');
  } catch (e) {
    if (e.message !== 'auth') $app.innerHTML = `<div class="pad" style="padding-top:80px"><h3>Что-то пошло не так</h3><p class="muted small" style="margin:10px 0">${esc(e.message)}</p><button class="btn" data-go="home">На главную</button></div>`;
  }
}

$app.addEventListener('click', async (ev) => {
  const el = ev.target.closest('[data-go],[data-act],[data-key],[data-choice]');
  if (!el) return;
  try {
    if (el.dataset.go) return go(el.dataset.go, { id: el.dataset.id }, { back: el.classList.contains('back') });
    if (el.dataset.key) return pinKey(el.dataset.key, el.dataset.kind);
    if (el.dataset.choice != null && S.test && !S.test.checked) { S.test.choice = Number(el.dataset.choice); return render(); }
    await actions[el.dataset.act]?.(el);
  } catch (e) { toast(e.message); }
});

const actions = {
  async ortStart() {
    const trial = await api('/api/ort/trial');
    S.ort = { trial, i: 0, answers: {}, deadline: Date.now() + trial.minutes * 60000 };
    stopOrtTimer(); go('ortTest');
  },
  ortPick(el) { const q = S.ort.trial.questions[S.ort.i]; S.ort.answers[q.id] = Number(el.dataset.id); render(); },
  ortNext() { S.ort.i = Math.min(S.ort.trial.questions.length - 1, S.ort.i + 1); render(); },
  ortPrev() { S.ort.i = Math.max(0, S.ort.i - 1); render(); },
  ortJump(el) { S.ort.i = Number(el.dataset.id); render(); },
  async ortFinish() {
    const left = S.ort.trial.questions.length - Object.keys(S.ort.answers).length;
    if (left && !S.ort.confirm) { S.ort.confirm = true; toast(`Без ответа: ${left}. Нажми «Завершить» ещё раз`); return; }
    await submitOrt();
  },
  ortQuit() { if (!S.ort?.quit) { S.ort.quit = true; toast('Выйти? Ответы не сохранятся. Нажми ✕ ещё раз'); return; } stopOrtTimer(); S.ort = null; go('ort', {}, { back: true }); },
  async careerStart() { S.career = { quiz: await api('/api/career/quiz'), i: 0, answers: {} }; go('career'); },
  async careerPick(el) {
    const c = S.career; c.answers[c.quiz[c.i].id] = Number(el.dataset.id);
    if (c.i < c.quiz.length - 1) { c.i += 1; return render(); }
    const r = await api('/api/career', { method: 'POST', body: { answers: c.answers } });
    S.career = null; S.me = await api('/api/me');
    toast(`${r.directions[0].emoji} Тебе подходит: ${r.directions[0].title}`);
    S.uniFilter = { direction: r.top, auto: false };
    go('path');
  },
  careerPrev() { S.career.i = Math.max(0, S.career.i - 1); render(); },
  uniDir(el) { S.uniFilter = { ...(S.uniFilter || {}), direction: el.dataset.id || '', auto: false }; S.params = {}; render(); },
  uniPassing() { S.uniFilter = { ...(S.uniFilter || {}), passing: !(S.uniFilter || {}).passing, auto: false }; S.params = {}; render(); },
  async loginAs(el) { await loginAs(el.dataset.id); },
  async openParent() { S.view = 'parent'; render(); },
  async closeParent() { S.view = 'kid'; render(); },
  async confirm(el) {
    await api('/api/parent/qr/confirm', { method: 'POST', as: 'parent', body: { code: S.qr.code, studentId: el.dataset.id } });
    toast('Доступ подтверждён в Түндүке'); log('Родитель подтвердил вход');
    S.qrConfirmed = true; S.view = 'kid'; render();
  },
  async approve(el) { await api(`/api/parent/orders/${el.dataset.id}/approve`, { method: 'POST', as: 'parent' }); toast('Награда одобрена'); log('Родитель одобрил награду'); render(); },
  async reject(el) { await api(`/api/parent/orders/${el.dataset.id}/reject`, { method: 'POST', as: 'parent' }); toast('Отклонено, тыйыны вернутся'); render(); },
  async speak() { try { speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance('Привет! Сыграем в игру-урок?'), { lang: 'ru-RU' })); } catch { toast('🔊 Озвучка недоступна в браузере'); } },
  async play() {
    const bar = document.getElementById('vprog'); let p = 0;
    await new Promise((res) => { const h = setInterval(() => { p += 0.05; bar.style.width = `${Math.min(p, 1) * 100}%`; if (p >= 1) { clearInterval(h); res(); } }, 60); });
    const r = await api(`/api/lessons/${S.lesson.id}/progress`, { method: 'POST', body: { progress: 1 } });
    if (r.reward) toast(`Видео засчитано: +${r.reward.xp} XP`);
    render();
  },
  async startTest() {
    const t = await api(`/api/tests/${S.lesson.testId}`);
    S.test = { id: t.id, questions: t.questions, i: 0, choice: null, checked: null, answers: [] };
    go('test');
  },
  async check() {
    const t = S.test;
    t.checked = await api(`/api/tests/${t.id}/check`, { method: 'POST', body: { index: t.i, choice: t.choice } });
    t.answers[t.i] = t.choice; render();
  },
  async next() {
    const t = S.test;
    if (t.i + 1 < t.questions.length) { t.i += 1; t.choice = null; t.checked = null; return render(); }
    S.result = await api(`/api/tests/${t.id}/submit`, { method: 'POST', body: { answers: t.answers } });
    S.test = null; go('result');
  },
  async order(el) {
    const o = await api(`/api/rewards/${el.dataset.id}/order`, { method: 'POST' });
    toast(o.status === 'pending_parent' ? 'Запрос отправлен родителю в Түндүк' : 'Готово!');
    log(`Заказ: ${o.title}`); go('voucher', { id: o.id });
  },
  async theme(el) { const r = await api('/api/me/style', { method: 'PUT', body: { theme: el.dataset.id } }); S.me.theme = r.theme; toast('Тема применена'); render(); },
  async read(el) { await api(`/api/textbooks/${el.dataset.id}/chapters/${Math.floor(Math.random() * 12) + 1}/read`, { method: 'POST' }); toast('Глава прочитана: +10 ⭐'); }
};

async function pinKey(k, kind) {
  if (k === '⌫') S.pin = S.pin.slice(0, -1); else if (S.pin.length < 4) S.pin += k;
  render();
  if (S.pin.length < 4) return;
  const pin = S.pin; S.pin = '';
  try {
    const r = kind === 'pinSet'
      ? await api('/api/auth/pin', { method: 'POST', body: { enrollToken: S.enrollToken, pin } })
      : await api('/api/auth/login', { method: 'POST', body: { deviceId: S.auth?.deviceId, pin, studentId: S.auth?.studentId } });
    S.auth = { accessToken: r.accessToken, refresh: r.refresh, deviceId: r.deviceId || S.auth.deviceId, name: r.student?.name, studentId: r.student?.id };
    mem.set('tk-auth', S.auth);
    S.me = await api('/api/me');
    go(kind === 'pinSet' ? 'mode' : 'home');
  } catch (e) { toast(e.message); render(); }
}

// Ожидание подтверждения родителя на экране QR
async function startQr() {
  S.qr = await api('/api/auth/qr', { method: 'POST', body: {} });
  render();
  const poll = setInterval(async () => {
    if (S.screen !== 'qr') return clearInterval(poll);
    const s = await api(`/api/auth/qr/${S.qr.sessionId}`);
    if (s.status === 'approved') { clearInterval(poll); S.enrollToken = s.enrollToken; S.qr = null; toast(`Привет, ${s.student.name}!`); go('pinSet'); }
    if (s.status === 'expired') { clearInterval(poll); toast('Код истёк, создаём новый'); startQr(); }
  }, 1500);
}

// ---------- демо-панель ----------
document.getElementById('demo').addEventListener('click', async (ev) => {
  const b = ev.target.closest('[data-demo]'); if (!b) return;
  try {
    if (b.dataset.demo === 'close') return demoSheet(false);
    demoSheet(false);
    if (b.dataset.demo === 'as') return loginAs(b.dataset.id);
    if (b.dataset.demo === 'parent') { S.view = S.view === 'parent' ? 'kid' : 'parent'; return render(); }
    if (b.dataset.demo === 'logout') { mem.del('tk-auth'); S.auth = null; S.me = null; S.qr = null; S.parentToken = null; S.view = 'kid'; return go('welcome'); }
    if (!S.me) return toast('Сначала войдите как ребёнок');
    const subject = { kids: 'Математика', teens: 'Алгебра', senior: 'Физика' }[S.me.mode];
    const value = b.dataset.demo === 'grade5' ? 5 : 4;
    await api('/api/dev/kundoluk/grade', { method: 'POST', body: S.me.mode === 'kids' ? { studentId: S.me.id, subject, quality: 'Молодец!' } : { studentId: S.me.id, subject, value } });
    log(`«Күндөлүк»: ${S.me.name}, ${subject} — ${S.me.mode === 'kids' ? 'Молодец!' : value}`);
    setTimeout(async () => { const before = S.me.xp; S.me = await api('/api/me'); toast(`Новая оценка из «Күндөлүк»: +${S.me.xp - before} XP`); render(); }, 300);
  } catch (e) { toast(e.message); }
});

// ---------- нативное поведение ----------
const mobile = matchMedia('(max-width: 760px), (hover: none) and (pointer: coarse)').matches;
const standalone = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
const $demo = document.getElementById('demo');

// Высота приложения = реальная высота экрана. На iPhone в режиме приложения (с главного экрана)
// innerHeight и 100% короче экрана на высоту статус-бара — снизу оставалась полоса.
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// В iOS-приложении с прозрачным статус-баром WebKit сдвигает «окно» для position:fixed на высоту статус-бара,
// и всё, что прижато к низу, заканчивается на ~59pt выше края (баги WebKit 236445, 237961).
// Поэтому там каркас не fixed: документ растягивается на полный экран, а высота берётся как максимум
// из innerHeight, 100vh и размера экрана.
const iosApp = standalone && isIOS;
if (iosApp) document.documentElement.classList.add('ios-app');
const probe = document.createElement('div');
probe.style.cssText = 'position:absolute;top:0;left:0;width:1px;height:100vh;visibility:hidden;pointer-events:none';
function fitHeight() {
  let h = window.innerHeight;
  if (iosApp) {
    document.body.appendChild(probe);
    const vh = probe.getBoundingClientRect().height; probe.remove();
    const portrait = window.innerHeight >= window.innerWidth;
    const sh = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
    h = Math.max(h, vh, sh);
  }
  document.documentElement.style.setProperty('--app-h', `${Math.round(h)}px`);
}
fitHeight();
addEventListener('resize', fitHeight);
// Переход между функционалами — с любого экрана: плавающая кнопка открывает выбор сегмента
const $switch = document.createElement('button');
$switch.id = 'segswitch'; $switch.type = 'button'; $switch.setAttribute('aria-label', 'Перейти в другой функционал');
$switch.innerHTML = '<span>⇄</span>';
document.body.appendChild($switch);
$switch.addEventListener('click', (e) => { e.stopPropagation(); demoSheet(!$demo.classList.contains('open')); });
addEventListener('orientationchange', () => setTimeout(fitHeight, 300));
window.visualViewport?.addEventListener('resize', fitHeight);
function demoSheet(open) { if (mobile) $demo.classList.toggle('open', open); }

// системная кнопка/жест «назад» возвращает на предыдущий экран, а не закрывает приложение
addEventListener('popstate', (e) => {
  if ($demo.classList.contains('open')) { demoSheet(false); history.pushState(history.state, ''); return; }
  const st = e.state; if (!st?.screen) return;
  if (S.view === 'parent') { S.view = 'kid'; }
  go(st.screen, st.params || {}, { back: true, fromHistory: true });
});

// без контекстного меню, выделения, лупы и масштабирования жестами
addEventListener('contextmenu', (e) => { if (!e.target.closest('input,textarea')) e.preventDefault(); });
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });

// демо-панель на телефоне: долгое нажатие на экран
let pressT = null, px = 0, py = 0, longFired = false;
// после долгого нажатия «отпускание» не должно нажимать кнопку под пальцем
$app.addEventListener('click', (e) => { if (longFired) { longFired = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
$app.addEventListener('pointerdown', (e) => {
  px = e.clientX; py = e.clientY; clearTimeout(pressT); longFired = false;
  pressT = setTimeout(() => { if (mobile) { navigator.vibrate?.(15); demoSheet(true); longFired = true; } }, 800);
});
['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => $app.addEventListener(t, () => clearTimeout(pressT)));
$app.addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - px, e.clientY - py) > 10) clearTimeout(pressT); });
document.addEventListener('pointerdown', (e) => { if ($demo.classList.contains('open') && !e.target.closest('#demo,#segswitch')) demoSheet(false); }, true);

// установка на главный экран
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
const $install = document.getElementById('install');
const dismissed = () => { try { return localStorage.getItem('tk-install-off') === '1'; } catch { return false; } };
function showInstall(text, action) {
  if (standalone || !mobile || dismissed()) return;
  $install.innerHTML = `<img src="/icons/icon-192.png" alt=""><div class="t"><b>Түндүк Kids</b>${text}</div>${action ? '<button data-i="go">Установить</button>' : ''}<button class="x" data-i="x">✕</button>`;
  $install.hidden = false;
  $install.onclick = async (e) => {
    const b = e.target.closest('[data-i]'); if (!b) return;
    if (b.dataset.i === 'go' && action) await action();
    $install.hidden = true;
    try { localStorage.setItem('tk-install-off', '1'); } catch { /* */ }
  };
}
let deferred = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; showInstall('Установите приложение на телефон', async () => { deferred.prompt(); await deferred.userChoice; }); });
if (/iphone|ipad|ipod/i.test(navigator.userAgent)) setTimeout(() => showInstall('Нажмите «Поделиться» ⬆︎, затем «На экран Домой»'), 2500);

// ---------- старт ----------
(async () => {
  const t0 = Date.now();
  if (S.auth?.accessToken) {
    try { S.me = await api('/api/me'); go('home'); } catch { go(S.auth?.deviceId ? 'pinLogin' : 'welcome'); }
  } else go(S.auth?.deviceId ? 'pinLogin' : 'welcome');
  try { history.replaceState({ screen: S.screen, params: S.params }, ''); } catch { /* */ }
  S.anim = '';
  setTimeout(() => document.getElementById('splash').classList.add('hide'), Math.max(0, 700 - (Date.now() - t0)));
})();

// Хранилище MVP в памяти. Интерфейс повторяет то, что в бою будет PostgreSQL + Redis:
// каждая «таблица» — Map, доступ только через функции ниже, чтобы замена на БД не трогала модули.
import * as seed from '../data/seed.js';

const clone = (v) => structuredClone(v);

export function createStore() {
  const db = {
    students: new Map(seed.students.map((s) => [s.id, clone({ ...s, theme: 'sky', frame: 'white', stickers: ['🐆', '🦅', '🐎', '🏔️', '🍎', '🚀', '🎈', '🦋'].slice(0, 8), outfits: ['🧢', '🎩'] })])),
    parents: new Map(seed.parents.map((p) => [p.id, clone(p)])),
    schools: new Map(seed.schools.map((s) => [s.id, clone(s)])),
    grades: clone(seed.grades),
    devices: new Map(), // deviceId -> { studentId, pinHash, failed, lockedUntil }
    qrSessions: new Map(), // sessionId -> { code, status, studentId, expiresAt, deviceId }
    consents: new Map(), // studentId -> { parentId, scopes, givenAt }
    ledger: [], // журнал XP и тыйынов: неизменяемые записи
    ledgerKeys: new Set(), // ключи идемпотентности
    achievements: new Map(), // studentId -> Set(achievementId)
    unlockedThemes: new Map(), // studentId -> Set(themeId)
    questProgress: new Map(), // `${studentId}:${date}` -> { [questId]: n }
    counters: new Map(), // `${studentId}:${event}:${date}` -> n (дневные лимиты)
    watched: new Set(), // `${studentId}:${lessonId}`
    attempts: [],
    orders: new Map(),
    notifications: new Map(), // userId -> [{...}]
    accessLog: [] // кто и когда читал данные ребёнка
  };
  return db;
}

export const ref = seed;

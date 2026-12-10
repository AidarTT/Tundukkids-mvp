// Моковые данные TundukKids. В бою они приходят из «Э-Күндөлүк», «Окуу китеби» и ЕСИ через СЦВ «Түндүк».

const day = (offset) => {
  const d = new Date();
  d.setHours(9, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
};

// Справочник «класс → режим приложения». Хранится как данные, чтобы при переходе на 12-летку
// поменять границы без выпуска новой версии (см. «Запрос данных», строка 8).
export const modeByGrade = [
  { from: 1, to: 4, mode: 'kids', title: 'Малыши', assessment: 'stars' },
  { from: 5, to: 9, mode: 'teens', title: 'Школьники', assessment: 'points' },
  { from: 10, to: 12, mode: 'senior', title: 'Старшеклассники', assessment: 'points' }
];

export const schools = [
  { id: 'sch-69', name: 'Школа-гимназия №69', district: 'Бишкек, Свердловский р-н' },
  { id: 'lyc-61', name: 'Лицей №61', district: 'Бишкек, Октябрьский р-н' }
];

export const parents = [
  { id: 'par-1', pin: '21503199000000', name: 'Эркин Т.', children: ['stu-aigerim', 'stu-nursultan', 'stu-alina'] }
];

export const students = [
  { id: 'stu-aigerim', pin: '10203201700001', name: 'Айгерим', lastName: 'Эркинова', schoolId: 'sch-69', grade: 3, letter: 'А', lang: 'ky', xp: 640, coins: 24, streak: 5 },
  { id: 'stu-nursultan', pin: '10203201300002', name: 'Нурсултан', lastName: 'Эркинов', schoolId: 'sch-69', grade: 7, letter: 'Б', lang: 'ru', xp: 1362, coins: 1240, streak: 12 },
  { id: 'stu-alina', pin: '10203200900003', name: 'Алина', lastName: 'Эркинова', schoolId: 'lyc-61', grade: 10, letter: 'А', lang: 'ru', xp: 2335, coins: 2480, streak: 41 }
];

// Одноклассники — только для рейтинга класса (имя и XP, без других данных).
export const classmates = {
  'sch-69:7Б': [
    { name: 'Айбек', avatar: '🦊', xp: 1920 }, { name: 'Мээрим', avatar: '🐼', xp: 1760 },
    { name: 'Дана', avatar: '🦄', xp: 1410 }, { name: 'Тимур', avatar: '🐯', xp: 1280 }, { name: 'Асель', avatar: '🐨', xp: 990 }
  ],
  'sch-69:3А': [
    { name: 'Бекзат', avatar: '🐻', xp: 700 }, { name: 'Нурай', avatar: '🐰', xp: 610 }, { name: 'Эрлан', avatar: '🐸', xp: 480 }
  ],
  'lyc-61:10А': [
    { name: 'Санжар', avatar: '🦁', xp: 2600 }, { name: 'Айпери', avatar: '🦋', xp: 2210 }, { name: 'Руслан', avatar: '🐺', xp: 1900 }
  ]
};

export const subjects = {
  kids: ['Математика', 'Родной язык', 'Рисование', 'Познание мира'],
  teens: ['Алгебра', 'История', 'Биология', 'Кыргыз тили', 'Английский язык'],
  senior: ['Алгебра', 'Физика', 'Кыргыз тили', 'Химия', 'История']
};

export const teachers = {
  'Алгебра': 'Асель Маратовна', 'История': 'Бакыт Асанович', 'Биология': 'Гульнара Токоновна',
  'Кыргыз тили': 'Жылдыз Сапаровна', 'Английский язык': 'Айжан Бекова', 'Физика': 'Нурлан Кадырович',
  'Химия': 'Элмира Жумабаевна', 'Математика': 'Чолпон Исаковна', 'Родной язык': 'Чолпон Исаковна',
  'Рисование': 'Чолпон Исаковна', 'Познание мира': 'Чолпон Исаковна'
};

// Оценки, уже лежащие в «Күндөлүк». В 1–3 классах — качественная оценка вместо цифры.
export const grades = [
  { id: 'g-1', studentId: 'stu-aigerim', date: day(-2), subject: 'Математика', value: null, quality: 'Молодец!', icon: '☀️' },
  { id: 'g-2', studentId: 'stu-aigerim', date: day(-1), subject: 'Родной язык', value: null, quality: 'Хорошо!', icon: '🌤️' },
  { id: 'g-3', studentId: 'stu-aigerim', date: day(-1), subject: 'Рисование', value: null, quality: 'Красиво!', icon: '🌈' },
  { id: 'g-4', studentId: 'stu-nursultan', date: day(-3), subject: 'История', value: 4, kind: 'текущая' },
  { id: 'g-5', studentId: 'stu-nursultan', date: day(-1), subject: 'Биология', value: 5, kind: 'текущая' },
  { id: 'g-6', studentId: 'stu-nursultan', date: day(0), subject: 'Алгебра', value: 5, kind: 'СОР' },
  { id: 'g-7', studentId: 'stu-alina', date: day(-2), subject: 'Химия', value: 5, kind: 'текущая' },
  { id: 'g-8', studentId: 'stu-alina', date: day(0), subject: 'Алгебра', value: 5, kind: 'текущая' },
  { id: 'g-9', studentId: 'stu-alina', date: day(0), subject: 'Кыргыз тили', value: 4, kind: 'текущая' }
];

export const schedule = {
  kids: [['08:00', 'Математика', 'каб. 102'], ['08:50', 'Родной язык', 'каб. 102'], ['09:45', 'Рисование', 'каб. 102']],
  teens: [['08:00', 'Алгебра', 'каб. 214'], ['08:50', 'История', 'каб. 305'], ['09:45', 'Биология', 'каб. 118'], ['10:40', 'Английский язык', 'каб. 210']],
  senior: [['08:00', 'Алгебра', 'каб. 214'], ['08:50', 'Физика', 'каб. 301'], ['09:45', 'Кыргыз тили', 'каб. 118']]
};

// Темы уроков (КТП) от учителя — в бою из журнала «Күндөлүк».
export const lessons = [
  {
    id: 'les-linear', mode: 'teens', subject: 'Алгебра', title: 'Линейные уравнения', minutes: 8, assignedAt: day(0),
    textbook: 'Алгебра 7, §12', emoji: '➗', color: ['#3A5BFF', '#4FC3FF'],
    chapters: [['0:00', 'Что такое уравнение'], ['2:10', 'Переносим слагаемые'], ['4:30', 'Делим на коэффициент'], ['6:20', 'Проверка ответа']],
    testId: 'test-linear'
  },
  {
    id: 'les-silk', mode: 'teens', subject: 'История', title: 'Великий шёлковый путь', minutes: 10, assignedAt: day(0),
    textbook: 'История Кыргызстана 7, §8', emoji: '🐫', color: ['#FF8A3D', '#FF4FA3'],
    chapters: [['0:00', 'Откуда и куда шли караваны'], ['3:40', 'Города на территории Кыргызстана'], ['7:10', 'Что везли по пути']],
    testId: 'test-silk'
  },
  {
    id: 'les-apples', mode: 'kids', subject: 'Математика', title: 'Сложение до 10', minutes: 4, assignedAt: day(0),
    textbook: 'Математика 3', emoji: '🍎', color: ['#53E0B4', '#20C997'], chapters: [['0:00', 'Считаем яблоки']], testId: 'test-apples'
  },
  {
    id: 'les-tenses', mode: 'senior', subject: 'Практическая грамматика', title: 'Согласование времён', minutes: 12, assignedAt: day(0),
    textbook: 'Подготовка к ОРТ', emoji: '✍️', color: ['#1A8C9C', '#2E5BFF'], chapters: [['0:00', 'Правило'], ['6:00', 'Разбор задач ОРТ']], testId: 'test-tenses'
  }
];

// Ответы хранятся только на сервере: клиент получает вопросы без поля correct.
export const tests = {
  'test-linear': [
    { q: '3x + 5 = 20. Найди x', options: ['x = 3', 'x = 5', 'x = 15', 'x = 25/3'], correct: 1, explain: 'Переносим 5: 3x = 15, делим на 3: x = 5.' },
    { q: '2x − 4 = 10. Найди x', options: ['x = 3', 'x = 7', 'x = 12', 'x = 14'], correct: 1, explain: '2x = 14, x = 7.' },
    { q: 'x / 4 = 3. Найди x', options: ['x = 12', 'x = 7', 'x = 0,75', 'x = 1'], correct: 0, explain: 'Умножаем обе части на 4.' },
    { q: '5 − x = 1. Найди x', options: ['x = 6', 'x = −4', 'x = 4', 'x = 5'], correct: 2, explain: '−x = −4, x = 4.' },
    { q: '7x = 0. Найди x', options: ['x = 7', 'x = 0', 'нет решений', 'x = 1/7'], correct: 1, explain: 'Произведение равно нулю, значит x = 0.' }
  ],
  'test-silk': [
    { q: 'Какой город на Шёлковом пути находился на территории Кыргызстана?', options: ['Суяб', 'Самарканд', 'Кашгар', 'Мерв'], correct: 0, explain: 'Суяб — городище Ак-Бешим в Чуйской долине.' },
    { q: 'Что было главным товаром с Востока?', options: ['Шёлк', 'Пшеница', 'Нефть', 'Хлопок'], correct: 0, explain: 'Путь назван по главному товару.' },
    { q: 'Через какое озеро проходила одна из ветвей пути?', options: ['Иссык-Куль', 'Байкал', 'Балхаш', 'Арал'], correct: 0, explain: 'Караваны шли вдоль берегов Иссык-Куля.' }
  ],
  'test-apples': [
    { q: 'Сколько всего яблок? 🍎🍎 + 🍎', options: ['2', '3', '4'], correct: 1, explain: 'Два и ещё одно — три.' },
    { q: 'Сколько всего мячей? ⚽⚽ + ⚽⚽', options: ['3', '4', '5'], correct: 1, explain: 'Два и два — четыре.' }
  ],
  'test-tenses': [
    { q: 'Выберите верный вариант: «Он сказал, что ___ домой»', options: ['пойдёт', 'пошёл бы', 'идёт вчера', 'шёл завтра'], correct: 0, explain: 'Будущее время в придаточном.' },
    { q: 'Найдите ошибку: «Когда я пришёл, он уже ушёл бы»', options: ['пришёл', 'уже', 'ушёл бы', 'ошибки нет'], correct: 2, explain: 'Сослагательное наклонение здесь лишнее.' }
  ]
};

export const ranks = [
  { name: 'Кулун', from: 1, to: 5, emoji: '🐴', perks: { kids: 'Илби-малыш, первые наклейки', teens: 'аватар, первые наклейки, награды ур. 1', senior: 'базовый профиль' } },
  { name: 'Тай', from: 6, to: 10, emoji: '🐎', perks: { kids: 'кепка и шляпа для Илби', teens: 'цвета профиля и рамки, кино и каток', senior: 'темы оформления, проезд' } },
  { name: 'Кунан', from: 11, to: 20, emoji: '🏇', perks: { kids: 'корона, семейный цирк', teens: 'наряды Илби, квесты класса', senior: 'курсы, квесты класса' } },
  { name: 'Дөнөн', from: 21, to: 30, emoji: '🏆', perks: { kids: 'семейный зоопарк', teens: 'театр и цирк в витрине', senior: 'театр, курсы программирования' } },
  { name: 'Тулпар', from: 31, to: 999, emoji: '👑', perks: { kids: 'Илби-Тулпар и грамота', teens: '«Тулпар школы», городские события', senior: 'стажировка, золотая тема' } }
];

// Правила начисления — данные, а не код (концепция, таблица XP и тыйынов).
export const rules = {
  'grade.5': { xp: 20, coins: 5 },
  'grade.4': { xp: 10, coins: 2 },
  'grade.quality': { xp: 10, coins: 2 },
  'lesson.watched': { xp: 15, coins: 3, dailyLimit: 3 },
  'test.passed': { xp: 20, coins: 5 },
  'test.excellent': { xp: 30, coins: 10 },
  'chapter.read': { xp: 10, coins: 2, dailyLimit: 5 },
  'ort.trial': { xp: 40, coins: 10, dailyLimit: 2 },
  'career.done': { xp: 30, coins: 10 }
};
export const xpPerLevel = 100;

export const achievements = [
  { id: 'algebra-1', title: 'Алгебраист · бронза', emoji: '➗', unlocksTheme: 'aurora', when: { event: 'test.excellent', subject: 'Алгебра' } },
  { id: 'first-test', title: 'Первый тест', emoji: '🎯', when: { event: 'test.passed' } },
  { id: 'bookworm', title: 'Книгочей', emoji: '📚', unlocksTheme: 'cosmos', when: { event: 'chapter.read', count: 5 } }
];

export const themes = [
  { id: 'sky', name: 'Небо', colors: ['#3A5BFF', '#4FC3FF'], open: true },
  { id: 'lake', name: 'Иссык-Куль', colors: ['#00A8C6', '#3A5BFF'], open: true },
  { id: 'aurora', name: 'Северное сияние', colors: ['#1FB5B0', '#8A4DFF'], open: false, need: '«Алгебраист»' },
  { id: 'sunset', name: 'Закат', colors: ['#FFC531', '#FF4FA3'], open: true },
  { id: 'cosmos', name: 'Космос', colors: ['#0E1B3D', '#8A4DFF'], open: false, need: '«Книгочей»' },
  { id: 'jailoo', name: 'Жайлоо', colors: ['#8BD62A', '#1FB5B0'], open: false, need: 'серия 30 дней' },
  { id: 'fire', name: 'Огонь', colors: ['#FF8A3D', '#E5243B'], open: false, need: '«Рывок»' },
  { id: 'tulpar', name: 'Тулпар', colors: ['#FFD84D', '#C9932B'], open: false, need: 'ранг Тулпар' }
];

// Витрина наград. tier: 1 — всем, 2 — с ранга Тай (ур. 6), 3 — с ранга Дөнөн (ур. 21).
export const rewards = [
  { id: 'rw-bus', title: 'Проезд · месяц', emoji: '🚌', price: 600, tier: 1, partner: 'Тулпар', modes: ['teens', 'senior'], stock: 500 },
  { id: 'rw-lunch', title: 'Обед в школе', emoji: '🍲', price: 150, tier: 1, partner: 'Школьная столовая', modes: ['teens', 'senior'], stock: 1000 },
  { id: 'rw-cinema', title: 'Кино', emoji: '🎬', price: 400, tier: 2, partner: 'Синематика', modes: ['teens', 'senior'], stock: 200 },
  { id: 'rw-skate', title: 'Каток', emoji: '⛸️', price: 450, tier: 2, partner: 'Бишкек Арена', modes: ['teens', 'senior'], stock: 150 },
  { id: 'rw-theatre', title: 'Театр', emoji: '🎭', price: 900, tier: 3, partner: 'Театр оперы и балета', modes: ['teens', 'senior'], stock: 60 },
  { id: 'rw-circus', title: 'Цирк', emoji: '🎪', price: 800, tier: 3, partner: 'Госцирк им. Изибаева', modes: ['teens', 'senior'], stock: 80 },
  { id: 'rw-python', title: 'Курс Python', emoji: '💻', price: 1500, tier: 2, partner: 'IT-школа', modes: ['senior'], stock: 30 },
  { id: 'rw-intern', title: 'День стажировки в ГУ «Кызмат»', emoji: '🏢', price: 2000, tier: 3, partner: 'ГУ «Кызмат»', modes: ['senior'], stock: 10 },
  { id: 'rw-family-circus', title: 'Семейный цирк', emoji: '🎪', price: 30, tier: 1, partner: 'Госцирк им. Изибаева', modes: ['kids'], stock: 80, currency: 'stars' },
  { id: 'rw-hat', title: 'Корона для Илби', emoji: '👑', price: 30, tier: 1, partner: 'TundukKids', modes: ['kids'], stock: 9999, currency: 'stars', virtual: true }
];

export const quests = [
  { id: 'q-chapter', title: 'Прочитай главу', emoji: '📖', target: 1, event: 'chapter.read', coins: 10 },
  { id: 'q-lessons', title: 'Пройди 2 урока', emoji: '▶️', target: 2, event: 'lesson.watched', coins: 20 },
  { id: 'q-perfect', title: 'Тест без ошибок', emoji: '🎯', target: 1, event: 'test.excellent', coins: 30 }
];

export const stickers = ['🐆', '🦅', '🐎', '🏔️', '🍎', '🚀', '🎈', '🦋'];

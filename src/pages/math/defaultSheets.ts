import type { MathWorksheet } from './types';

export const DEFAULT_SHEETS: MathWorksheet[] = [
  {
    id: 'math_g4_20min_set1',
    sheetCode: 'MA-260101-01',
    title: 'Klasse 4 · Kettenaufgaben & Zeitspannen',
    grade: 'Klasse 4',
    targetMinutes: 20,
    isCustom: false,
    signalWords: [
      { de: 'alle 20 min', en: 'every 20 min (draw timeline jumps)' },
      { de: 'insgesamt', en: 'in total (combine / multiply)' },
      { de: 'jeweils / je', en: 'each / per unit' },
      { de: 'Dauer / Fahrzeit', en: 'duration (bridge to full hour)' },
    ],
    partA: [
      {
        id: 'a1',
        tag: 'Kettenaufgabe · Split Multiply',
        promptDe: 'a) 18 · 1020 = _____',
        promptEn: 'Split 1020 into 1000 + 20.',
        hintObj: {
          de: 'Zerlege 1020 in 1000 + 20: 18 · 1000 = 18 000 und 18 · 20 = 360.',
          en: 'Split 1020 into 1000 + 20: 18 · 1000 = 18,000 and 18 · 20 = 360.',
          zh: '把 1020 拆成 1000 + 20，分别乘以 18 再相加（18000 + 360）。',
        },
        stepOptions: [
          { text: '18 · 1000 = 18 000 & 18 · 20 = 360', correct: true },
          { text: '18 · 100 = 1800', correct: false },
        ],
        answer: '18360',
        altAnswers: ['18 360', '18,360'],
      },
      {
        id: 'a2',
        tag: 'Kettenaufgabe · Near 1000',
        promptDe: 'b) 45 954 : 999 = _____',
        promptEn: '46 · 1000 - 46 = 45 954.',
        hintObj: {
          de: '999 ist 1000 - 1. Prüfe: 46 · 1000 - 46 = 45 954.',
          en: '999 is 1000 - 1. Check: 46 · 1000 - 46 = 45,954.',
          zh: '999 接近 1000，试商 46：46 × 1000 - 46 = 45954。',
        },
        stepOptions: [
          { text: '46 · 1000 - 46 = 45 954', correct: true },
          { text: '45 · 1000 = 45 000', correct: false },
        ],
        answer: '46',
      },
      {
        id: 'a3',
        tag: 'Kettenaufgabe · Near 1000',
        promptDe: 'c) 11 · 990 = _____',
        promptEn: '11 · 1000 - 11 · 10.',
        hintObj: {
          de: 'Rechne 11 · 1000 = 11 000 und ziehe 11 · 10 = 110 ab.',
          en: 'Compute 11 · 1000 = 11,000 and subtract 11 · 10 = 110.',
          zh: '凑整法：11 × 1000 - 11 × 10 = 11000 - 110。',
        },
        stepOptions: [
          { text: '11 000 - 110 = 10 890', correct: true },
          { text: '11 000 - 10 = 10 990', correct: false },
        ],
        answer: '10890',
        altAnswers: ['10 890', '10,890'],
      },
      {
        id: 'a4',
        tag: 'Kettenaufgabe · Split Multiply',
        promptDe: 'd) 68 · 10 020 = _____',
        promptEn: 'Split 10 020 into 10 000 + 20.',
        hintObj: {
          de: '68 · 10 000 = 680 000 plus 68 · 20 = 1360.',
          en: '68 · 10,000 = 680,000 plus 68 · 20 = 1,360.',
          zh: '拆成 68 × 10000 + 68 × 20 = 680000 + 1360。',
        },
        stepOptions: [
          { text: '680 000 + 1360', correct: true },
          { text: '68 000 + 136', correct: false },
        ],
        answer: '681360',
        altAnswers: ['681 360', '681,360'],
      },
      {
        id: 'a5',
        tag: 'Schriftlich · Addition',
        promptDe: 'e) 348 765 + 275 489 = _____',
        promptEn: 'Column addition: align place values carefully.',
        hintObj: {
          de: 'Schreibe stellenwertrichtig untereinander und achte auf Überträge.',
          en: 'Align digits by place value and track carries carefully.',
          zh: '列竖式注意数位对齐，连续进位不要漏加 1。',
        },
        stepOptions: [
          { text: 'Stellenwertgerecht + Überträge', correct: true },
          { text: 'Ohne Übertrag addiert', correct: false },
        ],
        answer: '624254',
        altAnswers: ['624 254', '624,254'],
      },
      {
        id: 'a6',
        tag: 'Schriftlich · Subtraktion',
        promptDe: 'f) 700 040 - 285 574 = _____',
        promptEn: 'Subtract carefully across zeros.',
        hintObj: {
          de: 'Achte beim Entbündeln über mehrere Nullen hinweg.',
          en: 'Watch out when borrowing across multiple zeros.',
          zh: '连续退位减法：中间的 0 退位后变成 9。',
        },
        stepOptions: [
          { text: 'Über Nullen entbündelt', correct: true },
          { text: '700 040 - 200 000', correct: false },
        ],
        answer: '414466',
        altAnswers: ['414 466', '414,466'],
      },
      {
        id: 'a7',
        tag: 'Schriftlich · Subtraktion',
        promptDe: 'g) 925 501 - 347 315 = _____',
        promptEn: 'Column subtraction up to 1 000 000.',
        hintObj: {
          de: 'Einer unter Einer, Zehner unter Zehner schreiben.',
          en: 'Write ones under ones, tens under tens.',
          zh: '标准竖式减法，从个位开始逐位相减。',
        },
        stepOptions: [
          { text: 'Schriftlich von rechts nach links', correct: true },
          { text: 'Ziffern vertauscht', correct: false },
        ],
        answer: '578186',
        altAnswers: ['578 186', '578,186'],
      },
      {
        id: 'a8',
        tag: 'Rechenvorteil · Tauschgesetz',
        promptDe: 'h) 5 · 1000 · 12 = _____',
        promptEn: 'Group 5 · 12 = 60 first, then multiply by 1000.',
        hintObj: {
          de: 'Vertausche geschickt: 5 · 12 = 60, danach 60 · 1000 = 60 000.',
          en: 'Reorder smartly: 5 · 12 = 60, then 60 · 1,000 = 60,000.',
          zh: '乘法交换律：先算 5 × 12 = 60，再乘 1000 得 60000。',
        },
        stepOptions: [
          { text: '(5 · 12) · 1000 = 60 000', correct: true },
          { text: '5 · 1000 + 12', correct: false },
        ],
        answer: '60000',
        altAnswers: ['60 000', '60,000'],
      },
      {
        id: 'a9',
        tag: 'Klecksaufgabe · Division',
        promptDe: 'i) 25□ · 3 = 765 → □ = ___',
        promptEn: 'Divide 765 : 3 to find the missing digit.',
        hintObj: {
          de: 'Umkehraufgabe: 765 : 3 = 255. Also fehlt die Ziffer 5.',
          en: 'Inverse operation: 765 : 3 = 255. So the missing digit is 5.',
          zh: '用逆运算 765 ÷ 3 = 255，所以方框里填 5。',
        },
        stepOptions: [
          { text: '765 : 3 = 255 → □ = 5', correct: true },
          { text: '765 - 3 = 762', correct: false },
        ],
        answer: '5',
      },
      {
        id: 'a10',
        tag: 'Klecksaufgabe · Division',
        promptDe: 'j) 14□ · 4 = 588 → □ = ___',
        promptEn: 'Divide 588 : 4 to find the missing digit.',
        hintObj: {
          de: 'Umkehraufgabe: 588 : 4 = 147. Also fehlt die Ziffer 7.',
          en: 'Inverse operation: 588 : 4 = 147. So the missing digit is 7.',
          zh: '用逆运算 588 ÷ 4 = 147，所以方框里填 7。',
        },
        stepOptions: [
          { text: '588 : 4 = 147 → □ = 7', correct: true },
          { text: '588 : 4 = 142', correct: false },
        ],
        answer: '7',
      },
      {
        id: 'a11',
        tag: 'Zeit · Umwandeln',
        promptDe: 'k) 3 h 45 min = _____ min',
        promptEn: '1 hour = 60 min (not 100!).',
        hintObj: {
          de: '3 · 60 min = 180 min, plus 45 min = 225 min.',
          en: '3 · 60 min = 180 min, plus 45 min = 225 min.',
          zh: '1小时=60分钟：3 × 60 + 45 = 180 + 45 = 225 分钟。',
        },
        stepOptions: [
          { text: '3 · 60 + 45 = 225', correct: true },
          { text: '3 · 100 + 45 = 345', correct: false },
        ],
        answer: '225',
        altAnswers: ['225 min', '225min'],
      },
      {
        id: 'a12',
        tag: 'Zeitspanne · Auffüllen',
        promptDe: 'l) 08:35 bis 10:05 = _____ min',
        promptEn: 'Bridge to 09:00 (+25 min), then to 10:05 (+65 min).',
        hintObj: {
          de: '08:35 → 09:00 (+25 min) → 10:05 (+65 min) = 90 min.',
          en: '08:35 → 09:00 (+25 min) → 10:05 (+65 min) = 90 min.',
          zh: '分段凑整小时：8:35 到 9:00 是 25 分，9:00 到 10:05 是 65 分，共 90 分钟（或 1h 30min）。',
        },
        stepOptions: [
          { text: '+25 min (bis 09:00) + 65 min', correct: true },
          { text: '1005 - 835 = 170', correct: false },
        ],
        answer: '90',
        altAnswers: ['90 min', '90min', '1:30', '1h 30min', '1 h 30 min'],
      },
    ],
    partB: [
      {
        id: 'b1',
        tag: 'Fahrplan · Zeitstrahl',
        promptDe: '1) Ein Bus fährt ab 9:00 Uhr alle 20 min. Wann fährt der 4. Bus ab?',
        promptEn: 'A bus leaves from 9:00 every 20 min. When does the 4th bus depart?',
        hintObj: {
          de: '1. Bus 9:00 → 2. Bus 9:20 → 3. Bus 9:40 → 4. Bus 10:00 (3 Sprünge à 20 min).',
          en: '1st bus 9:00 → 2nd 9:20 → 3rd 9:40 → 4th 10:00 (3 intervals of 20 min).',
          zh: '第1班 9:00，到第4班中间有 3 个间隔：3 × 20 = 60 分钟，即 10:00。',
        },
        stepOptions: [
          { text: '3 · 20 min = 60 min → 9:00 + 1 h', correct: true },
          { text: '4 · 20 min = 80 min → 10:20', correct: false },
        ],
        answer: '10:00',
        altAnswers: ['10', '10:00 Uhr', '10 Uhr'],
      },
      {
        id: 'b2',
        tag: 'Zwei Schritte · Kino',
        promptDe: '2) Ein Film beginnt um 18:25 Uhr, dauert 115 min, danach 20 min Werbung. Wann ist alles zu Ende?',
        promptEn: 'A movie starts at 18:25, lasts 115 min, plus 20 min ads. When does it end?',
        hintObj: {
          de: '115 + 20 = 135 min = 2 h 15 min. 18:25 + 2 h 15 min = 20:40 Uhr.',
          en: '115 + 20 = 135 min = 2 h 15 min. 18:25 + 2 h 15 min = 20:40.',
          zh: '总时长 115 + 20 = 135 分钟 = 2 小时 15 分；18:25 + 2h 15min = 20:40。',
        },
        stepOptions: [
          { text: '1) 115 + 20 = 135 min (2 h 15 min) 2) 18:25 + 2:15', correct: true },
          { text: '18:25 + 1:15 + 0:20 = 20:00', correct: false },
        ],
        answer: '20:40',
        altAnswers: ['20:40 Uhr'],
      },
      {
        id: 'b3',
        tag: 'Zwei Schritte · Produktion',
        promptDe: '3) Eine Fabrik stellt 9 Tage lang jeweils 8 000 Schrauben her. Davon werden 46 350 verkauft. Wie viele bleiben übrig?',
        promptEn: 'A factory makes 8,000 screws per day for 9 days. 46,350 are sold. How many remain?',
        hintObj: {
          de: 'Schritt 1: 9 · 8 000 = 72 000. Schritt 2: 72 000 - 46 350 = 25 650.',
          en: 'Step 1: 9 · 8,000 = 72,000. Step 2: 72,000 - 46,350 = 25,650.',
          zh: '第一步先算总产量：9 × 8000 = 72000；第二步减去卖出：72000 - 46350 = 25650。',
        },
        stepOptions: [
          { text: '1) 9 · 8 000 = 72 000 2) 72 000 - 46 350', correct: true },
          { text: '8 000 + 9 = 8 009', correct: false },
        ],
        answer: '25650',
        altAnswers: ['25 650', '25,650'],
      },
    ],
  },
];

export function cloneDefaultSheets(hiddenCodes: string[] = []): MathWorksheet[] {
  const hiddenSet = new Set(hiddenCodes);
  const visible = DEFAULT_SHEETS.filter((s) => !hiddenSet.has(s.sheetCode));
  return JSON.parse(JSON.stringify(visible)) as MathWorksheet[];
}

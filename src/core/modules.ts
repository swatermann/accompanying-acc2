import type { GrowthModule } from './types';

const modules: GrowthModule[] = [
  {
    id: 'math-adventure',
    icon: '🧮',
    badge: 'NEW',
    isNew: true,
    title: { zh: '数学探险岛 · 笔算与计时', de: 'Mathe · A4 & Fokus-Timer' },
    desc: { zh: '20分钟A4方格纸 · 巧算自查', de: 'Rechenkästchen-PDF & Selbstcheck' },
    url: '/math_adventure.html',
    status: 'ready',
    accentClass: 'from-sky-500/25 to-indigo-500/15 border-sky-400/50 text-sky-100',
  },
  {
    id: 'hanzi-adventure',
    icon: '🏮',
    badge: 'LIVE',
    title: { zh: '中文探险岛 · 笔顺书写', de: 'Chinesisch · Strichfolge' },
    desc: { zh: '记忆曲线生字库 · 逐笔笔顺PDF', de: 'Lernkurve · Strichfolge-PDF' },
    url: '/chinese_adventure_diktat.html',
    status: 'ready',
    accentClass: 'from-teal-500/25 to-emerald-500/15 border-teal-400/50 text-teal-100',
  },
  {
    id: 'diktat',
    icon: '✍️',
    badge: 'AI + PDF',
    title: { zh: '德语拼写听写', de: 'Deutsch Diktat' },
    desc: { zh: '拍照导入练习册 · 手写体四线格 · 逐句听写自查', de: 'Rechtschreibung & Schönschrift' },
    url: '/diktat.html',
    status: 'ready',
    accentClass: 'from-blue-500/20 to-indigo-500/20 border-blue-400/40 text-blue-200',
  },
  {
    id: 'countdown',
    icon: '⏳',
    badge: 'Live Widget',
    title: { zh: '愿望与重要日倒计时', de: 'Meine Countdowns' },
    desc: { zh: '期待的节日、旅行与生日 · 支持循环与主页置顶', de: 'Feste, Ferien & Ziele zählen' },
    url: '/countdown.html',
    status: 'ready',
    accentClass: 'from-amber-500/20 to-orange-500/20 border-amber-400/40 text-amber-200',
  },
  {
    id: 'pomodoro',
    icon: '🍅',
    badge: 'NEW',
    isNew: true,
    title: { zh: '番茄专注时钟', de: 'Pomodoro Fokus-Timer' },
    desc: { zh: '专注学习与休息倒计时 · 今日番茄统计', de: 'Fokus- & Pausen-Timer mit Tagesbilanz' },
    url: '/pomodoro.html',
    status: 'ready',
    accentClass: 'from-rose-500/20 to-amber-500/20 border-rose-400/40 text-rose-100',
  },
  {
    id: 'english',
    icon: '📖',
    badge: '即将上线',
    title: { zh: '英文分级阅读', de: 'Englisch Lesen' },
    desc: { zh: '原版绘本跟读 · 趣味词汇配对 · 听力理解', de: 'English Reading & Vocab' },
    url: '/english.html',
    status: 'coming_soon',
    accentClass: 'from-emerald-500/15 to-teal-500/15 border-emerald-400/30 text-emerald-200',
  },
];

export function registerModule(modConfig: GrowthModule): void {
  if (!modConfig || !modConfig.id) return;
  const idx = modules.findIndex((m) => m.id === modConfig.id);
  if (idx >= 0) modules[idx] = modConfig;
  else modules.push(modConfig);
}

export function getAllModules(): GrowthModule[] {
  return modules;
}

export const GrowthModules = { registerModule, getAllModules };

if (typeof window !== 'undefined') {
  (window as unknown as { GrowthModules: typeof GrowthModules }).GrowthModules = GrowthModules;
}

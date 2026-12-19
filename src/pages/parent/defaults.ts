import type {
  ChallengeState,
  PenaltyItem,
  RewardItem,
  TaskItem,
} from '@core/index';

export type GateType = 'pin' | 'math' | 'chinese';

export interface GateRiddle {
  q: string;
  a: string;
}

export interface MathTaskDetail {
  num: number | string;
  promptDe: string;
  passed: boolean;
}

export interface MathSessionLog {
  id: string;
  title: string;
  ts?: number;
  passedCount?: number;
  taskCount?: number;
  accuracy?: number;
  elapsedSec?: number;
  compScore?: number;
  stars?: number;
  parentStars?: number;
  status?: string;
  taskDetails?: MathTaskDetail[];
  [key: string]: unknown;
}

export interface MathModuleCache {
  customSheets: unknown[];
  sessionLogs: MathSessionLog[];
  bestCompScore: number;
  leaderboardOptIn: boolean;
  [key: string]: unknown;
}

export interface DiktatSessionLog {
  id: string;
  title: string;
  ts?: number;
  sentenceCount?: number;
  durationSec?: number;
  compScore?: number;
  parentStars?: number;
  status?: string;
  [key: string]: unknown;
}

export interface DiktatModuleCache {
  vocabList: unknown[];
  customPassages: unknown[];
  sessionLogs: DiktatSessionLog[];
  bestTimeSeconds: number;
  bestCompScore?: number;
  leaderboardOptIn: boolean;
  [key: string]: unknown;
}

export interface HanziReviewLog {
  id: string;
  title: string;
  ts?: number;
  passedCount?: number;
  charCount?: number;
  compScore?: number;
  stars?: number;
  parentStars?: number;
  status?: string;
  [key: string]: unknown;
}

export interface HanziModuleCache {
  customLessons: unknown[];
  reviewLogs: HanziReviewLog[];
  bestCompScore: number;
  leaderboardOptIn: boolean;
  [key: string]: unknown;
}

export const COLLAPSIBLE_SECTIONS: readonly string[] = [
  'sec-pending',
  'sec-challenge',
  'sec-subjects',
  'sec-adjust',
  'sec-profile',
  'sec-tasks',
  'sec-rewards-penalties',
  'sec-backup',
];

export const DEFAULT_TASKS: TaskItem[] = [
  {
    id: 't1',
    icon: '📚',
    zh: '完成德语阅读或家庭作业 20 分钟',
    de: '20 Min. Lesen / Hausaufgaben',
    pts: 10,
    freqType: 'daily',
    dailyLimit: 1,
    cooldownHours: 0,
  },
  {
    id: 't2',
    icon: '✍️',
    zh: '完成一篇德语 Rechtschreibung 听写',
    de: 'Deutsch Diktat üben',
    pts: 15,
    freqType: 'daily',
    dailyLimit: 1,
    cooldownHours: 0,
  },
  {
    id: 't3',
    icon: '🪥',
    zh: '早晚认真刷牙洗漱并整理书包',
    de: 'Zähne putzen & Ranzen packen',
    pts: 6,
    freqType: 'daily',
    dailyLimit: 2,
    cooldownHours: 6,
  },
  {
    id: 't4',
    icon: '🏃',
    zh: '户外运动或跳绳 30 分钟',
    de: '30 Min. Sport draußen',
    pts: 8,
    freqType: 'daily',
    dailyLimit: 1,
    cooldownHours: 0,
  },
];

export const DEFAULT_REWARDS: RewardItem[] = [
  { id: 'rw1', icon: '🍦', zh: '周末甜筒冰淇淋一份', de: 'Eine Kugel Eis', cost: 80 },
  { id: 'rw2', icon: '🎲', zh: '爸爸妈妈陪玩桌游/乐高 40 分钟', de: '40 Min. Brettspiel', cost: 120 },
  { id: 'rw3', icon: '🎡', zh: '周末游乐场或动物园出游', de: 'Ausflug in den Zoo', cost: 300 },
];

export const DEFAULT_PENALTIES: PenaltyItem[] = [
  { id: 'p1', icon: '😤', zh: '无理取闹 / 乱发脾气摔东西', de: 'Wutanfall oder unhöflich sein', cost: 10 },
  { id: 'p2', icon: '📱', zh: '超时看电视 / 玩平板不听提醒', de: 'Bildschirmzeit überzogen', cost: 15 },
  { id: 'p3', icon: '⏰', zh: '严重磨蹭拖拉导致晚睡', de: 'Trödeln & zu spät ins Bett', cost: 10 },
];

export const DEFAULT_CHALLENGE: ChallengeState = {
  active: false,
  titleZh: '21天书包与文具自主整理特训营',
  titleDe: '21-Tage Ranzen- & Ordnung-Challenge',
  totalDays: 21,
  dailyPts: 5,
  dailyXp: 10,
  completedDates: [],
  checklist: [
    { id: 'chk1', icon: '✏️', zh: '铅笔盒清空桌面，铅笔削好、橡皮尺子归位', de: 'Federmäppchen komplett einräumen' },
    { id: 'chk2', icon: '📂', zh: '今日作业与老师通知单放入专用文件夹', de: 'Hausaufgaben & Elternbriefe in die Mappe' },
    { id: 'chk3', icon: '📚', zh: '对照明日课表装好课本，书包拉链拉好放玄关', de: 'Stundenplan prüfen & Ranzen bereitstellen' },
    { id: 'chk4', icon: '🍶', zh: '水壶与餐盒拿出清洗放到厨房台面', de: 'Trinkflasche & Brotdose in die Küche' },
  ],
  milestones: [
    {
      day: 7,
      titleZh: '第1周：睡前打包小能手',
      titleDe: 'Woche 1: Abend-Packprofi',
      rewardZh: '周末自选电影夜 + 20金币',
      rewardDe: 'Filmabend + 20 Münzen',
      bonusPts: 20,
      claimed: false,
    },
    {
      day: 14,
      titleZh: '第2周：文具归位零遗漏',
      titleDe: 'Woche 2: Null-Vergessen-Meister',
      rewardZh: '心愿小盲盒 + 40金币',
      rewardDe: 'Überraschungsbox + 40 Münzen',
      bonusPts: 40,
      claimed: false,
    },
    {
      day: 21,
      titleZh: '第3周：自主闭环大满贯',
      titleDe: 'Woche 3: Ordnungs-Champion',
      rewardZh: '终极心愿大奖 + 80金币',
      rewardDe: 'Großer Wunschpreis + 80 Münzen',
      bonusPts: 80,
      claimed: false,
    },
  ],
};

export function createDefaultChallenge(): ChallengeState {
  return JSON.parse(JSON.stringify(DEFAULT_CHALLENGE)) as ChallengeState;
}

export function getGateRiddles(isDe: boolean): GateRiddle[] {
  if (isDe) {
    return [
      { q: 'Wie viele Minuten hat 2,5 Stunden?', a: '150' },
      { q: 'Hauptstadt von Deutschland?', a: 'Berlin' },
      { q: '12 × 12 = ?', a: '144' },
      { q: 'Wie viele Tage hat ein Schaltjahr?', a: '366' },
    ];
  }
  return [
    { q: '千山鸟飞绝，万径人踪（  ）', a: '灭' },
    { q: '画蛇添（  ）', a: '足' },
    { q: '守株待（  ）', a: '兔' },
    { q: '春眠不觉晓，处处闻啼（  ）', a: '鸟' },
    { q: '举头望明月，低头思（  ）乡', a: '故' },
  ];
}

export function buildHaYaml(
  origin: string,
  room: string,
  token: string,
  dailyPts: number,
  dailyXp: number
): string {
  return `# configuration.yaml
rest_command:
  accompanying_challenge_checkin:
    url: "${origin}/api/ha/action?room=${room || 'ACC-XXXX'}"
    method: POST
    headers:
      Authorization: "Bearer ${token || 'YOUR_ACCESS_TOKEN'}"
      Content-Type: "application/json"
    payload: >
      {
        "mode": "challenge_checkin",
        "eventType": "ranzen_packen",
        "reason": "Schulranzen & Schreibtisch fertig",
        "deltaBalance": ${dailyPts || 5},
        "deltaXp": ${dailyXp || 10}
      }`;
}

export function getParentAiPrompt(isDe: boolean): string {
  if (isDe) {
    return `Du bist ein Experte für Kinder-Gewohnheiten und Familien-Belohnungssysteme. Erstelle basierend auf meinen Wünschen ein zweisprachiges (Chinesisch & Deutsch) JSON-Konfigurationspaket für Aufgaben, Wünsche, Abzugsregeln und optional eine Spezial-Challenge (z. B. 21-Tage Ranzen- & Ordnung-Challenge). Antworte ausschließlich mit reinem JSON (ohne Markdown-Codeblock):

{
  "tasks": [
    {
      "icon": "📚",
      "zh": "Chinesischer Titel",
      "de": "Deutscher Titel",
      "pts": 8,
      "freqType": "daily",
      "dailyLimit": 1,
      "cooldownHours": 0,
      "weeklyDays": [3, 6],
      "monthlyDates": [1, 15]
    }
  ],
  "rewards": [
    { "icon": "🍦", "zh": "Chinesisch", "de": "Deutsch", "cost": 80 }
  ],
  "penalties": [
    { "icon": "😤", "zh": "Chinesisch", "de": "Deutsch", "cost": 10 }
  ],
  "challenge": {
    "active": true,
    "titleZh": "21天书包与文具自主整理特训营",
    "titleDe": "21-Tage Ranzen- & Ordnung-Challenge",
    "totalDays": 21,
    "dailyPts": 5,
    "dailyXp": 10,
    "checklist": [
      { "icon": "✏️", "zh": "铅笔盒清空桌面，文具归位", "de": "Federmäppchen komplett einräumen" }
    ]
  }
}

Meine individuellen Wünsche für unser Kind:
[HIER WÜNSCHE EINFÜGEN]`;
  }

  return `你是一个儿童习惯养成与家庭激励系统配置专家。请根据我的需求，生成一套中德双语对照的打卡任务、心愿奖励、自律扣分规则以及可选的「限时习惯挑战营（如书包整理特训营）」，严格输出纯 JSON 格式（不要包含 \`\`\`json 等 Markdown 标记）：

{
  "tasks": [
    {
      "icon": "📚",
      "zh": "中文任务名称",
      "de": "德语任务名称",
      "pts": 8,
      "freqType": "daily",
      "dailyLimit": 1,
      "cooldownHours": 0,
      "weeklyDays": [3, 6],
      "monthlyDates": [1, 15]
    }
  ],
  "rewards": [
    { "icon": "🍦", "zh": "中文奖励", "de": "德语奖励", "cost": 80 }
  ],
  "penalties": [
    { "icon": "😤", "zh": "中文扣分规则", "de": "德语扣分规则", "cost": 10 }
  ],
  "challenge": {
    "active": true,
    "titleZh": "21天书包与文具自主整理特训营",
    "titleDe": "21-Tage Ranzen- & Ordnung-Challenge",
    "totalDays": 21,
    "dailyPts": 5,
    "dailyXp": 10,
    "checklist": [
      { "icon": "✏️", "zh": "铅笔盒清空桌面，文具归位", "de": "Federmäppchen komplett einräumen" },
      { "icon": "📂", "zh": "今日作业与通知单放入专用文件夹", "de": "Hausaufgaben & Elternbriefe in die Mappe" }
    ]
  }
}

请根据以下家庭需求生成：
【在这里补充你的具体需求】`;
}

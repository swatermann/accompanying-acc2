export type ThemeId = 'dragon' | 'hogwarts' | 'space' | 'football' | 'unicorn' | 'kungfupanda' | 'nezha';
export type LangCode = 'zh' | 'de';
export type TriLangCode = 'zh' | 'de' | 'en';

export interface BilingualText {
  zh: string;
  de: string;
}

export interface Credentials {
  room: string;
  token: string;
}

export interface TaskItem {
  id: string;
  icon: string;
  zh: string;
  de: string;
  pts: number;
  freqType?: 'daily' | 'weekly' | 'monthly';
  dailyLimit?: number;
  cooldownHours?: number;
  weeklyDays?: number[];
  monthlyDates?: number[];
}

export interface RewardItem {
  id: string;
  icon: string;
  zh: string;
  de: string;
  cost: number;
}

export interface PenaltyItem {
  id: string;
  icon: string;
  zh: string;
  de: string;
  cost: number;
}

export interface TaskLogEntry {
  dateKey?: string;
  weekKey?: string;
  monthKey?: string;
  count?: number;
  lastApprovedTs?: number;
}

export interface PendingRequest {
  id: string;
  type: 'task' | 'reward';
  itemId: string;
  titleZh: string;
  titleDe: string;
  icon: string;
  pts: number;
  bonusXp?: number;
  xp?: number;
  relicBonus?: number;
  createdAt: number;
}

export interface ActiveRelic {
  id: string;
  bonusXp: number;
  usesLeft: number;
}

export interface HallOfFameEntry {
  zh: string;
  de: string;
  date: string;
}

export interface RewardLogEntry {
  source: string;
  note: string;
  pts: number;
  xp: number;
  ts: number;
}


export interface PomodoroRewardPlan {
  enabled: boolean;
  rewardCoins: number;
  rewardXp: number;
  penaltyCoins: number;
  labelZh: string;
  labelDe: string;
}

export interface PomodoroFailLog {
  id: string;
  ts: number;
  reason: string;
  taskLabel: string;
  remainingSeconds: number;
  penaltyCoins: number;
}

export interface MainState {
  theme: ThemeId | string;
  lang: LangCode;
  childName: string;
  balance: number;
  xp: number;
  parentPin?: string;
  stageThresholds?: number[];
  relicMaxUses?: number;
  activeRelic?: ActiveRelic | null;
  relicDailyClaims?: Record<string, string>;
  resonanceSubCount?: number;
  resonanceEggs?: number;
  hallOfFame?: HallOfFameEntry[];
  tasks?: TaskItem[];
  rewards?: RewardItem[];
  penalties?: PenaltyItem[];
  taskLogs?: Record<string, TaskLogEntry>;
  pendingRequests?: PendingRequest[];
  rewardLogs?: RewardLogEntry[];
  lastHaEvent?: Record<string, unknown>;
  syncRoom?: string;
  migratedFromLegacyAt?: number;
  pomodoroRewardPlan?: PomodoroRewardPlan;
  pomodoroFailLogs?: PomodoroFailLog[];
  updatedAt?: number;
}

export interface ChallengeChecklistItem {
  id: string;
  icon: string;
  zh: string;
  de: string;
}

export interface ChallengeMilestone {
  day: number;
  titleZh: string;
  titleDe: string;
  rewardZh: string;
  rewardDe: string;
  bonusPts: number;
  claimed: boolean;
  claimedAt?: number;
}

export interface ChallengeState {
  active: boolean;
  titleZh: string;
  titleDe: string;
  totalDays: number;
  dailyPts: number;
  dailyXp: number;
  completedDates: string[];
  checklist?: ChallengeChecklistItem[];
  milestones?: ChallengeMilestone[];
  updatedAt?: number;
}

export interface CountdownItem {
  id: string;
  icon: string;
  title: string;
  targetTs: number;
  createdAt?: number;
  repeat?: 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
  allDay?: boolean;
  doneMsg?: string;
}

export interface CountdownModuleState {
  layout?: 'stacked' | 'grid';
  items: CountdownItem[];
  updatedAt?: number;
}

export interface SnapshotSummary {
  id: string;
  ts: number;
  label: string;
  balance: number;
  xp: number;
  childName: string;
  taskCount: number;
  rewardCount: number;
  penaltyCount: number;
}

export interface LeaderboardEntry {
  room?: string;
  childName: string;
  totalStars: number;
  completedCount: number;
  bestTimeSeconds?: number;
  bestCompScore?: number;
  bestWpm?: number;
  bestDiffMult?: number;
  updatedAt?: number;
}

export interface ThemeStage {
  stage: number;
  zh: string;
  de: string;
  descZh: string;
  descDe: string;
  mult: number;
  chest: number;
}

export interface GrowthTheme {
  id: ThemeId | string;
  bodyClass: string;
  emblem: string;
  appTitle: BilingualText;
  greeting: BilingualText;
  currencyIcon: string;
  currencyUnit: BilingualText;
  currencyBalanceLabel: BilingualText;
  tapEmojis?: string[];
  renderStageSvg: (stageNum: number, uid?: string) => string;
  stages: ThemeStage[];
}

export interface GrowthModule {
  id: string;
  icon: string;
  badge: string;
  isNew?: boolean;
  title: BilingualText;
  desc: BilingualText;
  url: string;
  status: 'ready' | 'coming_soon';
  accentClass: string;
}

import type { LeaderboardEntry, TriLangCode } from '@core/index';

export type UiLang = TriLangCode;
export type EyeMode = 'sepia' | 'dark' | 'light';
export type RankDimension = 'stars' | 'score';
export type SoundEffectType = 'step_ok' | 'err' | 'stamp' | 'fanfare';
export type BannerTone = 'normal' | 'error' | 'success';
export type SaveNextAction = 'checkin' | 'ai' | 'stay';

export interface SignalWord {
  de: string;
  en: string;
}

export interface StepOption {
  text: string;
  correct: boolean;
  isAlternative?: boolean;
}

export interface HintObj {
  de?: string;
  en?: string;
  zh?: string;
}

export interface MathTask {
  id: string;
  tag: string;
  promptDe: string;
  promptEn?: string;
  hintObj?: HintObj;
  hintDe?: string;
  hintEn?: string;
  hint?: string;
  stepOptions?: StepOption[];
  answer: string;
  altAnswers?: string[];
}

export interface FlatMathTask extends MathTask {
  section: 'Teil A' | 'Teil B';
  _displayOptions?: StepOption[];
}

export interface MathWorksheet {
  id: string;
  sheetCode: string;
  title: string;
  grade?: string;
  targetMinutes?: number;
  isCustom?: boolean;
  printedAt?: number;
  signalWords?: SignalWord[];
  partA?: MathTask[];
  partB?: MathTask[];
}

export interface StampedEntry {
  passed: boolean;
  mistakes: number;
  userAnswer: string;
  passMsg: string;
}

export interface SessionTaskDetail {
  num: number;
  section: 'Teil A' | 'Teil B';
  promptDe: string;
  answer: string;
  passed: boolean;
  mistakes: number;
  chosenStep: string;
}

export interface MathSessionLog {
  id: string;
  title: string;
  taskCount: number;
  passedCount: number;
  elapsedSec: number;
  accuracy: number;
  compScore: number;
  parentStars: number;
  stars: number;
  status: string;
  taskDetails?: SessionTaskDetail[];
  ts: number;
}

export interface MathLocalStorageData {
  sheetsData?: MathWorksheet[];
  customSheets?: MathWorksheet[];
  hiddenDefaultSheetCodes?: string[];
  sessionLogs?: MathSessionLog[];
  bestCompScore?: number;
  leaderboardOptIn?: boolean;
  eyeMode?: EyeMode;
  soundEnabled?: boolean;
  uiLang?: UiLang;
  updatedAt?: number;
}

export interface MathCloudModuleData extends Record<string, unknown> {
  customSheets?: MathWorksheet[];
  hiddenDefaultSheetCodes?: string[];
  sessionLogs?: MathSessionLog[];
  bestCompScore?: number;
  leaderboardOptIn?: boolean;
  updatedAt?: number;
}

export interface MathSummary {
  childName: string;
  totalStars: number;
  completedCount: number;
  bestTimeSeconds: number;
  bestCompScore: number;
}

export interface AdaptiveAnalysis {
  hasHistory: boolean;
  lastTimeStr: string;
  paceStr: string;
  shortAdvice: string;
  promptDirective: string;
}

export interface MathLeaderboardRow extends LeaderboardEntry {
  isMe?: boolean;
}

export interface ParsedTaskInput {
  id?: string;
  tag?: string;
  promptDe?: string;
  promptEn?: string;
  hintObj?: HintObj;
  hintDe?: string;
  hintEn?: string;
  stepOptions?: StepOption[];
  answer?: string | number;
  altAnswers?: string[];
}

export interface ParsedWorksheetInput {
  title?: string;
  grade?: string;
  targetMinutes?: number | string;
  signalWords?: SignalWord[];
  partA?: ParsedTaskInput[];
  partB?: ParsedTaskInput[];
}

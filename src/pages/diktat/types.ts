import type { LangCode, LeaderboardEntry } from '@core/index';

export type EyeMode = 'sepia' | 'dark' | 'light';
export type HandwritingStyle = 'cursiveDE' | 'grund' | 'druck';
export type LineaturMode = '3' | '4';
export type TraceMode = 'trace' | 'solid';
export type PlayStatus = 'idle' | 'playing' | 'paused';
export type RankDimension = 'stars' | 'speed';
export type HighlightRule = 'nomen' | 'rule';

export interface FocusWord {
  word: string;
  syllables: string;
  tip: string;
}

export interface PassageQuiz {
  question: string;
  options: string[];
  correctIdx: number;
}

export interface DiktatPassage {
  docCode?: string;
  title: string;
  isCustom: boolean;
  printedAt?: number;
  sentences: string[];
  highlights: Record<string, HighlightRule>;
  focusWords: FocusWord[];
  quiz: PassageQuiz;
}

export interface PassageMetrics {
  wordCount: number;
  charCount: number;
  hardWords: number;
  difficultyMultiplier: number;
  staminaMultiplier: number;
  difficultyStars: 1 | 2 | 3;
}

export interface CompetitionScore {
  score: number;
  wpm: number;
  secPerWord: number;
}

export interface VocabItem {
  word: string;
  syllables: string;
  tip: string;
}

export interface DiktatSessionLog {
  id: string;
  title: string;
  sentenceCount: number;
  metrics?: PassageMetrics;
  durationSec: number;
  compScore?: number;
  wpm?: number;
  secPerWord?: number;
  selfCheckCount?: number;
  parentStars?: number;
  status?: string;
  ts: number;
}

export interface DiktatSummary {
  childName: string;
  totalStars: number;
  completedCount: number;
  bestTimeSeconds: number;
  bestCompScore: number;
  bestWpm: number;
  bestDiffMult: number;
}

export interface DiktatLeaderboardRow extends LeaderboardEntry {
  isMe?: boolean;
  _rankScore?: number;
}

export interface DiktatModuleStorage extends Record<string, unknown> {
  vocabList?: VocabItem[];
  bestTimeSeconds?: number;
  bestCompScore?: number;
  leaderboardOptIn?: boolean;
  customPassages?: DiktatPassage[];
  hiddenDefaultCodes?: string[];
  sessionLogs?: DiktatSessionLog[];
  updatedAt?: number;
}

export interface ParsedPassageInput {
  title?: string;
  sentences?: string[];
  nomenWords?: string[];
  ruleWords?: string[];
  focusWords?: FocusWord[];
  quiz?: PassageQuiz;
}

export interface GeminiOcrResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
}

export interface DiktatState {
  uiLang: LangCode;
  eyeMode: EyeMode;
  currentPassageIdx: number;
  currentStep: number;
  currentSentenceIdx: number;
  checkSentenceIdx: number;
  handwritingStyle: HandwritingStyle;
  lineaturMode: LineaturMode;
  traceMode: TraceMode;
  speechRate: number;
  chunkMode: boolean;
  speakPunctuation: boolean;
  playStatus: PlayStatus;
  uploadedImageBase64: string | null;
  uploadedImageMime: string;
  hiddenDefaultCodes: string[];
  readSecondsRemaining: number;
  readTimerInterval: ReturnType<typeof setInterval> | null;
  dictationTimerActive: boolean;
  dictationSeconds: number;
  dictationTimerInterval: ReturnType<typeof setInterval> | null;
  childName: string;
  bestTimeSeconds: number;
  bestCompScore: number;
  leaderboardOptIn: boolean;
  rankDimension: RankDimension;
  cloudLeaderboard: LeaderboardEntry[];
  sessionLogs: DiktatSessionLog[];
  vocabList: VocabItem[];
}

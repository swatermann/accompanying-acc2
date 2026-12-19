export type HanziLang = 'zh' | 'de';

export interface HanziCharItem {
  char: string;
  pinyin: string;
  radical: string;
  words: string;
}

export interface HanziMasteryEntry extends HanziCharItem {
  level: number;
  mistakes: number;
  lastReviewed: number;
  lessonId?: string;
}

export interface HanziLesson {
  id: string;
  title: string;
  story: string;
  chars: HanziCharItem[];
}

export interface HanziPrintedArchive {
  batchCode: string;
  title: string;
  dateStr: string;
  story: string;
  chars: HanziCharItem[];
  stampedChars: string[];
  createdAt: number;
}

export interface HanziActiveBatch {
  batchCode: string;
  title: string;
  story: string;
  chars: HanziCharItem[];
  stampedChars: string[];
  batchMistakes: Record<string, number>;
}

export interface HanziReviewCharDetail {
  char: string;
  pinyin: string;
  passed: boolean;
  mistakes: number;
}

export interface HanziReviewLog {
  id: string;
  title: string;
  charCount: number;
  passedCount: number;
  accuracy: number;
  compScore: number;
  charDetails?: HanziReviewCharDetail[];
  stars: number;
  parentStars: number;
  status: 'rated' | 'pending_review' | string;
  ts: number;
}

export interface LegacyVocabItem {
  char?: string;
  pinyin?: string;
  radical?: string;
  words?: string;
  word?: string;
  mastered?: boolean;
  level?: number;
  mistakes?: number;
  lastReviewed?: number;
}

export interface HanziCloudState {
  lessons?: HanziLesson[];
  customLessons?: HanziLesson[];
  selectedLessonId?: string;
  hiddenDefaultLessonIds?: string[];
  charMasteryMap?: Record<string, Partial<HanziMasteryEntry>>;
  printedArchives?: HanziPrintedArchive[];
  reviewLogs?: HanziReviewLog[];
  bestCompScore?: number;
  leaderboardOptIn?: boolean;
  dailySeqMap?: Record<string, number>;
  activeBatch?: Partial<HanziActiveBatch>;
  vocabList?: LegacyVocabItem[];
  updatedAt?: number;
}

export interface CharStrokeData {
  strokes: string[];
  medians?: number[][][];
  radStrokes?: number[];
}

export const I18N: Record<HanziLang, Record<string, string>> = {
  zh: {
    appTitle: '中文探险岛',
    memoryBankTitle: '滚动生字本',
    statMastered: '已掌握',
    statTotal: '总字数',
    perSheetLabel: '每份:',
    btnSwitchBank: '题库/存档',
    btnRollNext: '换一批',
    storyHeader: '语境短文',
    btnReadStory: '朗读',
    btnPrintSheet: '1. 打印连排米字格字帖',
    btnBlindExam: '2. 空白格听写验收 & 盖章',
    btnBackOverview: '总览',
    btnSpeakWordCtx: '读组词',
    btnSpeakWords: '读词语',
    btnListenAgain: '再听一遍',
    mistakeLabel: '错',
    btnDemo: '演示',
    btnReset: '重写',
    btnPrev: '上一个',
    btnNext: '下一个',
    btnImport: '导入',
    libModalTitle: '📜 题库与打印存档',
    btnCloudSync: '同步',
    tabBanks: '📚 课本/练习册',
    tabArchives: '🖨️ 已打印存档',
    impModalTitle: '✨ 导入生字题库',
    impNameLabel: '题库名称',
    impNamePlaceholder: '如：部编版一年级 第3课',
    impStep1Title: '1. 复制提示词发给 AI',
    btnCopyPrompt: '复制提示词',
    impStep2Title: '2. 粘贴返回的 JSON',
    btnPasteJson: '粘贴',
    impJsonPlaceholder: '{"title":"...","story":"...","chars":[...]}',
    btnConfirmImport: '导入并生成练习单',
  },
  de: {
    appTitle: 'Chinesisch-Insel',
    memoryBankTitle: 'Lernheft',
    statMastered: 'Gelernt',
    statTotal: 'Gesamt',
    perSheetLabel: 'Zeichen:',
    btnSwitchBank: 'Hefte / Archiv',
    btnRollNext: 'Neu mischen',
    storyHeader: 'Lesetext',
    btnReadStory: 'Vorlesen',
    btnPrintSheet: '1. Mi-Zi-Ge Blatt drucken',
    btnBlindExam: '2. Diktat & Stempel',
    btnBackOverview: 'Übersicht',
    btnSpeakWordCtx: 'Wort-Ton',
    btnSpeakWords: 'Wörter',
    btnListenAgain: 'Nochmal hören',
    mistakeLabel: 'Fehler',
    btnDemo: 'Demo',
    btnReset: 'Neu',
    btnPrev: 'Zurück',
    btnNext: 'Weiter',
    btnImport: 'Import',
    libModalTitle: '📜 Lernhefte & Archiv',
    btnCloudSync: 'Sync',
    tabBanks: '📚 Lernhefte',
    tabArchives: '🖨️ Druck-Archiv',
    impModalTitle: '✨ Lernheft importieren',
    impNameLabel: 'Name des Hefts',
    impNamePlaceholder: 'z. B. Lehrbuch Band 3',
    impStep1Title: '1. Prompt kopieren & an KI senden',
    btnCopyPrompt: 'Prompt kopieren',
    impStep2Title: '2. JSON einfügen',
    btnPasteJson: 'Einfügen',
    impJsonPlaceholder: '{"title":"...","story":"...","chars":[...]}',
    btnConfirmImport: 'Importieren',
  },
};

export const DEFAULT_LESSONS: HanziLesson[] = [
  {
    id: 'lesson-default-1',
    title: '基础自然生字题库',
    story: '森林里，小鸟飞过绿草和鲜花，落在高大的树木上。顺着小路找到香甜的米粒，连小虫也一起快乐探险！',
    chars: [
      { char: '木', pinyin: 'mù', radical: '木 · 独体', words: '树木、木头' },
      { char: '米', pinyin: 'mǐ', radical: '米 · 独体', words: '大米、米粒' },
      { char: '禾', pinyin: 'hé', radical: '禾 · 独体', words: '禾苗、禾田' },
      { char: '竹', pinyin: 'zhú', radical: '竹 · 左右', words: '竹子、竹叶' },
      { char: '森', pinyin: 'sēn', radical: '木 · 品字', words: '森林、森严' },
      { char: '林', pinyin: 'lín', radical: '木 · 左右', words: '树林、林子' },
      { char: '草', pinyin: 'cǎo', radical: '艹 · 上下', words: '绿草、小草' },
      { char: '花', pinyin: 'huā', radical: '艹 · 上下', words: '鲜花、花朵' },
      { char: '鸟', pinyin: 'niǎo', radical: '鸟 · 独体', words: '小鸟、飞鸟' },
      { char: '虫', pinyin: 'chóng', radical: '虫 · 独体', words: '小虫、虫子' },
    ],
  },
];

export function cloneDefaultLessons(): HanziLesson[] {
  return JSON.parse(JSON.stringify(DEFAULT_LESSONS)) as HanziLesson[];
}

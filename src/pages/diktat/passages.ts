import type {
  CompetitionScore,
  DiktatPassage,
  PassageMetrics,
  VocabItem,
} from './types';

export const defaultPassages: DiktatPassage[] = [
  {
    docCode: 'DE-260101-01',
    title: 'TV-Tipp des Tages: APOLLO 13',
    isCustom: false,
    sentences: [
      'Am 11. April 1970 startet die Mondmission Apollo 13 ins All.',
      'Bereits beim Start gibt es erste Probleme, denn eines der Triebwerke fällt aus.',
      'Die Astronauten finden allerdings schnell eine Lösung, sodass die Mission zunächst fortgesetzt werden kann.',
      'Zwei Tage später meldet sich jedoch der Astronaut Lovell mit einem Hilferuf.',
      'Beim Aktivieren der Sauerstofftanks gab es eine Explosion, woraufhin das Raumschiff außer Kontrolle geriet.',
    ],
    highlights: {
      April: 'nomen',
      Mondmission: 'rule',
      Apollo: 'nomen',
      All: 'rule',
      Start: 'nomen',
      Probleme: 'nomen',
      Triebwerke: 'nomen',
      Astronauten: 'nomen',
      allerdings: 'rule',
      schnell: 'rule',
      Lösung: 'nomen',
      Mission: 'rule',
      kann: 'rule',
      Tage: 'nomen',
      Astronaut: 'nomen',
      Lovell: 'rule',
      Hilferuf: 'nomen',
      Aktivieren: 'nomen',
      Sauerstofftanks: 'rule',
      Explosion: 'nomen',
      Raumschiff: 'rule',
      Kontrolle: 'rule',
    },
    focusWords: [
      { word: 'Triebwerke', syllables: 'Trieb · wer · ke', tip: '🔠 Nomen groß + ie / 名词大写' },
      { word: 'allerdings', syllables: 'al · ler · dings', tip: '⚡ Doppel-ll nach a / 双写 ll' },
      { word: 'Sauerstofftanks', syllables: 'Sau · er · stoff · tanks', tip: '🔠 Nomen + ff / 复合名词双写' },
      { word: 'Raumschiff', syllables: 'Raum · schiff', tip: '🔠 Nomen + ff / 词尾双写 ff' },
    ],
    quiz: {
      question: 'Warum können die Astronauten nicht mehr zum Mond fliegen?',
      options: [
        'A) Der Treibstoff ist komplett leer.',
        'B) Es gab eine Explosion beim Aktivieren der Sauerstofftanks.',
        'C) Das Wetter auf dem Mond ist zu schlecht.',
      ],
      correctIdx: 1,
    },
  },
  {
    docCode: 'DE-260101-02',
    title: 'Der Ausflug in den Zoo',
    isCustom: false,
    sentences: [
      'Am Sonntag fährt Tim mit seiner Mutter in den großen Zoo.',
      'Zuerst besuchen sie die lustigen Affen im warmen Haus.',
      'Danach füttern die Kinder vorsichtig die kleinen Ziegen.',
      'Plötzlich klettert ein frecher Papagei auf einen hohen Ast.',
      'Am Ende essen alle zusammen ein leckeres Eis.',
    ],
    highlights: {
      Sonntag: 'nomen',
      Tim: 'nomen',
      Mutter: 'rule',
      Zoo: 'nomen',
      Affen: 'rule',
      Haus: 'nomen',
      füttern: 'rule',
      Kinder: 'nomen',
      Ziegen: 'nomen',
      Plötzlich: 'rule',
      klettert: 'rule',
      Papagei: 'nomen',
      Ast: 'nomen',
      Ende: 'nomen',
      essen: 'rule',
      zusammen: 'rule',
      leckeres: 'rule',
      Eis: 'nomen',
    },
    focusWords: [
      { word: 'Mutter', syllables: 'Mut · ter', tip: '⚡ Doppel-tt / 短元音u后双写tt' },
      { word: 'füttern', syllables: 'füt · tern', tip: '👑 Umlaut ü + tt / 变音ü+双写' },
      { word: 'klettert', syllables: 'klet · tert', tip: '↪ Verlängern (-ert) / 双写tt' },
      { word: 'Plötzlich', syllables: 'Plötz · lich', tip: '⚡ Satzanfang + tz / 句首大写' },
    ],
    quiz: {
      question: 'Was essen Tim und seine Mutter am Ende des Ausflugs?',
      options: [
        'A) Einen warmen Kuchen',
        'B) Ein leckeres Eis',
        'C) Zwei rote Äpfel',
      ],
      correctIdx: 1,
    },
  },
  {
    docCode: 'DE-260101-03',
    title: 'Ein Tag am Meer',
    isCustom: false,
    sentences: [
      'Im Sommer reist Lena mit ihrem Vater an die Nordsee.',
      'Am Strand bauen sie eine riesige Burg aus hellem Sand.',
      'Die kalten Wellen schwappen lustig an ihre nackten Füße.',
      'Am Nachmittag sammeln beide bunte Muscheln im Wasser.',
      'Abends scheint die rote Sonne tief über dem Meer.',
    ],
    highlights: {
      Sommer: 'rule',
      Lena: 'nomen',
      Vater: 'nomen',
      Nordsee: 'nomen',
      Strand: 'nomen',
      Burg: 'nomen',
      hellem: 'rule',
      Sand: 'nomen',
      Wellen: 'rule',
      schwappen: 'rule',
      nackten: 'rule',
      Füße: 'nomen',
      Nachmittag: 'rule',
      sammeln: 'rule',
      Muscheln: 'nomen',
      Wasser: 'rule',
      Sonne: 'rule',
      Meer: 'nomen',
    },
    focusWords: [
      { word: 'Sommer', syllables: 'Som · mer', tip: '🔠 Nomen + mm / 名词双写mm' },
      { word: 'Wellen', syllables: 'Wel · len', tip: '🔠 Nomen + ll / 名词双写ll' },
      { word: 'nackten', syllables: 'nack · ten', tip: '⚡ ck nach kurzem a / ck规则' },
      { word: 'Wasser', syllables: 'Was · ser', tip: '🔠 Nomen + ss / 名词双写ss' },
    ],
    quiz: {
      question: 'Was bauen Lena und ihr Vater am Strand?',
      options: [
        'A) Ein kleines Boot',
        'B) Eine riesige Burg aus Sand',
        'C) Ein großes Zelt',
      ],
      correctIdx: 1,
    },
  },
];

export const DEFAULT_VOCAB_LIST: VocabItem[] = [
  { word: 'Mutter', syllables: 'Mut · ter', tip: 'Doppel-tt nach kurzem u / 短元音u后双写tt' },
  { word: 'Plötzlich', syllables: 'Plötz · lich', tip: 'tz & Endung -lich / 注意tz与词尾' },
  { word: 'klettert', syllables: 'klet · tert', tip: 'Doppel-tt / 双写tt别漏写' },
];

export const GEMINI_PROMPT_TEXT = `请识别图片中的德语小学阅读短文（忽略下方的阅读理解题目与页码，自动拼接行末连字符断词），严格返回纯 JSON格式（不要包含 Markdown 标记），字段如下：
{
  "title": "文章标题",
  "sentences": ["完整句子1", "完整句子2"],
  "nomenWords": ["需要大写的名词1", "名词2"],
  "ruleWords": ["双写辅音或特殊拼写词1"],
  "focusWords": [
    {"word": "重点词1", "syllables": "音节·拆分", "tip": "拼写规则说明"}
  ],
  "quiz": {
    "question": "德语阅读理解单选题题干",
    "options": ["A) 选项1", "B) 选项2", "C) 选项3"],
    "correctIdx": 1
  }
}`;

export function cloneDefaultPassages(): DiktatPassage[] {
  return defaultPassages.map((p) => ({
    ...p,
    sentences: [...p.sentences],
    highlights: { ...p.highlights },
    focusWords: p.focusWords.map((fw) => ({ ...fw })),
    quiz: {
      ...p.quiz,
      options: [...p.quiz.options],
    },
  }));
}

export function analyzePassageMetrics(passage: Pick<DiktatPassage, 'sentences'>): PassageMetrics {
  const fullText = (passage.sentences || []).join(' ').trim();
  const words = fullText ? fullText.split(/\s+/).filter(Boolean) : [];
  const wordCount = Math.max(1, words.length);
  const charCount = fullText.replace(/\s+/g, '').length;
  const avgWordLen = charCount / wordCount;

  let hardWords = 0;
  words.forEach((raw, idx) => {
    const clean = raw.replace(/[.,!?„“":;()]/g, '');
    if (!clean) return;
    const hasDoubleOrSpecial = /(ll|tt|mm|nn|ss|ff|pp|rr|ck|tz|ie|ä|ö|ü|ß)/i.test(clean);
    const isLongCompound = clean.length >= 10;
    const isMidSentenceCapital = idx > 0 && /^[A-ZÄÖÜ]/.test(clean);
    if (hasDoubleOrSpecial || isLongCompound || isMidSentenceCapital) {
      hardWords++;
    }
  });

  const hardRatio = hardWords / wordCount;
  const lenFactor = Math.min(0.25, Math.max(0, (avgWordLen - 4.2) * 0.08));
  const hardFactor = Math.min(0.25, hardRatio * 0.45);
  const difficultyMultiplier = Number((1 + lenFactor + hardFactor).toFixed(2));
  const staminaMultiplier = Number(Math.min(1.45, Math.max(0.85, 1 + ((wordCount - 25) / 25) * 0.1)).toFixed(2));
  const difficultyStars: 1 | 2 | 3 = difficultyMultiplier >= 1.32 ? 3 : difficultyMultiplier >= 1.16 ? 2 : 1;

  return {
    wordCount,
    charCount,
    hardWords,
    difficultyMultiplier,
    staminaMultiplier,
    difficultyStars,
  };
}

export function calcCompetitionScore(
  durationSec: number,
  metrics: Pick<PassageMetrics, 'wordCount' | 'difficultyMultiplier' | 'staminaMultiplier'> | null | undefined
): CompetitionScore {
  const sec = Number(durationSec) || 0;
  if (sec <= 5 || !metrics || !metrics.wordCount) {
    return { score: 0, wpm: 0, secPerWord: 0 };
  }
  const minutes = sec / 60;
  const rawWpm = metrics.wordCount / minutes;
  const cappedWpm = Math.min(35, rawWpm);
  const secPerWord = Number((sec / metrics.wordCount).toFixed(1));
  const score = Math.round(
    cappedWpm * 10 * (metrics.difficultyMultiplier || 1) * (metrics.staminaMultiplier || 1)
  );
  return {
    score,
    wpm: Number(cappedWpm.toFixed(1)),
    secPerWord,
  };
}

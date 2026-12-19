import '@styles/app.css';
import {
  GrowthCore,
  GrowthThemes,
  registerServiceWorker,
  showToast,
  type TriLangCode,
} from '@core/index';

registerServiceWorker();

const COPY_ICON_SVG = `<svg class="inline-block w-3 h-3 mr-0.5 -mt-0.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;

interface GuideCardItem {
  color: string;
  title: string;
  desc: string;
}

interface GuideStepItem {
  badge: string;
  badgeColor: string;
  icon: string;
  title: string;
  desc: string;
  mockHtml: string;
}

interface GuideSubjectItem {
  border: string;
  titleColor: string;
  title: string;
  desc: string;
}

interface GuideChallengeStep {
  step: string;
  color: string;
  desc: string;
}

interface GuideLocaleContent {
  backTxt: string;
  guideTitle: string;
  guideSub: string;
  nav: [string, string, string, string, string, string];
  heroBadge: string;
  heroTitle: string;
  heroDesc: string;
  sec1Title: string;
  sec1Sub: string;
  sec1Cards: GuideCardItem[];
  sec2Title: string;
  sec2Sub: string;
  sec2Badge: string;
  steps: GuideStepItem[];
  sec3Title: string;
  sec3Sub: string;
  subjects: GuideSubjectItem[];
  sec4Title: string;
  sec4Sub: string;
  challengeIntro: string;
  challengeSteps: GuideChallengeStep[];
  sec5Title: string;
  sec5Sub: string;
  parentCards: GuideCardItem[];
  sec6Title: string;
  sec6Sub: string;
  privacyList: string[];
  ctaBtn: string;
  copiedToast: string;
}

const GUIDE_CONTENT: Record<TriLangCode, GuideLocaleContent> = {
  zh: {
    backTxt: '返回主页',
    guideTitle: '📖 家长手把手使用指南',
    guideSub: '从零上手 · AI 零消耗导入 · 习惯挑战营与纸笔闭环',
    nav: [
      '1. 空间与登录',
      '2. AI 拍照导入六步法',
      '3. 语数德三科闭环',
      '4. 习惯特训营与 HA',
      '5. 家长管理与评星',
      '6. 隐私与科学榜单',
    ],
    heroBadge: '💡 设计初心 · 纸笔为主，屏幕为辅，习惯成自然',
    heroTitle: '为什么我们坚持“先打印 A4 纸笔演算，再用平板自查盖章”？',
    heroDesc:
      '小学三四年级正处于<strong>书写规范（笔顺/四线格）</strong>、<strong>数学分步演算（Rechenweg）</strong>以及<strong>自我管理（睡前整理书包文具）</strong>的黄金定型期。纯刷平板容易让孩子养成“只猜得数、不写步骤、丢三落四”的习惯。本系统通过<strong>“AI 一键生成 A4 练习单 ➔ 离线专注纸笔书写 ➔ 平板快速核对步骤与笔顺盖章 ➔ 睡前自主清单闭环”</strong>，兼顾书写肌肉记忆、条理习惯与游戏化内驱力！',

    sec1Title: '第一部分：申请家庭专属空间 & 多设备同步',
    sec1Sub: '无需注册繁琐账号，一串房间号即可在手机、平板、客厅电视间同步',
    sec1Cards: [
      {
        color: 'text-amber-300',
        title: '① 免费申请空间',
        desc: '点击首页右上角<strong>「登录 / 申请空间」</strong>，切换到<strong>「✉️ 邮箱申请新空间」</strong>，填写家长邮箱和孩子昵称并提交。',
      },
      {
        color: 'text-emerald-300',
        title: '② 查收一键登录链接',
        desc: '审核通过后，邮箱会收到专属<strong>房间号（如 ACC-1234）</strong>和<strong>一键登录链接</strong>，点击链接即可自动绑定。',
      },
      {
        color: 'text-sky-300',
        title: '③ 多终端无缝协作',
        desc: '家长用<strong>手机</strong>导入新课与审批积分；孩子用<strong>iPad</strong>做听写、笔顺盖章与睡前整理打钩；<strong>客厅大屏</strong>打开展示看板实时轮播！',
      },
    ],

    sec2Title: '第二部分：零消耗“AI 拍照导入新课”手把手六步法',
    sec2Sub: '无需配置任何付费 API Key！利用手机免费 AI App 30 秒把课本变成字帖与题单',
    sec2Badge: '适用中文 / 数学 / 德语 / 规则批量配置',
    steps: [
      {
        badge: 'STEP 1 · 准备课本素材',
        badgeColor: 'bg-rose-500/20 text-rose-300',
        icon: '📸',
        title: '拍下课本生字页 / 练习册，或截图保存',
        desc: '用手机拍下孩子的《小学中文》课本生字表、字帖 PDF 截图（如“古今、方圆、春暖”），或德国小学数学/德语练习册页面。',
        mockHtml: `<div class="rounded-xl bg-white/95 text-slate-800 p-2.5 border border-slate-300 flex items-center justify-around">
          <div class="text-center"><div class="text-[9px] text-rose-600 font-bold">gǔ</div><div class="w-9 h-9 border border-red-500 flex items-center justify-center font-serif text-xl font-bold">古</div></div>
          <div class="text-center"><div class="text-[9px] text-rose-600 font-bold">jīn</div><div class="w-9 h-9 border border-red-500 flex items-center justify-center font-serif text-xl font-bold">今</div></div>
          <div class="text-center"><div class="text-[9px] text-rose-600 font-bold">chūn</div><div class="w-9 h-9 border border-red-500 flex items-center justify-center font-serif text-xl font-bold">春</div></div>
          <div class="text-[10px] text-slate-500 font-bold leading-tight">课本拍照<br>或字帖截图</div>
        </div>`,
      },
      {
        badge: 'STEP 2 · 复制系统提示词',
        badgeColor: 'bg-teal-500/20 text-teal-300',
        icon: '📋',
        title: '点击学科页顶部「✨ AI导入」➔「复制提示词」',
        desc: '进入「中文探险岛」「数学探险岛」或「WortMeister 德语听写」，点击顶部绿色<strong>「AI导入」</strong>按钮，选好年级/故事风格后，点击<strong>「📋 复制提示词」</strong>。',
        mockHtml: `<div class="rounded-xl bg-[#f4ecda] text-slate-800 p-2.5 border border-amber-300/80 space-y-1.5">
          <div class="flex items-center justify-between"><span class="text-[10px] font-extrabold text-teal-900">✨ AI 提示词与新课导入</span><button type="button" data-copy-sample="你是一位专注德国海外华裔儿童汉字教学的老师，请提取课本图片中的生字并输出标准 JSON。" class="px-2 py-0.5 rounded bg-teal-600 hover:bg-teal-700 text-white text-[10px] font-bold shadow inline-flex items-center gap-0.5 transition">${COPY_ICON_SVG}复制提示词</button></div>
          <div class="bg-white/90 rounded p-1.5 text-[9px] font-mono text-slate-600 truncate">你是一位专注德国海外华裔儿童汉字教学的老师...</div>
        </div>`,
      },
      {
        badge: 'STEP 3 · 发给任意免费 AI',
        badgeColor: 'bg-sky-500/20 text-sky-300',
        icon: '🤖',
        title: '打开 Gemini / 豆包 / ChatGPT 发送图片+提示词',
        desc: '打开手机上任意免费 AI 聊天软件（<strong>Gemini、豆包、ChatGPT、Kimi</strong> 均可），把第 1 步的<strong>照片/截图</strong>和第 2 步复制的<strong>提示词</strong>一起粘贴发送。',
        mockHtml: `<div class="rounded-xl bg-slate-900 p-2.5 border border-slate-700 space-y-1.5">
          <div class="flex items-center gap-2"><span class="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 text-[9px] font-bold">🖼️ 已附带课本截图</span><span class="text-[9px] text-slate-400">+ 粘贴 Prompt</span></div>
          <div class="bg-slate-800 rounded-lg p-1.5 text-[9px] font-mono text-emerald-300">{"title": "小学中文第三册 · 新课生字", "chars": [...]}</div>
        </div>`,
      },
      {
        badge: 'STEP 4 · 一键复制 AI 结果',
        badgeColor: 'bg-indigo-500/20 text-indigo-300',
        icon: '📑',
        title: '点击 AI 回复底部的“复制”图标',
        desc: '等待 AI 输出完整的代码块后，直接点击消息下方自带的<strong>「复制（Copy）」</strong>按钮，整段结构化数据就会存入手机剪贴板（无需手动框选）。',
        mockHtml: `<div class="rounded-xl bg-slate-900 p-2.5 border border-slate-700 flex items-center justify-between gap-2">
          <span class="text-[10px] text-slate-400 font-mono truncate">... "tipDe": "Oben 木 und unten 子" } ] }</span>
          <button type="button" data-copy-sample='{"title":"小学中文第三册","chars":[{"char":"李","tipDe":"Oben 木 und unten 子"}]}' class="px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400 text-rose-300 text-[10px] font-extrabold inline-flex items-center shrink-0 transition">${COPY_ICON_SVG}一键复制</button>
        </div>`,
      },
      {
        badge: 'STEP 5 · 粘贴并导入生成',
        badgeColor: 'bg-amber-500/20 text-amber-300',
        icon: '📥',
        title: '切回本页面粘贴 JSON，点击导入',
        desc: '回到「AI 提示词与新课导入」弹窗，长按粘贴到下方的<strong>「粘贴返回的 JSON 数据」</strong>框内，点击绿色大按钮<strong>「导入生字并生成逐笔笔顺 PDF」</strong>。',
        mockHtml: `<div class="rounded-xl bg-[#f4ecda] text-slate-800 p-2.5 border border-amber-300/80 space-y-1.5">
          <div class="bg-white rounded p-1.5 text-[9px] font-mono text-slate-700 border border-slate-200">{"title":"小学中文第三册","story":"古今森林探险队..."}</div>
          <div class="w-full py-1 rounded bg-emerald-600 text-white text-center text-[10px] font-extrabold">导入生字并生成逐笔笔顺 PDF</div>
        </div>`,
      },
      {
        badge: 'STEP 6 · 打印字帖 & 闯关盖章',
        badgeColor: 'bg-emerald-500/20 text-emerald-300',
        icon: '🖨️',
        title: '导出纯白 A4 练习纸 + 平板笔顺盖章通关',
        desc: '系统自动按 <strong>6 字一组</strong>生成含拼音、偏旁、探险造句、逐笔红色高亮笔顺和米字格的纯白 PDF！打印后孩子先在纸上写，再在平板上完成<strong>零失误笔顺书写盖章（GENEHMIGT）</strong>！',
        mockHtml: `<div class="rounded-xl bg-white text-slate-800 p-2.5 border border-slate-300 flex items-center justify-between">
          <div class="flex items-center gap-1.5"><span class="w-8 h-8 border-2 border-red-500 rounded-lg flex items-center justify-center font-serif text-lg font-bold">古</span><div class="text-[10px] leading-tight"><div class="font-extrabold text-emerald-700">✅ 笔顺完全正确</div><div class="text-slate-500">提交后去任务栏领积分</div></div></div>
          <span class="px-2 py-0.5 border-2 border-rose-600 text-rose-600 font-black text-[9px] rounded -rotate-6">GENEHMIGT</span>
        </div>`,
      },
    ],

    sec3Title: '第三部分：三大学科每日陪伴闭环',
    sec3Sub: '每个学科都针对小学 3/4 年级痛点设计',
    subjects: [
      {
        border: 'border-l-teal-400',
        titleColor: 'text-teal-300',
        title: '✍️ 中文探险岛 · 笔顺规范与字帖',
        desc: '<strong>痛点解决：</strong>海外华裔孩子写汉字容易“倒插笔”或只画形状。系统自动拆分每字每一笔（红色高亮当前笔画）生成 A4 描红纸，并在平板大号米字格中实时检测笔画顺序，写错立刻提示德语与中文口诀，全对盖下 <strong>GENEHMIGT</strong> 印章。',
      },
      {
        border: 'border-l-sky-400',
        titleColor: 'text-sky-300',
        title: '🧮 数学探险岛 · 20分钟专注计时与 A4 演算',
        desc: '<strong>痛点解决：</strong>孩子喜欢心算跳步导致粗心丢分，或看不懂德语应用题关键词。<br>• <strong>先打印：</strong>输出带 5mm 标准方格纸（Rechenkästchen）与德英双语关键词表（如 <em>jeweils / insgesamt</em>）的练习单；<br>• <strong>白屏无干扰计时：</strong>孩子在纸上写完整步骤，App 端提供极简护眼计时器；<br>• <strong>做完再自查：</strong>内置标准九宫格数字键盘，支持多种正确解法思路（不卡死），自查过程自动存档供家长稍后核对纸质单。AI 提示词还会根据上次用时自动调整下次题量与难度！',
      },
      {
        border: 'border-l-indigo-400',
        titleColor: 'text-indigo-300',
        title: '📖 WortMeister · 德语阅读抄写与自助听写',
        desc: '<strong>痛点解决：</strong>一键生成德国小学标准 <strong>Lineatur 3/4 四线三格</strong>（支持 <em>Schreibschrift SAS/VA</em> 手写体描红与空白听写页）。听写时自动播报标点符号（<em>Punkt, Komma</em>）并支持长句意群断句，孩子无需家长全程陪读即可独立完成听写与分句自查。',
      },
    ],

    sec4Title: '第四部分：限时习惯特训营 & Home Assistant 智能家居闭环',
    sec4Sub: '专治三四年级“忘记带文具、书包乱扔、睡前拖拉”—— 21~35 天养成自主整理肌肉记忆',
    challengeIntro:
      '<strong>为什么需要独立的「限时特训营」？</strong>普通日常任务适合长期保持，而针对<strong>书包文具整理、桌面归位</strong>等薄弱习惯，心理学上需要 <strong>3~5 周（21 / 28 / 35 天）高密度正向强化</strong>。特训营采用<strong>“过程每日加速积分 + 阶梯式阶段大奖（第7/14/21天解锁）”</strong>双轨制，默认关闭以免打扰普通家庭，需要时由家长一键开启。',
    challengeSteps: [
      {
        step: '步骤 1 · 开启与配置',
        color: 'text-orange-300',
        desc: '进入「中央家长管理台」，找到 <strong>「🎒 限时习惯挑战营 & Home Assistant」</strong>，点击右上角<strong>「🔒 已关闭 (点击开启)」</strong>。你也可以直接点顶部<strong>「🤖 AI 批量配置」</strong>，让 AI 一键生成中德双语的睡前检查清单与阶段大奖！',
      },
      {
        step: '步骤 2 · 睡前可视化核对',
        color: 'text-amber-300',
        desc: '开启后，主页会出现特训营进度横幅。每晚写完作业，孩子点开特训营页面，逐条核对并勾选<strong>「铅笔盒归位 / 作业文件夹 / 对照课表装书包 / 水壶放厨房」</strong>，全部打钩后点击打卡，立刻获得加速金币与 XP！',
      },
      {
        step: '步骤 3 · 进阶：HA 物理按钮 / NFC 联动',
        color: 'text-sky-300',
        desc: '如果你家有 <strong>Home Assistant</strong>，可在家长面板点击<strong>「🏠 HA 接入」</strong>一键复制已填好房间号与 Token 的 YAML 代码。在书桌旁贴一张 <strong>NFC 标签</strong>或放一个<strong>无线开关</strong>，孩子收拾完按一下，智能音箱自动播报鼓励语，平板看板自动打钩加分，全程无需把内网暴露到公网！',
      },
      {
        step: '步骤 4 · 4周渐进退场法则',
        color: 'text-emerald-300',
        desc: '<strong>第1~2周：</strong>音箱定时提醒 + 家长陪对清单；<strong>第3周：</strong>减少语音提醒，孩子自主核对；<strong>第4周及以后：</strong>内化为睡前自动动作，兑现第21天终极大奖并开启新一轮目标！',
      },
    ],

    sec5Title: '第五部分：家长管理台（审批、延迟批改与 AI 批量配置）',
    sec5Sub: '家长无需时刻守在旁边，下班后集中几分钟即可完成全部批改与规则调整',
    parentCards: [
      {
        color: 'text-amber-300',
        title: '🛡️ 防误触安全锁',
        desc: '进入「中央家长管理台」需回答一道两位数混合算术或诗词填空，防止孩子误改积分或删除任务。',
      },
      {
        color: 'text-indigo-300',
        title: '🤖 AI 一键批量配置规则',
        desc: '点击家长面板右上角「AI 批量配置」，复制通用提示词给任意 AI，一句话即可生成整套中德双语日常任务、心愿奖励、扣分警钟及特训营清单。',
      },
      {
        color: 'text-emerald-300',
        title: '⭐ 学科延迟批改与补评星级',
        desc: '在家长后台可直接展开孩子在数学、中文、德语中的<strong>逐题自查快照</strong>（错了几次、选了什么步骤），对照孩子交上来的纸质卷面打 <strong>1~5 星</strong>。',
      },
      {
        color: 'text-pink-300',
        title: '🎁 自定义周期任务与心愿宝库',
        desc: '支持按每日、每周指定星期（如周三周六钢琴课）或每月指定日期设置打卡任务，并配置冰淇淋、桌游时间、周末出游等兑换奖励。',
      },
    ],

    sec6Title: '第六部分：儿童隐私保护与科学学科排行榜',
    sec6Sub: '安全隔离、不攀比金币、科学评估真实进步',
    privacyList: [
      '<strong>默认纯本机私密模式：</strong>所有学科排行榜默认<strong>关闭云端共享</strong>，孩子只能看到自己的历史最佳纪录；仅当家长在「家长管理台」主动开启某学科排行开关后，才会参与跨家庭榜单。',
      '<strong>绝不泄露家庭隐私：</strong>即使开启云端排行，系统也<strong>绝不上传</strong>家庭邮箱、金币余额或具体作业照片，仅同步昵称、家长评星累计与脱敏后的学科效能分（如<em>准确率 × 笔画难度</em>、<em>有效词速 × 文章难度</em>）。',
    ],
    ctaBtn: '🚀 我已了解，返回主页开始探险！',
    copiedToast: '📋 示例内容已复制到剪贴板',
  },

  de: {
    backTxt: 'Startseite',
    guideTitle: '📖 Eltern-Handbuch & Anleitung',
    guideSub: 'Schritt für Schritt · Kostenloser KI-Import · Spezial-Challenge & HA',
    nav: [
      '1. Raum & Login',
      '2. KI-Import (6 Schritte)',
      '3. Fächer-Kreislauf',
      '4. Spezial-Challenge & HA',
      '5. Eltern-Zentrale',
      '6. Datenschutz & Ranking',
    ],
    heroBadge: '💡 Grundidee · Papier zuerst, Tablet als Helfer',
    heroTitle: 'Warum erst auf A4-Papier rechnen/schreiben und dann in der App prüfen?',
    heroDesc:
      'In der 3. und 4. Grundschulklasse sind saubere Handschrift (<strong>Lineatur 3/4 & Strichfolge</strong>), nachvollziehbare <strong>Rechenwege</strong> sowie <strong>Selbstorganisation (Ranzen packen)</strong> entscheidend. Reines Tippen am Bildschirm führt oft zu Flüchtigkeitsfehlern. Unser System verbindet <strong>A4-Arbeitsblätter zum Ausdrucken ➔ konzentriertes Arbeiten auf Papier ➔ Selbstkontrolle & Stempel (GENEHMIGT) ➔ abendliche Ranzen-Checkliste</strong>!',

    sec1Title: 'Teil 1: Familienraum beantragen & Geräte synchronisieren',
    sec1Sub: 'Kein kompliziertes Konto – ein Raumcode verbindet Smartphone, Tablet und Wohnzimmer-Bildschirm',
    sec1Cards: [
      {
        color: 'text-amber-300',
        title: '① Kostenlosen Raum beantragen',
        desc: 'Tippe oben rechts auf <strong>„Anmelden / Antrag“</strong>, wähle <strong>„✉️ E-Mail-Antrag“</strong> und trage E-Mail sowie Spitznamen des Kindes ein.',
      },
      {
        color: 'text-emerald-300',
        title: '② Magic-Link öffnen',
        desc: 'Nach Freigabe erhältst du per E-Mail deinen <strong>Raumcode (z. B. ACC-1234)</strong> und einen Ein-Klick-Login-Link.',
      },
      {
        color: 'text-sky-300',
        title: '③ Nahtlos auf allen Geräten',
        desc: 'Eltern nutzen das <strong>Smartphone</strong> zum Importieren & Bewerten, das Kind nutzt das <strong>iPad</strong> zum Üben & Abhaken, und im Wohnzimmer läuft das <strong>Live-Dashboard</strong>.',
      },
    ],

    sec2Title: 'Teil 2: Kostenloser „KI-Foto-Import“ in 6 einfachen Schritten',
    sec2Sub:
      'Kein eigener API-Key nötig! Nutze kostenlose KI-Apps (Gemini, ChatGPT, Doubao), um Schulbuchseiten in 30 Sek. umzuwandeln',
    sec2Badge: 'Für Chinesisch / Mathe / Deutsch / Regeln',
    steps: [
      {
        badge: 'SCHRITT 1 · Buchseite fotografieren',
        badgeColor: 'bg-rose-500/20 text-rose-300',
        icon: '📸',
        title: 'Schulbuchseite oder Arbeitsblatt abfotografieren',
        desc: 'Fotografiere die Vokabelseite aus dem Chinesisch-Buch oder ein Arbeitsblatt für Mathematik bzw. Deutsch-Diktat mit dem Smartphone.',
        mockHtml: `<div class="rounded-xl bg-white/95 text-slate-800 p-2.5 border border-slate-300 flex items-center justify-around">
          <div class="text-center"><div class="text-[9px] text-rose-600 font-bold">gǔ</div><div class="w-9 h-9 border border-red-500 flex items-center justify-center font-serif text-xl font-bold">古</div></div>
          <div class="text-center"><div class="text-[9px] text-rose-600 font-bold">jīn</div><div class="w-9 h-9 border border-red-500 flex items-center justify-center font-serif text-xl font-bold">今</div></div>
          <div class="text-center"><div class="text-[9px] text-rose-600 font-bold">chūn</div><div class="w-9 h-9 border border-red-500 flex items-center justify-center font-serif text-xl font-bold">春</div></div>
          <div class="text-[10px] text-slate-500 font-bold leading-tight">Foto oder<br>Screenshot</div>
        </div>`,
      },
      {
        badge: 'SCHRITT 2 · System-Prompt kopieren',
        badgeColor: 'bg-teal-500/20 text-teal-300',
        icon: '📋',
        title: 'Oben auf „✨ AI Import“ ➔ „Prompt kopieren“ tippen',
        desc: 'Öffne das gewünschte Fachmodul, tippe oben auf <strong>„AI Import“</strong>, wähle Klassenstufe/Thema und klicke auf <strong>„📋 Prompt kopieren“</strong>.',
        mockHtml: `<div class="rounded-xl bg-[#f4ecda] text-slate-800 p-2.5 border border-amber-300/80 space-y-1.5">
          <div class="flex items-center justify-between"><span class="text-[10px] font-extrabold text-teal-900">✨ KI-Prompt & Import</span><button type="button" data-copy-sample="Du bist ein erfahrener Grundschullehrer. Extrahiere die Inhalte aus dem Foto als JSON." class="px-2 py-0.5 rounded bg-teal-600 hover:bg-teal-700 text-white text-[10px] font-bold shadow inline-flex items-center gap-0.5 transition">${COPY_ICON_SVG}Prompt kopieren</button></div>
          <div class="bg-white/90 rounded p-1.5 text-[9px] font-mono text-slate-600 truncate">Du bist ein erfahrener Grundschullehrer...</div>
        </div>`,
      },
      {
        badge: 'SCHRITT 3 · An kostenlose KI senden',
        badgeColor: 'bg-sky-500/20 text-sky-300',
        icon: '🤖',
        title: 'Foto + Prompt in Gemini / ChatGPT / Doubao einfügen',
        desc: 'Öffne eine kostenlose KI-App auf dem Handy (<strong>Gemini, ChatGPT, Doubao</strong>), hänge das <strong>Foto aus Schritt 1</strong> an und füge den <strong>Prompt</strong> ein.',
        mockHtml: `<div class="rounded-xl bg-slate-900 p-2.5 border border-slate-700 space-y-1.5">
          <div class="flex items-center gap-2"><span class="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 text-[9px] font-bold">🖼️ Foto angehängt</span><span class="text-[9px] text-slate-400">+ Prompt senden</span></div>
          <div class="bg-slate-800 rounded-lg p-1.5 text-[9px] font-mono text-emerald-300">{"title": "Klasse 4 · Arbeitsblatt", "chars": [...]}</div>
        </div>`,
      },
      {
        badge: 'SCHRITT 4 · KI-Antwort kopieren',
        badgeColor: 'bg-indigo-500/20 text-indigo-300',
        icon: '📑',
        title: 'Unter der KI-Antwort auf „Kopieren“ tippen',
        desc: 'Sobald die KI den JSON-Code fertig geschrieben hat, tippe einfach auf das <strong>Kopieren-Symbol</strong> unter der Nachricht.',
        mockHtml: `<div class="rounded-xl bg-slate-900 p-2.5 border border-slate-700 flex items-center justify-between gap-2">
          <span class="text-[10px] text-slate-400 font-mono truncate">... "tipDe": "Oben 木 und unten 子" } ] }</span>
          <button type="button" data-copy-sample='{"title":"Klasse 4","chars":[{"char":"李","tipDe":"Oben 木 und unten 子"}]}' class="px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400 text-rose-300 text-[10px] font-extrabold inline-flex items-center shrink-0 transition">${COPY_ICON_SVG}Kopieren</button>
        </div>`,
      },
      {
        badge: 'SCHRITT 5 · JSON einfügen & importieren',
        badgeColor: 'bg-amber-500/20 text-amber-300',
        icon: '📥',
        title: 'Zurück in der App JSON einfügen & speichern',
        desc: 'Wechsle zurück in das Import-Fenster der App, füge den Text in das <strong>JSON-Feld</strong> ein und klicke auf den grünen Import-Button.',
        mockHtml: `<div class="rounded-xl bg-[#f4ecda] text-slate-800 p-2.5 border border-amber-300/80 space-y-1.5">
          <div class="bg-white rounded p-1.5 text-[9px] font-mono text-slate-700 border border-slate-200">{"title":"Neues Lernpaket","chars":[...]}</div>
          <div class="w-full py-1 rounded bg-emerald-600 text-white text-center text-[10px] font-extrabold">Importieren & A4-PDF erzeugen</div>
        </div>`,
      },
      {
        badge: 'SCHRITT 6 · A4 drucken & Stempel holen',
        badgeColor: 'bg-emerald-500/20 text-emerald-300',
        icon: '🖨️',
        title: 'Reinweißes A4-Blatt drucken & digital abstempeln',
        desc: 'Die App erzeugt sofort ein druckfertiges A4-Arbeitsblatt (ohne störende Hintergrundfarbe). Nach dem Schreiben auf Papier holt sich das Kind in der App den <strong>GENEHMIGT</strong>-Stempel!',
        mockHtml: `<div class="rounded-xl bg-white text-slate-800 p-2.5 border border-slate-300 flex items-center justify-between">
          <div class="flex items-center gap-1.5"><span class="w-8 h-8 border-2 border-red-500 rounded-lg flex items-center justify-center font-serif text-lg font-bold">古</span><div class="text-[10px] leading-tight"><div class="font-extrabold text-emerald-700">✅ Strichfolge perfekt</div><div class="text-slate-500">Punkte beim Check-in holen</div></div></div>
          <span class="px-2 py-0.5 border-2 border-rose-600 text-rose-600 font-black text-[9px] rounded -rotate-6">GENEHMIGT</span>
        </div>`,
      },
    ],

    sec3Title: 'Teil 3: Die drei Lernmodule im Alltag',
    sec3Sub: 'Speziell abgestimmt auf die 3. und 4. Klasse Grundschule',
    subjects: [
      {
        border: 'border-l-teal-400',
        titleColor: 'text-teal-300',
        title: '✍️ Chinesisch · Strichfolge & Schreibblätter',
        desc: 'Zeigt jeden einzelnen Strich rot hervorgehoben auf A4-Kästchenpapier (Mi-Zi-Ge). Auf dem Tablet prüft das System in Echtzeit die Strichreihenfolge mit deutschen & chinesischen Tipps bis zum Stempel <strong>GENEHMIGT</strong>.',
      },
      {
        border: 'border-l-sky-400',
        titleColor: 'text-sky-300',
        title: '🧮 Mathe-Abenteuer · 20-Min-Timer & Rechenkästchen',
        desc: 'Druckt zweisprachige (DE + EN) Übungsblätter mit 5-mm-Rechenkästchen. Während das Kind auf Papier rechnet, läuft ein ablenkungsfreier Fokus-Timer. Danach prüft das Kind seine Schritte über ein klassisches Ziffernfeld; die KI passt das nächste Blatt automatisch an das Tempo an.',
      },
      {
        border: 'border-l-indigo-400',
        titleColor: 'text-indigo-300',
        title: '📖 WortMeister · Abschreiben & Selbst-Diktat',
        desc: 'Erzeugt Arbeitsblätter in <strong>Lineatur 3/4</strong> (inkl. Schreibschrift SAS/VA). Im Diktat-Modus liest die App Satzzeichen (<em>Punkt, Komma</em>) und Sinnabschnitte vor, sodass Kinder völlig selbstständig üben können.',
      },
    ],

    sec4Title: 'Teil 4: Spezial-Challenge & Home Assistant Smart-Home-Kopplung',
    sec4Sub: 'Gegen vergessene Stifte & unordentliche Schulranzen – in 21–35 Tagen zur festen Routine',
    challengeIntro:
      '<strong>Wozu dient die „Spezial-Challenge“?</strong> Während normale Aufgaben dauerhaft laufen, brauchen neue Ordnungsgewohnheiten (z. B. <strong>Ranzen & Federmäppchen abends packen</strong>) ein gezieltes <strong>3–5-Wochen-Intensivtraining (21 / 28 / 35 Tage)</strong>. Es kombiniert tägliche Bonus-Punkte mit Meilenstein-Preisen (Tag 7 / 14 / 21) und ist standardmäßig deaktiviert, bis Eltern es bewusst einschalten.',
    challengeSteps: [
      {
        step: 'Schritt 1 · Aktivieren & Einrichten',
        color: 'text-orange-300',
        desc: 'Öffne die <strong>Eltern-Zentrale</strong>, gehe zu <strong>„🎒 Spezial-Challenge & Home Assistant“</strong> und tippe auf <strong>„🔒 Aus (Klicken zum Aktivieren)“</strong>. Über <strong>„🤖 KI-Setup“</strong> kann die KI zudem per Klick eine komplette Checkliste samt Meilensteinen generieren.',
      },
      {
        step: 'Schritt 2 · Abend-Checkliste abhaken',
        color: 'text-amber-300',
        desc: 'Nach Aktivierung erscheint die Challenge-Karte auf der Startseite. Abends hakt das Kind jeden Punkt ab (<em>Federmäppchen / Hausaufgabenmappe / Stundenplan / Trinkflasche</em>) und erhält sofort Bonus-Münzen & XP.',
      },
      {
        step: 'Schritt 3 · Optional: Home Assistant Button / NFC',
        color: 'text-sky-300',
        desc: 'Mit <strong>Home Assistant</strong> kannst du in der Eltern-Zentrale unter <strong>„🏠 HA-Setup“</strong> fertigen YAML-Code (inkl. Raumcode & Token) kopieren. Ein Druck auf einen Smart-Button oder das Scannen eines <strong>NFC-Tags</strong> am Schreibtisch meldet den Check-in sicher per HTTPS an die Cloud – ganz ohne Portweiterleitung!',
      },
      {
        step: 'Schritt 4 · 4-Wochen-Übergang zur Selbstständigkeit',
        color: 'text-emerald-300',
        desc: '<strong>Woche 1–2:</strong> Sprachansage + gemeinsame Kontrolle; <strong>Woche 3:</strong> Weniger Erinnerungen, eigenständiges Abhaken; <strong>Ab Woche 4:</strong> Feste Gewohnheit ohne Erinnerung & Einlösen des großen Abschluss-Preises.',
      },
    ],

    sec5Title: 'Teil 5: Eltern-Zentrale (Prüfen, Sterne & KI-Massenkonfiguration)',
    sec5Sub: 'Abends in wenigen Minuten alles überblicken – ohne ständiges Danebensitzen',
    parentCards: [
      {
        color: 'text-amber-300',
        title: '🛡️ Kindersicherung',
        desc: 'Der Zugang zur Eltern-Zentrale ist durch eine Rechen- oder Wissensaufgabe geschützt.',
      },
      {
        color: 'text-indigo-300',
        title: '🤖 KI-Massenkonfiguration',
        desc: 'Kopiere oben rechts unter „KI-Setup“ den Prompt, um Aufgaben, Wünsche, Regeln und Challenge-Checklisten in Sekunden per KI zu erstellen.',
      },
      {
        color: 'text-emerald-300',
        title: '⭐ Nachträgliche Bewertung (1–5 Sterne)',
        desc: 'Eltern sehen alle Selbstcheck-Protokolle inklusive Fehlerversuchen, vergleichen das A4-Papierblatt und vergeben 1 bis 5 Sterne.',
      },
      {
        color: 'text-pink-300',
        title: '🎁 Eigene Aufgaben & Wünsche',
        desc: 'Lege tägliche, wöchentliche (z. B. Mi & Sa Klavier) oder monatliche Aufgaben sowie individuelle Belohnungen fest.',
      },
    ],

    sec6Title: 'Teil 6: Datenschutz & faire Fach-Bestenlisten',
    sec6Sub: 'Standardmäßig rein lokal – kein Vergleich von Münzen',
    privacyList: [
      '<strong>Standardmäßig Privatmodus:</strong> Alle Bestenlisten sind ab Werk <strong>lokal</strong>. Erst wenn Eltern in der Eltern-Zentrale den Cloud-Vergleich aktivieren, nimmt das Kind teil.',
      '<strong>Voller Schutz der Privatsphäre:</strong> Es werden niemals E-Mails, Münzguthaben oder Fotos geteilt – nur Spitzname, Eltern-Sterne und gewichtete Fach-Leistungswerte.',
    ],
    ctaBtn: '🚀 Alles klar, zurück zur Startseite!',
    copiedToast: '📋 Beispiel in die Zwischenablage kopiert',
  },

  en: {
    backTxt: 'Home',
    guideTitle: '📖 Step-by-Step Parent Guide',
    guideSub: 'Quick Start · Zero-Cost AI Import · Habit Challenge & Paper Loop',
    nav: [
      '1. Family Space',
      '2. 6-Step AI Import',
      '3. 3 Subject Loops',
      '4. Habit Challenge & HA',
      '5. Parent Panel',
      '6. Privacy & Ranking',
    ],
    heroBadge: '💡 Core Philosophy · Paper First, Screen Second, Habits Forever',
    heroTitle: 'Why do we combine A4 printable worksheets with digital verification?',
    heroDesc:
      'In Grades 3 & 4, neat handwriting (<strong>stroke order / lined grids</strong>), written <strong>intermediate math steps (Rechenweg)</strong>, and <strong>self-organization (packing schoolbags)</strong> are critical. Pure screen apps encourage guessing. Our workflow connects <strong>1-Click A4 PDF Sheets ➔ Focused Offline Paper Work ➔ Fast App Verification & Approval Stamps ➔ Evening Packing Checklists</strong>!',

    sec1Title: 'Part 1: Requesting Your Family Space & Multi-Device Sync',
    sec1Sub: 'No complex accounts – one Room Code syncs phone, iPad, and living room display',
    sec1Cards: [
      {
        color: 'text-amber-300',
        title: '① Request a Free Space',
        desc: 'Tap <strong>"Login / Request Space"</strong> at the top right, switch to <strong>"✉️ Email Request"</strong>, and enter parent email + child nickname.',
      },
      {
        color: 'text-emerald-300',
        title: '② Open Magic Login Link',
        desc: 'Once approved, you will receive your <strong>Room Code (e.g. ACC-1234)</strong> and a 1-click login link via email.',
      },
      {
        color: 'text-sky-300',
        title: '③ Seamless Multi-Device',
        desc: 'Parents use their <strong>phone</strong> to import lessons & approve points; kids use an <strong>iPad</strong> for practice & checklists; a <strong>landscape display</strong> shows the live dashboard.',
      },
    ],

    sec2Title: 'Part 2: Zero-Cost "AI Photo Import" in 6 Easy Steps',
    sec2Sub:
      'No paid API key needed! Use any free AI app (Gemini, ChatGPT, Doubao) to turn textbook pages into worksheets in 30 seconds',
    sec2Badge: 'Works for Chinese / Math / German / Rules',
    steps: [
      {
        badge: 'STEP 1 · Capture Textbook Page',
        badgeColor: 'bg-rose-500/20 text-rose-300',
        icon: '📸',
        title: 'Take a photo or screenshot of the textbook/worksheet',
        desc: 'Snap a photo of your child’s Chinese character list, or a German/English math or spelling worksheet.',
        mockHtml: `<div class="rounded-xl bg-white/95 text-slate-800 p-2.5 border border-slate-300 flex items-center justify-around">
          <div class="text-center"><div class="text-[9px] text-rose-600 font-bold">gǔ</div><div class="w-9 h-9 border border-red-500 flex items-center justify-center font-serif text-xl font-bold">古</div></div>
          <div class="text-center"><div class="text-[9px] text-rose-600 font-bold">jīn</div><div class="w-9 h-9 border border-red-500 flex items-center justify-center font-serif text-xl font-bold">今</div></div>
          <div class="text-center"><div class="text-[9px] text-rose-600 font-bold">chūn</div><div class="w-9 h-9 border border-red-500 flex items-center justify-center font-serif text-xl font-bold">春</div></div>
          <div class="text-[10px] text-slate-500 font-bold leading-tight">Photo or<br>Screenshot</div>
        </div>`,
      },
      {
        badge: 'STEP 2 · Copy System Prompt',
        badgeColor: 'bg-teal-500/20 text-teal-300',
        icon: '📋',
        title: 'Tap "✨ AI Import" ➔ "Copy Prompt" in the module',
        desc: 'Open Chinese, Math, or German Diktat, tap <strong>"AI Import"</strong> at the top, select grade/theme, and click <strong>"📋 Copy Prompt"</strong>.',
        mockHtml: `<div class="rounded-xl bg-[#f4ecda] text-slate-800 p-2.5 border border-amber-300/80 space-y-1.5">
          <div class="flex items-center justify-between"><span class="text-[10px] font-extrabold text-teal-900">✨ AI Prompt & Import</span><button type="button" data-copy-sample="You are an experienced primary school teacher. Extract the lesson content from the photo as structured JSON." class="px-2 py-0.5 rounded bg-teal-600 hover:bg-teal-700 text-white text-[10px] font-bold shadow inline-flex items-center gap-0.5 transition">${COPY_ICON_SVG}Copy Prompt</button></div>
          <div class="bg-white/90 rounded p-1.5 text-[9px] font-mono text-slate-600 truncate">You are an experienced primary school teacher...</div>
        </div>`,
      },
      {
        badge: 'STEP 3 · Send to Any Free AI',
        badgeColor: 'bg-sky-500/20 text-sky-300',
        icon: '🤖',
        title: 'Paste Photo + Prompt into Gemini / ChatGPT / Doubao',
        desc: 'Open any free AI app on your phone (<strong>Gemini, ChatGPT, Doubao</strong>), attach the <strong>photo from Step 1</strong>, and paste the <strong>Prompt</strong>.',
        mockHtml: `<div class="rounded-xl bg-slate-900 p-2.5 border border-slate-700 space-y-1.5">
          <div class="flex items-center gap-2"><span class="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 text-[9px] font-bold">🖼️ Photo Attached</span><span class="text-[9px] text-slate-400">+ Paste Prompt</span></div>
          <div class="bg-slate-800 rounded-lg p-1.5 text-[9px] font-mono text-emerald-300">{"title": "Grade 4 · Worksheet", "chars": [...]}</div>
        </div>`,
      },
      {
        badge: 'STEP 4 · Copy AI JSON Output',
        badgeColor: 'bg-indigo-500/20 text-indigo-300',
        icon: '📑',
        title: 'Tap the "Copy" icon below the AI response',
        desc: 'Once the AI finishes generating the JSON block, tap the built-in <strong>Copy</strong> icon at the bottom of the message.',
        mockHtml: `<div class="rounded-xl bg-slate-900 p-2.5 border border-slate-700 flex items-center justify-between gap-2">
          <span class="text-[10px] text-slate-400 font-mono truncate">... "tipDe": "Oben 木 und unten 子" } ] }</span>
          <button type="button" data-copy-sample='{"title":"Grade 4","chars":[{"char":"李","tipDe":"Oben 木 und unten 子"}]}' class="px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400 text-rose-300 text-[10px] font-extrabold inline-flex items-center shrink-0 transition">${COPY_ICON_SVG}Copy</button>
        </div>`,
      },
      {
        badge: 'STEP 5 · Paste & Import',
        badgeColor: 'bg-amber-500/20 text-amber-300',
        icon: '📥',
        title: 'Return to this app, paste JSON, and import',
        desc: 'Switch back to the Import modal, paste the code into the <strong>JSON input box</strong>, and tap the green import button.',
        mockHtml: `<div class="rounded-xl bg-[#f4ecda] text-slate-800 p-2.5 border border-amber-300/80 space-y-1.5">
          <div class="bg-white rounded p-1.5 text-[9px] font-mono text-slate-700 border border-slate-200">{"title":"New Lesson","chars":[...]}</div>
          <div class="w-full py-1 rounded bg-emerald-600 text-white text-center text-[10px] font-extrabold">Import & Build A4 PDF</div>
        </div>`,
      },
      {
        badge: 'STEP 6 · Print A4 & Earn Stamps',
        badgeColor: 'bg-emerald-500/20 text-emerald-300',
        icon: '🖨️',
        title: 'Print clean white A4 sheets & earn approval stamps',
        desc: 'Generates crisp white A4 worksheets (no tinted background). After practicing on paper, kids complete interactive verification to earn <strong>GENEHMIGT</strong> stamps!',
        mockHtml: `<div class="rounded-xl bg-white text-slate-800 p-2.5 border border-slate-300 flex items-center justify-between">
          <div class="flex items-center gap-1.5"><span class="w-8 h-8 border-2 border-red-500 rounded-lg flex items-center justify-center font-serif text-lg font-bold">古</span><div class="text-[10px] leading-tight"><div class="font-extrabold text-emerald-700">✅ Stroke Order Verified</div><div class="text-slate-500">Claim points in Check-in</div></div></div>
          <span class="px-2 py-0.5 border-2 border-rose-600 text-rose-600 font-black text-[9px] rounded -rotate-6">GENEHMIGT</span>
        </div>`,
      },
    ],

    sec3Title: 'Part 3: The Three Subject Learning Loops',
    sec3Sub: 'Tailored for Grade 3 & 4 elementary school requirements',
    subjects: [
      {
        border: 'border-l-teal-400',
        titleColor: 'text-teal-300',
        title: '✍️ Chinese Adventure · Stroke Order & Practice Sheets',
        desc: 'Breaks down every character stroke-by-stroke (red highlight) on A4 Mi-Zi-Ge grids. On the tablet, kids trace with real-time stroke validation and bilingual tips until earning the <strong>GENEHMIGT</strong> stamp.',
      },
      {
        border: 'border-l-sky-400',
        titleColor: 'text-sky-300',
        title: '🧮 Math Adventure · 20-Min Focus Timer & 5mm Grid PDF',
        desc: 'Prints bilingual (DE + EN) worksheets with standard 5mm math grids. A distraction-free timer tracks paper work; afterwards, kids self-verify steps & results with a standard 9-key numpad, while AI scales the next sheet based on completion time.',
      },
      {
        border: 'border-l-indigo-400',
        titleColor: 'text-indigo-300',
        title: '📖 WortMeister · German Handwriting & Self-Dictation',
        desc: 'Creates <strong>Lineatur 3/4</strong> sheets (including German cursive SAS/VA). During dictation, punctuation and phrase chunks are spoken aloud so kids can practice and self-check independently.',
      },
    ],

    sec4Title: 'Part 4: Special Habit Challenge & Home Assistant Integration',
    sec4Sub: 'Cure forgotten stationery & messy backpacks – build automatic evening routines in 21–35 days',
    challengeIntro:
      '<strong>Why a dedicated "Special Challenge"?</strong> While regular tasks maintain daily routines, overcoming weak habits (like <strong>packing schoolbags & pencil cases before bed</strong>) benefits from a focused <strong>3–5 week sprint (21 / 28 / 35 days)</strong>. It pairs daily bonus points with tiered milestone prizes (Day 7 / 14 / 21) and stays hidden by default until enabled by parents.',
    challengeSteps: [
      {
        step: 'Step 1 · Enable & Configure',
        color: 'text-orange-300',
        desc: 'Open the <strong>Parent Panel</strong>, scroll to <strong>"🎒 Special Challenge & Home Assistant"</strong>, and toggle it ON. You can also use <strong>"🤖 AI Bulk Setup"</strong> at the top to generate a bilingual checklist & milestone rewards in seconds.',
      },
      {
        step: 'Step 2 · Visual Evening Checklist',
        color: 'text-amber-300',
        desc: 'Once enabled, a progress banner appears on the home screen. Every evening, kids tap through their checklist (<em>Pencil case / Homework folder / Timetable books / Water bottle</em>) and claim instant bonus coins & XP.',
      },
      {
        step: 'Step 3 · Optional: Home Assistant Button / NFC',
        color: 'text-sky-300',
        desc: 'If you run <strong>Home Assistant</strong>, tap <strong>"🏠 HA Setup"</strong> in the Parent Panel to copy ready-to-use YAML (with your Room Code & Token prefilled). Pressing a smart desk button or scanning an <strong>NFC tag</strong> triggers an outbound HTTPS call—zero port-forwarding required!',
      },
      {
        step: 'Step 4 · 4-Week Autonomy Graduation',
        color: 'text-emerald-300',
        desc: '<strong>Weeks 1–2:</strong> Smart speaker reminders + parent co-check; <strong>Week 3:</strong> Fewer reminders, child self-checks; <strong>Week 4+:</strong> Automatic muscle memory & claiming the Day-21 grand prize.',
      },
    ],

    sec5Title: 'Part 5: Parent Control Panel (Approvals, Stars & AI Bulk Setup)',
    sec5Sub: 'Review everything in just a few minutes in the evening',
    parentCards: [
      {
        color: 'text-amber-300',
        title: '🛡️ Parent Safety Gate',
        desc: 'Protected by a quick math or riddle challenge so kids cannot alter balances or rules.',
      },
      {
        color: 'text-indigo-300',
        title: '🤖 AI Bulk Configuration',
        desc: 'Copy the universal prompt under "AI Bulk Setup" to generate bilingual tasks, rewards, rules, and challenge checklists in one shot.',
      },
      {
        color: 'text-emerald-300',
        title: '⭐ Delayed Review & 1–5 Star Rating',
        desc: 'Inspect detailed self-check logs (mistakes & chosen steps), compare against the physical A4 paper, and award 1–5 stars.',
      },
      {
        color: 'text-pink-300',
        title: '🎁 Custom Tasks & Wishlist',
        desc: 'Schedule daily, weekly (e.g. Wed/Sat piano), or monthly tasks and customize rewards.',
      },
    ],

    sec6Title: 'Part 6: Child Privacy & Fair Subject Leaderboards',
    sec6Sub: 'Local-first by default – never compares coins or personal info',
    privacyList: [
      '<strong>Local Private Mode by Default:</strong> All leaderboards stay <strong>local-only</strong> unless a parent explicitly enables cloud comparison in the Parent Panel.',
      '<strong>Zero Privacy Leaks:</strong> Emails, coin balances, and photos are never shared—only nickname, parent star totals, and weighted subject efficiency scores.',
    ],
    ctaBtn: '🚀 Got it! Back to Home & Start Exploring',
    copiedToast: '📋 Sample copied to clipboard',
  },
};

let currentLang: TriLangCode = 'zh';

function byId<T extends HTMLElement = HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

function setText(id: string, text: string): void {
  const el = byId(id);
  if (el) el.textContent = text;
}

function setGuideLang(lang: TriLangCode): void {
  currentLang = GUIDE_CONTENT[lang] ? lang : 'zh';
  document.documentElement.lang =
    currentLang === 'zh' ? 'zh-CN' : currentLang === 'de' ? 'de' : 'en';
  renderGuide();
}

function renderGuide(): void {
  const c = GUIDE_CONTENT[currentLang];
  (['zh', 'de', 'en'] as const).forEach((code) => {
    const btn = byId(`lang-btn-${code}`);
    if (!btn) return;
    btn.className =
      code === currentLang
        ? 'px-2 py-1 rounded-lg text-[11px] font-black bg-sky-500 text-slate-950 transition'
        : 'px-2 py-1 rounded-lg text-[11px] font-bold text-slate-300 hover:text-white transition';
  });

  setText('ui-back-txt', c.backTxt);
  setText('ui-guide-title', c.guideTitle);
  setText('ui-guide-sub', c.guideSub);
  c.nav.forEach((label, i) => {
    setText(`nav-${i + 1}`, label);
  });

  const body = byId('guide-dynamic-body');
  if (!body) return;

  body.innerHTML = `
    <!-- 核心理念 -->
    <section class="glass-card rounded-3xl p-4 sm:p-5 border-amber-400/40 bg-gradient-to-br from-amber-500/15 via-indigo-500/10 to-teal-500/15 space-y-2.5">
      <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-400/20 text-amber-300 text-[11px] font-extrabold">
        <span>${c.heroBadge}</span>
      </div>
      <h2 class="text-base sm:text-lg font-black text-white leading-snug">${c.heroTitle}</h2>
      <p class="text-xs sm:text-sm text-slate-300 leading-relaxed">${c.heroDesc}</p>
    </section>

    <!-- 第 1 章 -->
    <section id="sec-start" class="glass-card rounded-3xl p-4 sm:p-5 space-y-3.5">
      <div class="flex items-center gap-2 border-b border-white/10 pb-2.5">
        <span class="w-7 h-7 rounded-xl bg-amber-500 text-slate-950 font-black text-sm flex items-center justify-center shrink-0">1</span>
        <div>
          <h3 class="font-extrabold text-sm sm:text-base text-amber-300">${c.sec1Title}</h3>
          <p class="text-[11px] text-slate-400">${c.sec1Sub}</p>
        </div>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
        ${c.sec1Cards
          .map(
            (card) => `
          <div class="pill-surface rounded-2xl p-3 space-y-1.5">
            <div class="font-extrabold ${card.color}">${card.title}</div>
            <p class="text-slate-300 leading-relaxed">${card.desc}</p>
          </div>
        `
          )
          .join('')}
      </div>
    </section>

    <!-- 第 2 章：六步图文法 -->
    <section id="sec-ai-flow" class="glass-card rounded-3xl p-4 sm:p-5 space-y-4 border-teal-400/40">
      <div class="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5 flex-wrap">
        <div class="flex items-center gap-2">
          <span class="w-7 h-7 rounded-xl bg-teal-400 text-slate-950 font-black text-sm flex items-center justify-center shrink-0">2</span>
          <div>
            <h3 class="font-extrabold text-sm sm:text-base text-teal-300">${c.sec2Title}</h3>
            <p class="text-[11px] text-slate-400">${c.sec2Sub}</p>
          </div>
        </div>
        <span class="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold">${c.sec2Badge}</span>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        ${c.steps
          .map(
            (st) => `
          <div class="pill-surface rounded-2xl p-3.5 space-y-2 border border-white/10 flex flex-col justify-between">
            <div class="space-y-2">
              <div class="flex items-center justify-between">
                <span class="px-2 py-0.5 rounded-md ${st.badgeColor} font-black text-[11px]">${st.badge}</span>
                <span class="text-base">${st.icon}</span>
              </div>
              <div class="font-extrabold text-white">${st.title}</div>
              <p class="text-slate-300 leading-relaxed">${st.desc}</p>
            </div>
            <div class="pt-1">${st.mockHtml}</div>
          </div>
        `
          )
          .join('')}
      </div>
    </section>

    <!-- 第 3 章：三科闭环 -->
    <section id="sec-subjects" class="glass-card rounded-3xl p-4 sm:p-5 space-y-3">
      <div class="flex items-center gap-2 border-b border-white/10 pb-2.5">
        <span class="w-7 h-7 rounded-xl bg-sky-400 text-slate-950 font-black text-sm flex items-center justify-center shrink-0">3</span>
        <div>
          <h3 class="font-extrabold text-sm sm:text-base text-sky-300">${c.sec3Title}</h3>
          <p class="text-[11px] text-slate-400">${c.sec3Sub}</p>
        </div>
      </div>
      <div class="space-y-2.5 text-xs">
        ${c.subjects
          .map(
            (sub) => `
          <div class="pill-surface rounded-2xl p-3.5 border-l-4 ${sub.border} space-y-1">
            <div class="font-extrabold text-sm ${sub.titleColor}">${sub.title}</div>
            <p class="text-slate-300 leading-relaxed">${sub.desc}</p>
          </div>
        `
          )
          .join('')}
      </div>
    </section>

    <!-- 第 4 章：限时习惯特训营 & Home Assistant 手把手教程 -->
    <section id="sec-challenge" class="glass-card rounded-3xl p-4 sm:p-5 space-y-3.5 border-orange-400/40 bg-gradient-to-br from-orange-500/10 via-transparent to-sky-500/10">
      <div class="flex items-center gap-2 border-b border-white/10 pb-2.5">
        <span class="w-7 h-7 rounded-xl bg-orange-400 text-slate-950 font-black text-sm flex items-center justify-center shrink-0">4</span>
        <div>
          <h3 class="font-extrabold text-sm sm:text-base text-orange-300">${c.sec4Title}</h3>
          <p class="text-[11px] text-slate-400">${c.sec4Sub}</p>
        </div>
      </div>

      <div class="pill-surface rounded-2xl p-3.5 border border-orange-400/30 text-xs text-slate-200 leading-relaxed">
        ${c.challengeIntro}
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
        ${c.challengeSteps
          .map(
            (cs) => `
          <div class="pill-surface rounded-2xl p-3.5 space-y-1.5 border border-white/10">
            <div class="font-extrabold ${cs.color}">${cs.step}</div>
            <p class="text-slate-300 leading-relaxed">${cs.desc}</p>
          </div>
        `
          )
          .join('')}
      </div>
    </section>

    <!-- 第 5 章：家长管理台 -->
    <section id="sec-parent" class="glass-card rounded-3xl p-4 sm:p-5 space-y-3 border-rose-400/35">
      <div class="flex items-center gap-2 border-b border-white/10 pb-2.5">
        <span class="w-7 h-7 rounded-xl bg-rose-400 text-slate-950 font-black text-sm flex items-center justify-center shrink-0">5</span>
        <div>
          <h3 class="font-extrabold text-sm sm:text-base text-rose-300">${c.sec5Title}</h3>
          <p class="text-[11px] text-slate-400">${c.sec5Sub}</p>
        </div>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
        ${c.parentCards
          .map(
            (pc) => `
          <div class="pill-surface rounded-2xl p-3 space-y-1">
            <div class="font-extrabold ${pc.color}">${pc.title}</div>
            <p class="text-slate-300 leading-relaxed">${pc.desc}</p>
          </div>
        `
          )
          .join('')}
      </div>
    </section>

    <!-- 第 6 章：隐私与榜单 -->
    <section id="sec-privacy" class="glass-card rounded-3xl p-4 sm:p-5 space-y-2.5 border-indigo-400/35">
      <div class="flex items-center gap-2 border-b border-white/10 pb-2.5">
        <span class="w-7 h-7 rounded-xl bg-indigo-400 text-slate-950 font-black text-sm flex items-center justify-center shrink-0">6</span>
        <div>
          <h3 class="font-extrabold text-sm sm:text-base text-indigo-300">${c.sec6Title}</h3>
          <p class="text-[11px] text-slate-400">${c.sec6Sub}</p>
        </div>
      </div>
      <ul class="space-y-1.5 text-xs text-slate-300 leading-relaxed list-disc pl-4">
        ${c.privacyList.map((li) => `<li>${li}</li>`).join('')}
      </ul>
      <div class="pt-2 flex items-center justify-center">
        <a href="/index.html" class="px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-xs sm:text-sm shadow-lg hover:brightness-105 transition">
          ${c.ctaBtn}
        </a>
      </div>
    </section>
  `;
}

function wireEvents(): void {
  byId('lang-btn-zh')?.addEventListener('click', () => setGuideLang('zh'));
  byId('lang-btn-de')?.addEventListener('click', () => setGuideLang('de'));
  byId('lang-btn-en')?.addEventListener('click', () => setGuideLang('en'));

  byId('guide-dynamic-body')?.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-copy-sample]');
    if (!btn?.dataset.copySample) return;
    const text = btn.dataset.copySample;
    void navigator.clipboard
      ?.writeText(text)
      .then(() => {
        showToast(GUIDE_CONTENT[currentLang].copiedToast, 'success');
      })
      .catch(() => {
        showToast(GUIDE_CONTENT[currentLang].copiedToast, 'info');
      });
  });
}

window.addEventListener('DOMContentLoaded', () => {
  wireEvents();

  void (async () => {
    let detectedLang: TriLangCode = 'zh';
    const st = await GrowthCore.pullMainState();
    if (st) {
      if (st.theme) {
        const theme = GrowthThemes.get(st.theme);
        document.body.className = `${theme.bodyClass || ''} accompanying-shell pb-20`;
      }
      if (st.lang === 'zh' || st.lang === 'de') {
        detectedLang = st.lang;
      }
    }
    setGuideLang(detectedLang);
  })();
});

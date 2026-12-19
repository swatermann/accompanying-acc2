# Accompanying v2 · 家庭成长与互动学习系统

<p align="center">
  <a href="#中文说明">中文</a> ·
  <a href="#deutsche-dokumentation">Deutsch</a> ·
  <a href="#english-documentation">English</a>
</p>

> 基于 **Cloudflare Workers + Static Assets + Workers KV** 构建的家庭习惯打卡、积分激励、倒计时看板与互动学习工作坊（德语听写 / 中文汉字笔顺 / 自适应数学），全面采用 **AI 提示词 + JSON 导入导出**，零服务端 AI API 费用。

---

<a id="中文说明"></a>
## 中文说明

### 1. 系统简介
**Accompanying v2** 是一套专为双语家庭（中/德）设计的轻量级全栈成长陪伴系统，支持手机、平板与大屏看板多端同步（PWA 可安装至主屏幕），包含日常任务打卡、经验值与金币激励、家长后台管理、多学科互动练习与 A4 纸质练习单打印导出。

### 2. 核心功能模块

| 页面路径 | 模块名称 | 功能说明 |
| :--- | :--- | :--- |
| `/index.html` | 家庭主控台 | 多模块入口、房间绑定/登录、主题切换与云端同步状态 |
| `/checkin.html` | 每日打卡中心 | 日常任务打卡、星币/经验值结算、奖励兑换与规则记录 |
| `/parent.html` | 家长管理后台 | 任务/奖励/规则配置、AI 提示词生成家庭方案 JSON、历史快照备份与恢复、Home Assistant 联动配置 |
| `/dashboard.html` | 实时成长看板 | 适合平板/电视常驻展示的家庭进度与目标看板 |
| `/challenge.html` | 特训营挑战 | 阶段性专项挑战目标与连续打卡追踪 |
| `/countdown.html` | 倒计时专注钟 | 学习/作业可视化倒计时与番茄专注辅助 |
| `/diktat.html` | 德语听写工作坊 | 德语短文朗读（TTS）、名词/拼写规则高亮、听写模式、A4 练习纸 PDF 打印、AI 提示词 JSON 导入 |
| `/chinese_adventure_diktat.html` | 中文识字与笔顺 | 汉字笔顺动画与描红（`hanzi-writer`）、生字本、每日听写批次、AI 提示词 JSON 导入 |
| `/math_adventure.html` | 自适应数学冒险 | 分级口算/应用题训练、错题巩固、练习纸打印、AI 提示词 JSON 导入 |
| `/guide.html` | 使用指南 | 面向家长与孩子的图文上手指南（支持中/德/英三语切换） |
| `/migrate.html` | 数据迁移工具 | 将旧空间/旧版本数据迁移至新家庭房间 |

### 3. 零 API 成本：AI 提示词 + JSON 工作流
系统**不依赖任何服务端付费 AI API（无需配置 `GEMINI_API_KEY`）**。德语听写、中文识字、数学练习与家长方案均内置标准化提示词：
1. 在对应模块的「导入」弹窗中点击 **「复制提示词」**；
2. 打开任意免费 AI 工具（ChatGPT、Gemini、豆包、Kimi 等），上传练习册照片或输入需求并发送提示词；
3. 将 AI 返回的 JSON 粘贴回导入框，点击解析即可自动同步至云端 KV。

### 4. 技术架构
- **前端**：Vite 6 + 严格模式 TypeScript + Tailwind CSS v4 + `hanzi-writer` + PWA Service Worker
- **后端**：Cloudflare Worker（`functions/worker.ts` 统一路由 `functions/api/**`），包含全局 CORS/错误处理、常量时间密钥校验、XSS 转义审批页及边缘缓存 TTS 代理
- **存储**：Cloudflare Workers KV（绑定名 `ACCOMPANYING_KV`）

### 5. Cloudflare Workers 部署指南
1. **创建 KV 命名空间**：在 Cloudflare Dashboard → **Storage & Databases → KV** 新建命名空间（例如 `accompanying-acc2-kv`）。
2. **连接 GitHub 仓库**：在 **Workers & Pages → Create → Import a repository** 中选择本仓库：
   - **Build command**：`npm run build`
   - **Deploy command**：`npx wrangler deploy`
3. **绑定 KV**：在 **Worker → Settings → Bindings → Add → KV namespace** 中添加：
   - Variable name：`ACCOMPANYING_KV`
   - KV namespace：选择新建的命名空间
4. **配置机密环境变量（Secrets）**：在 **Worker → Settings → Variables and Secrets** 中添加（设为 Secret）：
   - `ADMIN_SECRET`：管理员后台 `/api/admin` 登录密钥
   - `ADMIN_EMAIL`：接收新家庭空间申请通知的管理员邮箱
   - `RESEND_API_KEY`：Resend 邮件服务 API Key
   - `SENDER_EMAIL`：已验证发件人，例如 `Accompanying <noreply@acc2.hushome.de>`
5. **绑定自定义域名**：在 **Worker → Settings → Domains & Routes → Add → Custom domain** 中添加 `acc2.hushome.de`。

### 6. 本地开发与验证
```bash
cp .dev.vars.example .dev.vars
npm install
npm run typecheck
npm run typecheck:functions
npm run build
npm run dev:worker
```

---

<a id="deutsche-dokumentation"></a>
## Deutsche Dokumentation

### 1. Überblick
**Accompanying v2** ist eine leichtgewichtige Full-Stack-Plattform für zweisprachige Familien (Deutsch / Chinesisch) auf Basis von **Cloudflare Workers + Static Assets + Workers KV**. Sie vereint tägliche Gewohnheits-Check-ins, Belohnungssystem, Fokus-Countdown, Live-Dashboard sowie interaktive Lernwerkstätten (Deutsch-Diktat, Chinesisch-Strichfolge, Adaptives Rechnen) inklusive A4-Druckvorlagen und PWA-Unterstützung.

### 2. Kernmodule

| Route | Modul | Beschreibung |
| :--- | :--- | :--- |
| `/index.html` | Startseite / Hub | Modulübersicht, Raum-Anmeldung, Theme-Auswahl & Cloud-Sync-Status |
| `/checkin.html` | Täglicher Check-in | Aufgaben abhaken, Münzen/XP sammeln, Belohnungen einlösen |
| `/parent.html` | Eltern-Bereich | Aufgaben, Belohnungen & Regeln verwalten, KI-Prompt-Import, Cloud-Backups & Home-Assistant-Webhook |
| `/dashboard.html` | Live-Wallboard | Übersichtliche Statusanzeige für Tablet oder Monitor |
| `/challenge.html` | Spezial-Challenge | Zeitlich begrenzte Lern- und Gewohnheits-Challenges |
| `/countdown.html` | Fokus-Timer | Visueller Lern- und Hausaufgaben-Countdown |
| `/diktat.html` | Deutsch-Diktat | Vorlesefunktion (TTS), Nomen-/Regel-Hervorhebung, Diktat-Modus, A4-PDF-Export & KI-JSON-Import |
| `/chinese_adventure_diktat.html` | Hanzi & Strichfolge | Interaktive Strichfolge (`hanzi-writer`), Wortschatz, tägliche Übungsrunden & KI-JSON-Import |
| `/math_adventure.html` | Mathe-Abenteuer | Adaptives Rechnen, Fehler-Wiederholung, Arbeitsblatt-Druck & KI-JSON-Import |
| `/guide.html` | Anleitung | Schritt-für-Schritt-Hilfe für Eltern & Kinder (ZH / DE / EN) |
| `/migrate.html` | Daten-Migration | Übertragung bestehender Daten in einen neuen Familienraum |

### 3. Zero-API-Kosten: KI-Prompt + JSON-Workflow
Das System benötigt **keinen kostenpflichtigen KI-API-Key auf dem Server** (kein `GEMINI_API_KEY` erforderlich). Alle Lernmodule und der Eltern-Bereich nutzen einen einheitlichen Prompt-Workflow:
1. Im Import-Dialog auf **„Prompt kopieren“** klicken.
2. Eine kostenlose KI-App (ChatGPT, Gemini, Doubao, Kimi usw.) öffnen, Foto der Arbeitsblattseite oder Text samt Prompt senden.
3. Das erzeugte JSON-Ergebnis in das Eingabefeld einfügen — fertig, inklusive automatischer Synchronisation in Cloudflare KV.

### 4. Architektur
- **Frontend**: Vite 6 + Strict TypeScript + Tailwind CSS v4 + `hanzi-writer` + PWA Service Worker
- **Backend**: Cloudflare Worker (`functions/worker.ts` + `functions/api/**`) mit zentralem CORS-/Fehler-Handling, Constant-Time-Secret-Prüfung, XSS-geschützter Admin-Oberfläche und Edge-gecachtem TTS-Proxy
- **Speicher**: Cloudflare Workers KV (`ACCOMPANYING_KV`)

### 5. Deployment auf Cloudflare Workers
1. **KV-Namespace anlegen**: Im Cloudflare Dashboard unter **Storage & Databases → KV** einen neuen Namespace erstellen (z. B. `accompanying-acc2-kv`).
2. **GitHub-Repository verbinden**: Unter **Workers & Pages → Create → Import a repository**:
   - **Build command**: `npm run build`
   - **Deploy command**: `npx wrangler deploy`
3. **KV-Binding hinzufügen**: Unter **Worker → Settings → Bindings → Add → KV namespace**:
   - Variable name: `ACCOMPANYING_KV`
   - KV namespace: den neu erstellten Namespace auswählen
4. **Secrets konfigurieren**: Unter **Worker → Settings → Variables and Secrets** (als Secret speichern):
   - `ADMIN_SECRET`: Passwort für `/api/admin`
   - `ADMIN_EMAIL`: E-Mail-Adresse für neue Raum-Anfragen
   - `RESEND_API_KEY`: API-Schlüssel für den E-Mail-Versand über Resend
   - `SENDER_EMAIL`: Verifizierter Absender, z. B. `Accompanying <noreply@acc2.hushome.de>`
5. **Custom Domain einrichten**: Unter **Worker → Settings → Domains & Routes → Add → Custom domain** z. B. `acc2.hushome.de` hinzufügen.

### 6. Lokale Entwicklung
```bash
cp .dev.vars.example .dev.vars
npm install
npm run typecheck
npm run typecheck:functions
npm run build
npm run dev:worker
```

---

<a id="english-documentation"></a>
## English Documentation

### 1. Overview
**Accompanying v2** is a lightweight full-stack family growth and bilingual learning platform (Chinese / German) built natively for **Cloudflare Workers + Static Assets + Workers KV**. It combines daily habit check-ins, coin/XP rewards, focus timers, a live wallboard, and interactive learning workshops (German Diktat, Chinese Hanzi Stroke Order, Adaptive Math) with A4 worksheet PDF printing and installable PWA support.

### 2. Core Modules

| Route | Module | Description |
| :--- | :--- | :--- |
| `/index.html` | Home Hub | Module launcher, room login/binding, themes, and cloud sync status |
| `/checkin.html` | Daily Check-in | Habit checklist, coins/XP rewards, reward redemption, and rules |
| `/parent.html` | Parent Portal | Manage tasks/rewards/rules, AI prompt JSON import, cloud snapshot backups, and Home Assistant webhook |
| `/dashboard.html` | Live Wallboard | Always-on progress display for tablets or wall screens |
| `/challenge.html` | Special Challenge | Focused goal-based challenge tracking |
| `/countdown.html` | Focus Countdown | Visual study/homework countdown timer |
| `/diktat.html` | German Diktat | TTS playback, noun/spelling rule highlights, dictation mode, A4 PDF print, and AI JSON import |
| `/chinese_adventure_diktat.html` | Chinese Hanzi | Stroke-order animation & tracing (`hanzi-writer`), vocab decks, daily batches, and AI JSON import |
| `/math_adventure.html` | Adaptive Math | Tiered arithmetic & word problems, mistake review, printable sheets, and AI JSON import |
| `/guide.html` | User Guide | Step-by-step guide for parents and kids (ZH / DE / EN) |
| `/migrate.html` | Data Migration | Migrate legacy room data into a new family space |

### 3. Zero-API Cost: AI Prompt + JSON Workflow
No server-side paid AI API keys are required (no `GEMINI_API_KEY`). Every learning workshop and the Parent Portal follow a unified prompt-based workflow:
1. Click **Copy Prompt** inside the module's import dialog.
2. Paste the prompt (along with a textbook photo or custom requirements) into any free AI app (ChatGPT, Gemini, Doubao, Kimi, etc.).
3. Paste the generated JSON back into the import box to parse and sync automatically to Cloudflare KV.

### 4. Architecture
- **Frontend**: Vite 6 + Strict TypeScript + Tailwind CSS v4 + `hanzi-writer` + PWA Service Worker
- **Backend**: Cloudflare Worker (`functions/worker.ts` routing `functions/api/**`) with global CORS/error handling, constant-time secret verification, XSS-escaped admin approval UI, and edge-cached TTS proxy
- **Storage**: Cloudflare Workers KV (`ACCOMPANYING_KV`)

### 5. API Endpoints
- `GET / POST /api/sync` — Main family state sync
- `GET / POST /api/sync/history` — Snapshot backup list, manual backup, and restore
- `GET / POST /api/module` — Per-module cloud storage (Diktat / Chinese / Math)
- `GET / POST /api/leaderboard` — Learning leaderboard sync
- `GET /api/tts` — Edge-cached Text-to-Speech proxy
- `POST /api/auth/request`, `GET /api/auth/approve`, `GET /api/auth/verify` — Room approval & authentication
- `GET / POST /api/admin` — Admin approval portal
- `POST /api/ha/action` — Home Assistant webhook integration

### 6. Cloudflare Workers Deployment
1. **Create a KV Namespace**: In **Cloudflare Dashboard → Storage & Databases → KV**, create a new namespace (e.g. `accompanying-acc2-kv`).
2. **Connect GitHub Repository**: In **Workers & Pages → Create → Import a repository**:
   - **Build command**: `npm run build`
   - **Deploy command**: `npx wrangler deploy`
3. **Bind KV**: In **Worker → Settings → Bindings → Add → KV namespace**:
   - Variable name: `ACCOMPANYING_KV`
   - KV namespace: select your newly created namespace
4. **Configure Secrets**: In **Worker → Settings → Variables and Secrets** (mark as Secret):
   - `ADMIN_SECRET`: Strong random admin password for `/api/admin`
   - `ADMIN_EMAIL`: Admin email receiving new room approval requests
   - `RESEND_API_KEY`: Resend API key for room approval emails
   - `SENDER_EMAIL`: Verified sender, e.g. `Accompanying <noreply@acc2.hushome.de>`
5. **Bind Custom Domain**: In **Worker → Settings → Domains & Routes → Add → Custom domain**, add `acc2.hushome.de`.

### 7. Local Development
```bash
cp .dev.vars.example .dev.vars
npm install
npm run typecheck
npm run typecheck:functions
npm run build
npm run dev:worker
```

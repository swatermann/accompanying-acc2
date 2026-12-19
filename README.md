# Accompanying v2 (Cloudflare Pages)

Bilingual (ZH / DE) family growth, daily habit check-in, countdown, live wallboard, and interactive learning workshops (German Diktat, Chinese Hanzi Stroke Order, Adaptive Math), redesigned natively for **Cloudflare Pages + Pages Functions + KV**.

## Architecture

- **Frontend**: Vite 6 + Strict TypeScript + Precompiled Tailwind CSS v4 (11 optimized multi-page entries + shared `core-runtime` / `core-themes` chunks + bundled `hanzi-writer` + PWA Service Worker)
- **Backend**: Cloudflare Pages Functions (`functions/api/**`) with global CORS/error middleware, constant-time secret verification, XSS-escaped admin approval UI, and edge-cached TTS proxy
- **Storage**: Cloudflare Workers KV (`ACCOMPANYING_KV` binding) — brand-new isolated KV namespace for `acc2.hushome.de`

## Cloudflare Pages Deployment (`acc2.hushome.de` + New KV)

### 1. Create a Brand-New KV Namespace
In **Cloudflare Dashboard → Storage & Databases → KV**:
1. Create a new namespace, e.g. `accompanying-acc2-kv` (do **not** reuse any old namespace).

### 2. Connect GitHub Repository to Cloudflare Pages
In **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**:
1. Select your GitHub repository.
2. Project name: `accompanying-acc2`
3. Build settings:
   - **Production branch**: `main`
   - **Framework preset**: `Vite` (or None)
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
   - **Node version**: `22` (optional env var `NODE_VERSION=22`)

### 3. Bind the New KV Namespace
In **Pages Project → Settings → Bindings → Add → KV namespace**:
- **Variable name**: `ACCOMPANYING_KV`
- **KV namespace**: select your newly created `accompanying-acc2-kv` (apply to both Production and Preview or create a separate preview KV).

### 4. Configure Secrets (Environment Variables)
In **Pages Project → Settings → Variables and Secrets** (mark keys as Encrypted / Secret):
- `ADMIN_SECRET`: Strong random admin password for `/api/admin`
- `ADMIN_EMAIL`: Admin email receiving new room approval requests
- `RESEND_API_KEY`: Resend API key for room approval emails
- `SENDER_EMAIL`: Verified sender, e.g. `Accompanying <noreply@acc2.hushome.de>`
- `GEMINI_API_KEY`: Google Gemini API key for `/api/ocr`
- `GEMINI_MODEL` *(optional)*: defaults to `gemini-3-flash-preview`

### 5. Bind Custom Domain `acc2.hushome.de`
In **Pages Project → Custom domains → Set up a custom domain**:
1. Enter `acc2.hushome.de`.
2. Confirm the automatic CNAME DNS record (`acc2` → `accompanying-acc2.pages.dev`) in your `hushome.de` DNS zone.

## Local Development

```bash
cp .dev.vars.example .dev.vars
npm install
npm run typecheck
npm run typecheck:functions
npm run build
```

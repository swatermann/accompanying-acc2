# Accompanying v2 (Cloudflare Workers + Static Assets)

Bilingual (ZH / DE) family growth, daily habit check-in, countdown, live wallboard, and interactive learning workshops (German Diktat, Chinese Hanzi Stroke Order, Adaptive Math), redesigned natively for **Cloudflare Workers + Static Assets + KV**.

## Architecture

- **Frontend**: Vite 6 + Strict TypeScript + Precompiled Tailwind CSS v4 (11 optimized multi-page entries + shared `core-runtime` / `core-themes` chunks + bundled `hanzi-writer` + PWA Service Worker)
- **Backend**: Cloudflare Worker (`functions/worker.ts` + `functions/api/**`) with global CORS/error handling, constant-time secret verification, XSS-escaped admin approval UI, and edge-cached TTS proxy
- **AI Content Import**: Pure AI Prompt + JSON import/export across all learning modules (zero API key / zero token cost on server)
- **Storage**: Cloudflare Workers KV (`ACCOMPANYING_KV` binding) — brand-new isolated KV namespace for `acc2.hushome.de`

## Cloudflare Workers Deployment (`acc2.hushome.de` + New KV)

### 1. Create a Brand-New KV Namespace
In **Cloudflare Dashboard → Storage & Databases → KV**:
1. Create a new namespace, e.g. `accompanying-acc2-kv` (do **not** reuse any old namespace).

### 2. Connect GitHub Repository to Cloudflare Workers
In **Cloudflare Dashboard → Workers & Pages → Create → Import a repository**:
1. Select your GitHub repository.
2. Project name: `accompanying-acc2`
3. Build settings:
   - **Root directory**: `v2`
   - **Build command**: `npm run build`
   - **Deploy command**: `npx wrangler deploy`

### 3. Bind the New KV Namespace
In **Worker → Settings → Bindings → Add → KV namespace**:
- **Variable name**: `ACCOMPANYING_KV`
- **KV namespace**: select your newly created `accompanying-acc2-kv`.

### 4. Configure Secrets (Environment Variables)
In **Worker → Settings → Variables and Secrets** (mark keys as Encrypted / Secret):
- `ADMIN_SECRET`: Strong random admin password for `/api/admin`
- `ADMIN_EMAIL`: Admin email receiving new room approval requests
- `RESEND_API_KEY`: Resend API key for room approval emails
- `SENDER_EMAIL`: Verified sender, e.g. `Accompanying <noreply@acc2.hushome.de>`

### 5. Bind Custom Domain `acc2.hushome.de`
In **Worker → Settings → Domains & Routes → Add → Custom domain**:
1. Enter `acc2.hushome.de` and confirm.

## Local Development

```bash
cp .dev.vars.example .dev.vars
npm install
npm run typecheck
npm run typecheck:functions
npm run build
```

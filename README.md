# RGadgets – Powered by RSolutions (Cloudflare Zero-Cost Stack)

Production-ready, SEO-optimized mobile phone accessories e-commerce storefront and full client admin dashboard running on **Cloudflare's Free Tier** (single Worker with Workers Static Assets + D1 + R2 + Turnstile).

## Tech Stack
- **Frontend:** React + Vite + TypeScript + Tailwind CSS + React Router (`/src/client`)
- **Backend:** Cloudflare Worker with Hono (`/src/worker`)
- **Shared Validation:** Zod (`/src/shared`)
- **Database:** Cloudflare D1 SQLite (`/migrations`)
- **Images:** Cloudflare R2 served at `/img/:key` with immutable cache headers (compressed & resized to WebP in the browser before upload)
- **Spam Protection:** Cloudflare Turnstile on public forms

---

## Local Development

```bash
# 1. Install dependencies
npm install

# 2. Create local secrets file (never commit .dev.vars)
cp .dev.vars.example .dev.vars

# 3. Apply D1 migrations locally
npm run db:migrate:local

# 4. Seed realistic Sri Lankan mobile accessories data + initial owner login
npm run db:seed:local

# 5. Start Vite + Wrangler dev (local D1 & R2)
npm run dev
```

- Storefront: `http://localhost:5173`
- Admin Dashboard: `http://localhost:5173/admin`
- Default local owner login: `admin@rgadgets.lk` / `RGadgets@2026!`
- Single-Worker production preview: `npm run preview` → `http://localhost:8787`

---

## Production Deployment on Cloudflare (Free Tier)

### Step 1: Log in to Wrangler
```bash
npx wrangler login
```

### Step 2: Create the D1 Database
```bash
npx wrangler d1 create rgadgets-db
```
Copy the returned `database_id` into `wrangler.jsonc` replacing `REPLACE_WITH_YOUR_D1_DATABASE_ID`.

### Step 3: Create the R2 Bucket
```bash
npx wrangler r2 bucket create rgadgets-images
```

### Step 4: Apply Database Migrations to Production D1
```bash
npm run db:migrate:remote
```

### Step 5: Set Production Secrets (Never Commit Secrets)
Generate a random 32+ character string for `SESSION_SECRET`:
```bash
openssl rand -hex 32
```
Store secrets via Wrangler:
```bash
npx wrangler secret put SESSION_SECRET
npx wrangler secret put TURNSTILE_SECRET_KEY
```

### Step 6: Create the First Admin User & Seed Initial Data
Set your real owner email and strong password before running the remote seed:
```bash
ADMIN_INIT_EMAIL="owner@yourdomain.com" \
ADMIN_INIT_PASSWORD="UseAStrongUniquePassword123!" \
ADMIN_INIT_NAME="RGadgets Owner" \
npm run db:seed:remote
```

### Step 7: Update `SITE_URL` and Deploy
1. In `wrangler.jsonc`, set `vars.SITE_URL` to your production domain (e.g. `"https://rgadgets.lk"`).
2. Build and deploy:
```bash
npm run deploy
```

### Step 8: Attach Your Custom Domain
1. Add your domain (e.g. `rgadgets.lk`) to your Cloudflare account and point your nameservers to Cloudflare.
2. In the Cloudflare Dashboard: **Workers & Pages → `rgadgets-store` → Settings → Domains & Routes → Add Custom Domain** → enter `rgadgets.lk` (and optionally `www.rgadgets.lk`).
3. Cloudflare automatically provisions SSL/TLS and DNS records.

### Step 9: Set Up Cloudflare Turnstile (Free Spam Protection)
1. In the Cloudflare Dashboard: **Turnstile → Add Widget**.
2. Add your domain (`rgadgets.lk`) and choose **Managed** mode.
3. Paste the **Site Key** into `wrangler.jsonc` under `vars.TURNSTILE_SITE_KEY`.
4. Set the **Secret Key** with:
   ```bash
   npx wrangler secret put TURNSTILE_SECRET_KEY
   ```
5. Redeploy with `npm run deploy`.

### Step 10 (Optional): Extra Protection with Cloudflare Access on `/admin`
To layer Cloudflare Zero Trust Access in front of `/admin` and `/api/admin/*`:
1. Create a Self-Hosted Access Application for `rgadgets.lk/admin*` and `rgadgets.lk/api/admin/*`.
2. In `wrangler.jsonc`, set:
   - `"CF_ACCESS_ENABLED": "true"`
   - `"CF_ACCESS_TEAM_DOMAIN": "yourteam.cloudflareaccess.com"`
   - `"CF_ACCESS_AUD": "<your-application-audience-tag>"`
3. Redeploy with `npm run deploy`.

### Step 11: Back Up Your D1 Database
Run the built-in backup script anytime to export a full SQL snapshot to `./backups/`:
```bash
npm run db:backup
```
Or directly with Wrangler:
```bash
npx wrangler d1 export rgadgets-db --remote --output=backups/rgadgets-backup.sql
```

---

## Project Structure
```
/src/client    → React storefront (24 pages) + lazy-loaded Admin Dashboard (/admin)
/src/worker    → Hono API, PBKDF2/D1 auth, HTMLRewriter SEO, sitemap, R2 image route
/src/shared    → Shared Zod schemas, constants, and LKR formatters
/migrations    → D1 SQL migrations
/scripts       → Local dev runner, D1 seed script, D1 backup script
wrangler.jsonc → Single-Worker Cloudflare configuration (Assets + D1 + R2)
CLIENT_GUIDE.md → Plain-language guide for the business owner
```

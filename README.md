# BeatTheLot

Source for the live [beatthelot.com](https://beatthelot.com) site: a Cloudflare Worker that serves the landing page, accepts intake requests, and hosts the password-protected `/admin` leads dashboard.

The deployed script is `worker.bundle.js`, rebuilt from `worker.js` and the static assets with `npm run build`.

## Layout

| Path | Role |
| --- | --- |
| `worker.js` | Worker source. Imports the static assets below. |
| `worker.bundle.js` | Deployed single-file Worker, with those assets inlined. Rebuild with `npm run build`. |
| `index.html`, `styles.css`, `site.js`, `icon.svg` | Public landing page. FAQs and verified spreads are server-rendered in `index.html`; `site.js` enhances them without duplicating. |
| `guide-nj-ny.html`, `guide-f150.html`, `guide-suvs.html` | SEO/AEO guide pages served at `/out-of-state-car-buying-nj-ny`, `/f150-out-of-state-pricing`, and `/full-size-suv-out-of-state-pricing`. |
| `og-card.png` | 1200×630 social preview image served at `/og-card.png` (embedded in the bundle as base64). |
| `admin.html`, `admin.js` | `/admin` dashboard, served only after Basic auth. |
| `globals.css` | Unused leftover from the earlier Next.js app. Not served by the Worker. |
| `wrangler.jsonc` | Worker name, D1 binding `DB`, and the two custom domains. Contains no secrets. |
| `migrations/001_create_leads.sql` | D1 schema for the `leads` table. |
| `scripts/build-bundle.mjs` | Inlines the static assets, including the guide pages and `og-card.png`, into `worker.bundle.js`. |
| `VERIFIED_SPREADS_2026-12-26.md` | December 26, 2026 dealer-price checks behind the homepage examples. |
| `src-origin/` | Earlier Next.js landing page and leads dashboard. Not what is deployed. |

## D1 schema (`leads`)

Database `beatthelot-db`, bound to the Worker as `DB`.

```sql
CREATE TABLE leads (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'New' CHECK (status IN ('New','Sourcing','Negotiating','Deal Sent','Closed')),
  vehicle TEXT NOT NULL,
  condition TEXT NOT NULL,
  budget TEXT NOT NULL,
  zip TEXT NOT NULL,
  local_quote TEXT,
  timeline TEXT NOT NULL,
  payment TEXT NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  notes TEXT,
  admin_notes TEXT
);

CREATE INDEX leads_created_at_idx ON leads (created_at DESC);
CREATE INDEX leads_status_idx ON leads (status);
```

The intake form stores the selected vehicle category at the start of `notes` as `Vehicle category: …`. There is no separate category column.

## Admin secret

`/admin`, `/admin.js`, and the leads API (except public `POST /api/leads`) use HTTP Basic auth. The username is `admin`. The password is the Worker secret `ADMIN_PASSWORD`. If that secret is missing, admin routes fail closed.

Set or rotate it with Wrangler. Do not put the password in this repository, in `wrangler.jsonc`, or in a committed `.env` / `.dev.vars` file.

```bash
npx wrangler secret put ADMIN_PASSWORD
```

The code also checks an optional rate-limit binding named `LEAD_LIMITER`. The live Worker does not currently have that binding, so the check is skipped.

## Build and deploy

```bash
npm run build
npx wrangler deploy
```

`npm run build` regenerates `worker.bundle.js` from `worker.js` and the static assets. No npm install is required for the build itself; deploy uses Wrangler.

Apply the schema to a new D1 database with:

```bash
npx wrangler d1 execute beatthelot-db --remote --file=migrations/001_create_leads.sql
```

The live database already has this schema. Do not re-run it against production unless you are recreating the database.

`www.beatthelot.com` redirects to `https://beatthelot.com`.

The Worker also serves `/sitemap.xml`, `/llms.txt`, and `/robots.txt` (which points to the sitemap). When deploying through the Cloudflare API instead of Wrangler, replace only the script content (or keep existing bindings) so the `DB` binding and the `ADMIN_PASSWORD` secret are preserved.

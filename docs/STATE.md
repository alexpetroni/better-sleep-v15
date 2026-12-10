# STATE — betterSleep, shopless: affiliate products instead of a shop (2026-12-10, branch `shopless`)

Short by design (upstream FIX-16 shape): where the project is and what comes
next. The dated history — better-base's FIX-* phases and betterSleep's BS-*
phases — is `docs/CHANGELOG.md`; the map is `docs/ARCHITECTURE.md`
(§ "betterSleep surfaces" for the product layer); commands and quirks
`docs/RUNBOOK.md`; tests `docs/TESTING.md`; the migration contract
`docs/MIGRATIONS.md`; the constitution `PROMPT.md`.

## Where we are

- **Shopless (2026-12-10, branch `shopless`, not merged, not pushed).** The
  site no longer sells anything: cart, checkout, Stripe, orders, invoices /
  e-Factura, shipping / courier, `/magazin` and `/cos` are removed. Products
  are now **affiliate products**: an outbound link (`affiliate_url`), a
  `merchant` and `tags`. Articles carry `tags` too, and an article page shows
  the products that share at least one of its tags as labelled ads
  ("Publicitate · link afiliat", `rel="sponsored"`). The best match goes inline
  before the middle `<h2>`, and up to 3 more go in an end strip with the
  disclosure. The landing night-map chips link out the same way. Details are
  in § "Shopless" below and `src/lib/modules/affiliate/README.md`. The bullets
  that follow describe `main` (BS-11 and its hotfixes). Wherever they mention
  the shop, they are history on this branch.
- **One codebase carrying both lines.** BS-11 merged better-base
  `feat/vercel-neon` @ `8d8146e` (FIX-9…FIX-18, 149 commits since the fork
  point `8ad14ac`) into betterSleep (BS-0…BS-10) as one merge commit
  (`cd0b58f`, second parent `8d8146e`), then made it compile, kept both test
  suites, regenerated the two local columns as migration **0028**, removed the
  `life` site again, vendored **formComp 0.4.0** and re-cut the docs. Upstream's
  launch blockers this repo still had are closed here now: the percent-encoded
  admin-guard bypass (FIX-9), partial / pending refunds (FIX-10), fiscal PDFs
  in a private bucket + the e-Factura queue (FIX-12), the mail-queue fixes
  (FIX-13), media quarantine (FIX-15), the ordered `ci.yml` deploy (FIX-16),
  `pnpm gate` with the audit (FIX-18). betterSleep's product layer — landing,
  archetype quiz, `/tipuri`, the 40 articles + 33 products, launch-safety
  guards, SEO, GDPR export — is intact on top.
- Feature-complete for launch; what remains is human work (below).
- Two deployment targets from one build: adapter-node and Vercel + Neon
  (`DEPLOY_TARGET=vercel DB_DRIVER=neon`), both green.
- Single site, single locale: `SITE_ID=sleep`, `messages/ro.json` only.
- **Hotfix 2026-09-09 — Vercel 500s on every media-importing route.**
  `sanitize-html` 2.17.6+ depends on `htmlparser2` ^12, which is ESM-only;
  sanitize-html itself is CommonJS, so loading it needs Node's `require(esm)`.
  Vercel's `nodejs22.x` runtime has none, and every route whose server chunk
  imports the media module (`/blog`, `/magazin`, `/quiz/*`, `/pagini/*`,
  `/tipuri/*`, `/sanatate/*`, `/cos`, `sitemap.xml`, `/api/health/ready`)
  answered 500 `ERR_REQUIRE_ESM` before its `load` ran; `/`, `/asistent` and
  `/api/health` were fine. Local Node 22.12+/24 masks it (reproduce with
  `node --no-experimental-require-module`). Pinned `sanitize-html` to exactly
  **2.17.5** (htmlparser2 ^10, dual CJS/ESM);
  `media/sanitize-html-cjs.spec.ts` fails on any bump that drags in an
  ESM-only htmlparser2 again. Lift the pin only once Vercel's runtime (or a
  sanitize-html release shipping ESM) makes the test pass.
- **Production seeded 2026-09-09** with `pnpm seed:base` against Neon + R2:
  pillar, 4 nurture sequences, the archetype quiz (`/quiz/arhetip-somn` was
  404), the 40 articles and 33 products. Two MinIO-shaped bootstrap steps
  had to be fixed first: `ensureBucket` now treats CreateBucket→AccessDenied
  plus a reachable bucket as `exists` (a bucket-scoped R2 token cannot create
  buckets; `storage-bootstrap.spec.ts`), and `scripts/seed.ts` warns instead
  of dying when `allowPublicRead` is refused (R2 has no bucket policies —
  `NotImplemented`; public read is the custom-domain binding). The vendored
  bundles carry no images, so every article/product cover is `null` until
  media is uploaded in `/admin/media`.
- **Redesign 2026-09-09 — "paper & ink".** The blue header bar and the
  indigo night hero are gone. Ground: warm cream with a fixed SVG grain
  (`body::before`, multiply, 7%); type and primary actions in warm near-black
  ink; ONE coral accent (`--color-accent`) for eyebrow dots, prices, the
  serif counterpoint; dark sections are warm charcoal with an apricot
  "moon". Typography adds **Fraunces** (variable, self-hosted via
  fontsource, latin-ext) as the display serif — the second headline line,
  pull quotes, section leads — next to Plus Jakarta Sans. Shell: sticky
  floating pill header (wordmark pill + nav pill, the quiz as the single
  dark pill), a two-column footer. Landing: hero collage of three tilted
  paper cards built from existing copy (patterns, one night-map segment,
  step 01; `lg:` only so the 360px gate never sees them), `BezelCard`
  became the paper card (`shadow-paper` / `shadow-paper-lg` tokens in
  `layout.css`), `CtaButton` the ink / apricot pill. Content pages, article
  cards, product cards, newsletter, cookie banner and chat launcher follow
  the same recipe. Colors live only in `sites/sleep.ts`; no copy changed.
- **Layout 2026-09-14 — the app is the repo root.** `apps/web/` is gone:
  `src/`, `static/`, `messages/`, `project.inlang/`, `drizzle/`, `e2e/`,
  `tests/`, `svelte.config.js`, `vite.config.ts`, `vercel.json` and the app's
  `package.json` (scripts + dependencies, merged into the workspace root)
  now live at the top level; the app's `scripts/` merged into the root
  `scripts/` next to `backup.sh` / `dev-run.sh`. The workspace is the root
  plus `packages/formcomp`. Why: Vercel's SvelteKit preset keys on
  `svelte.config.js` in the project's root directory — with the app under
  `apps/web` (Root Directory `apps/web`, install `cd ../.. && pnpm install`)
  environment-variable updates were not picked up by the build. Vercel
  project settings to change by hand: **Root Directory empty**, **Install
  Command default**; `ci.yml`'s `vercel build` already runs at the root. Lint
  and Tailwind source detection now start at the root, so `.prettierignore`,
  `eslint.config.js` and `layout.css` (`@source not`) exclude `packages/`,
  `.initialData/`, `content/` and `docs/`; the client CSS is byte-identical
  to the pre-move build. `pnpm check` / `pnpm test:unit` still recurse into
  formcomp (`pnpm -r --if-present`). Historical docs (`CHANGELOG`, `phases/`,
  `fixes/`, `next/`, audits) keep their `apps/web/` paths as written.

## Next (human launch items)

On `shopless` the shop items are gone: no Stripe keys or webhook, no Sameday
contract, no `S3_INVOICE_BUCKET`, no invoice series / VAT schedule / product
VAT rates. What remains:

1. **Wire the pipeline and watch the first Actions run** (upstream FIX-16/18):
   repo secrets with EXACTLY the names `deploy/sites.json` declares —
   `DIRECT_DATABASE_URL_SLEEP` (the UNPOOLED Neon URL), `VERCEL_PROJECT_ID_SLEEP`,
   plus the shared `VERCEL_TOKEN` / `VERCEL_ORG_ID`; the `production`
   environment; branch protection requiring `gate`. Then push and follow
   gate → migrate → deploy → `/api/health` showing the new commit
   (`DEPLOYMENT.md` §12 "Ordered deploy"). Node: the runners read
   `.node-version` (24).
2. **Vercel project settings** (§12): Root Directory EMPTY, Install Command
   default, automatic production deploys OFF, Build Command
   `pnpm db:status && pnpm build`, Node 24, `ENABLE_EXPERIMENTAL_COREPACK=1`,
   previews on a Neon branch.
3. **Env**: `RESEND_WEBHOOK_SECRET`, `ERROR_REPORT_URL` (warning only),
   `ADDRESS_HEADER` (+ `XFF_DEPTH`) on a live NODE deploy.
4. **`pnpm launch:check`**: a production env (`EMAIL_DRYRUN` not `false`, or
   the mock chat provider) fails unless `--allow-mock-providers` acknowledges
   a rehearsal. There is no Stripe or courier rule any more.
5. **Accounts and texts**: Resend domain + `EMAIL_DRYRUN=false`, an Anthropic
   key (or a conscious mock launch), the company / legal settings in
   `/admin/settings`, and the legal pages reviewed. **The seeded legal pages
   are create-only**, so production keeps its old shop wording ("Magazin",
   Stripe, delivery, returns) until it is edited in `/admin/pages`. The new
   defaults in `pages/seed-pages.ts` are the template for that edit.
6. **Affiliate links**: the 33 catalogue products point at plain
   `https://zenyth.ro/produse/<slug>/` URLs. Add the affiliate programme's
   tracking parameters (in `/admin/products/[id]` or by regenerating the
   bundles) before the links earn anything.
7. Seven green nightly backups + one verified restore (`docs/RESTORE.md`).

## Shopless — affiliate products instead of a shop (2026-12-10)

Asked for: "the site will not have a shop by itself, it will show affiliate
products. Based on the article tags and a list of products with same tags,
they will be inserted in the page as adds."

### What changed

- **Migration 0029** (`drizzle/0029_affiliate_tags.sql`, additive):
  `articles.tags text[]`, `products.affiliate_url`, `products.merchant`,
  `products.tags text[]` + GIN index `products_tags_gin_idx`. The tables are
  small, so the index is a plain `CREATE INDEX` (`docs/MIGRATIONS.md`).
- **New module `modules/affiliate`** replaces `modules/shop`: schema
  (the `products` table, shop columns kept as LEGACY), `service.ts`
  (CRUD, `listAdsForTags` via `&&` overlap, `activeNightMapLinks`), pure
  `ads.ts` (`rankAds`, `splitHtmlForAd`, `placeAds`), `blurb.ts`,
  `night-map.ts`, `AffiliateAd.svelte`. `$lib/util/tags.ts` normalises tags;
  `$lib/util/url.ts` is the shared http(s) check.
- **Article page** (`/blog/[slug]`): the body is split for the inline ad, and
  an end strip with a heading and disclosure is added. `/admin/articles/[id]` has a tags field.
- **Admin products** became affiliate editing: link, merchant, status, tags,
  description, cover, pillars, and a "placeable" badge. Orders are gone from the
  nav, the dashboard, `ADMIN_ONLY_SECTIONS` and the audit actions.
- **Content**: `scripts/article-meta.ro.json` and
  `scripts/product-descriptions.ro.json` carry tags. Both generators were re-run,
  so the 40 article bundles carry `tags` and the 33 product bundles carry
  `affiliateUrl` / `merchant` / `tags` with no stock. Sensitive topics
  (pregnancy, children, ADHD, cannabis) got no supplement tags, so they show
  no ads. The bundle format refuses the legacy shop keys.
- **Removed**: `modules/shop`, `modules/invoice`, `/magazin`, `/cos`,
  `/admin/orders`, `/api/stripe`, `/api/invoices`, `/api/shipments`, the
  `shipment-sync` / `efactura-submit` crons (also from `vercel.json`),
  `server/cart.ts`, the `efactura:requeue` / `storage:fiscal-migrate`
  scripts, the Stripe / courier / ANAF / `S3_INVOICE_BUCKET` env and their
  boot / launch-check rules, the fiscal privacy probe, the cart cookie,
  the order / invoice / shipping email templates, the `invoice.*` / `shop.*`
  settings (with the auto-migrated VAT-schedule warning), the
  `order-paid` nurture sequence, `util/vat-rates.ts`, ~190 message keys, and
  the deps `stripe`, `pdf-lib`, `@pdf-lib/fontkit`, `fast-xml-parser`, `unpdf`.
  The CSP `form-action` is now `'self'` only.
- **Kept on purpose**: the orders / shipments / refunds / invoice tables are
  declared in `src/lib/db/schema/legacy-commerce.ts`, so drizzle generates no
  DROP. Fiscal rows are append-only, and an older deployment may hold some.
  GDPR erase / export still anonymise and export them. The `company.*`
  settings stay, because the legal identity block needs them.
- **Sitemap**: no product URLs (products have no pages any more).

### Deferred

- **Backup and CI still know the fiscal bucket**: `scripts/backup.sh`,
  `.github/workflows/backup.yml`, `deploy/sites.json` `fiscalBucket` and the
  `ci.yml` env (`S3_INVOICE_BUCKET`, `COURIER_PROVIDER`, `STRIPE_SECRET_KEY`).
  These are harmless to the app, and `migrate-workflow.spec.ts` /
  `backup-script.spec.ts` pin them. Retiring them is a separate infra change.
- **Legacy columns and tables**: drop them in a later, deliberate migration
  once no deployment holds shop data (fiscal retention first).
- **Click tracking** of affiliate links (an `/out/<slug>` redirect with a
  counter) was not built. The links go straight to the merchant.
- **The docs still describe the shop**: `ARCHITECTURE.md` § Shop, `DEPLOYMENT.md`,
  `LAUNCH-CHECKLIST.md` and `RUNBOOK.md` were not rewritten. `ARCHITECTURE.md`
  carries a pointer to this section.

### Verification

Run on this box against the local compose stack only: Postgres 5434 and MinIO
9010, with `DATABASE_URL` / `S3_*` overridden, never the production values in
`.env`.

- `pnpm lint` clean; `pnpm check` 0 errors 0 warnings (web + formcomp); the
  e2e files type-check with `tsc` (not part of `pnpm check`).
- `pnpm test:unit`: web 125 files, 1094 passed, 4 skipped, **1 failed**:
  `hooks.server.spec.ts` "sets the header set…" expects no HSTS, but `.env`
  `PUBLIC_SITE_URL` is https. A clean `main` worktree under the same env fails
  the same single test (152 files, 1467 passed, 1 failed). So the branch adds
  no failure, and the env causes the HSTS one. formcomp: 9 files, 146 passed.
- `pnpm audit --prod --audit-level=high` **fails on `main` as well**: advisories
  published since BS-11 (better-auth incl. a critical, SvelteKit form-data DoS,
  devalue, undici, cross-spawn, zod…). `main` has 51 findings (18 high, 2
  critical) and this branch 49, because removing `stripe` / `pdf-lib` / … took
  two away. Upgrading those dependencies is a separate task.
- Builds: `pnpm build` (adapter-node) and
  `DEPLOY_TARGET=vercel DB_DRIVER=neon pnpm build` both exit 0.
- Smoke on the built node server (fresh local DB, `db:migrate` → `storage:init`
  → `db:seed` → `content:init content/sleep`: 73 imported, 0 failed):
  `/`, `/blog`, three articles, `/sanatate/somn`, `/quiz/arhetip-somn`,
  `/pagini/termeni-si-conditii`, `/sitemap.xml`, `/admin/login` and `/api/health`
  answer 200, and `/magazin` and `/cos` answer 404. The melatonin article shows
  `melatonin-3-mg` inline plus `melatonin-forte-10-mg` and
  `glicina-1000-mg-60-capsule` at the end; the glycine article shows 4 ads; the
  pregnancy article shows none. The landing has 11 night-map chips, each an
  `https://zenyth.ro/produse/…` link with `rel="sponsored noopener noreferrer"`.
- Not run: `pnpm test:e2e` (Playwright suite; updated, not executed here) and
  `pnpm test:neon`.

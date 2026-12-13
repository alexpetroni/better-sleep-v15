# Changelog
Dated entries, newest first — one per phase or remediation batch, moved
verbatim from the old append-only `docs/STATE.md` (FIX-16). Each entry
records what that phase built, its verification results and what it
deliberately deferred. For the current picture read `docs/STATE.md` (short),
`docs/ARCHITECTURE.md`, `docs/RUNBOOK.md` and `docs/TESTING.md`.

## Article cover photos — one graded CC0 set for the 40 articles (2026-12-11)

**What changed**

- **`.initialData/article-images/`** (new) holds `<slug>.jpg` for each
  article, plus `credits.json`: the Romanian alt text, the blurhash, and the
  record of each photo (title, author, source page, licence, original URL).
  The treatment is described in its `about` field.
  - All photos are **CC0** (public-domain dedication; no attribution
    needed). They come from the Openverse API, filtered to `license=cc0` and
    the StockSnap / Rawpixel sources. 32 are StockSnap, 8 are Rawpixel.
    Unsplash's site search could not be used from here.
  - The direction: quiet, warm, natural-light scenes (beds, linen, windows,
    tea, hands, night skies), no clinical or "smiling stock" imagery. Each
    photo is cropped to 16:10 at 960×600, then graded the same way:
    saturation ×0.78, contrast ×0.96, then levels from rgb(34,26,20) to
    rgb(250,243,230). That is ~55 KB per photo, 2.2 MB in all.
- **`pnpm articles:from-initialdata`** now embeds the cover in each bundle
  (`media[0]` plus `coverMediaId`). It fails if an article has no cover, a
  cover has no article, the alt text is empty, or the file is not a JPEG.
  - The media id is derived from the slug and the bytes, and the key follows
    `mediaKeyFor` (`uploads/2026/12/<slug>-<id8>.jpg`). Replacing a photo
    therefore creates a new immutable key, as the importer requires, and
    reruns are byte-identical.
  - All 40 article bundles are regenerated (`content/sleep` is now 3.3 MB).
- **`sleep-content.spec`**: a new test checks that every imported article
  has its own cover row (JPEG, 960×600, alt text, blurhash, unique key) and
  that the bytes are in the bucket.

**Deferred**

- **Production.** The import is create-only, so the articles already in the
  production DB do not get their covers from a plain seed. Someone has to
  run `pnpm content import-dir content/sleep --overwrite` against
  production deliberately. Not run from here.
- **Resolution.** The CC0 sources serve about 1000 px wide, so the photos
  are 960 px. That is sharp on cards and normal screens, and slightly soft
  on the article header on retina screens. Higher-resolution originals
  would have to be downloaded by hand from the StockSnap pages listed in
  `credits.json`, then put through the same grade.
- The landing page and the `/somn` pillar page do not use covers (unchanged).

**Verification (2026-12-11, local 5434 stack only)**

- `pnpm lint`: pass. `pnpm check`: 0 errors / 0 warnings.
- `pnpm test:unit`: 129 files, 1117 passed, 4 skipped, 1 failed. The failure
  is the same pre-existing `hooks.server.spec` HSTS test (root `.env`).
- Both builds exit 0.
- Built node server on a fresh local DB (`better_adsim_smoke`, dropped
  afterwards): `seed:base` imports the 40 covers. On `/blog`, 9 card images
  load and none are broken. The article header shows the cover with its alt
  text from local MinIO. Screenshots checked, no console errors.

## Advertiser simulator — article ads from an advertiser API (2026-12-10)

**What changed**

- **`src/lib/modules/advertiser/`** (new) holds the protocol, the matching
  engine and the providers.
  - **Protocol v1** (`protocol.ts`): `GET {base}/v1/ads?tags=…&exclude=…
    &limit=1|2&placement=…&publisher=…` returns `{version, requestId,
    advertiser, offers[]}`. Responses are validated as untrusted
    (`parseAdResponse`).
  - **Matching** (`match.ts`, pure): brand-safety `exclude`, then an
    inverse-frequency tag score, normalised by product breadth (`tags^¼`).
    No two offers from one product line. The second offer only appears if it
    scores at least half the first. Out-of-stock products are skipped. Links
    get `utm_source=<domain>&utm_medium=affiliate&utm_content=<placement>`.
  - **Providers**: `mock` (default; in process) and `http` (`ADVERTISER_API_URL`,
    optional bearer key, 1.5 s timeout). The HTTP provider never throws: any
    failure means no ads. Boot rejects `http` without a URL, and rejects an
    unknown kind.
- **The catalogue.**
  - The source is `.initialData/advertiser/zenyth-shop-2026-12-10.json`, a
    one-time capture of all 15 zenyth.ro shop pages: 164 products with
    name, link, blurb, packshot and the shop's own taxonomy (health
    problems, categories, ingredients).
  - `scripts/advertiser-tag-map.json` maps that taxonomy to the site's tags,
    with per-product overrides. For example, Black Cohosh is not a sleep
    product for us, and SinusHelp is tagged to the mouth-breathing articles.
  - `pnpm advertiser:catalog` writes `src/lib/modules/advertiser/mock-catalog.json`:
    159 products. 4 are left out because they map to no site tag, and the
    pill organiser is excluded.
- **Article tags.** I enriched `scripts/article-meta.ro.json` so every
  non-sensitive article has something to match (`congestie-nazala`,
  `alergii`, `electroliti`, `vitamina-d`, `durere-de-spate`, `inima`, `zinc`
  and a few more), then regenerated the 40 article bundles.
- **Article page.** It now calls `getAdvertiser().match()` with
  `site.adBlockedTags` (`sarcina`, `copii`, `adhd`, `canabis`) and limit 2:
  one offer goes inline, one at the end.
  - `AffiliateAd.svelte` renders the advertiser's packshot.
  - CSP `img-src` gains the advertiser image origin: the mock catalogue's
    origin by default, `ADVERTISER_IMAGE_ORIGIN` to override, `none` to turn
    pictures off.
  - `listAdsForTags` and `rankAds`, the DB matcher, are removed. The products
    table now feeds only the night map.
- **`/api/advertiser/v1/ads`**: the simulated advertiser over HTTP. It is
  public, read-only catalogue data, served with `no-store`.
- **`/admin/advertiser`** (staff, new nav entry "Simulator reclame") shows
  three things:
  - every article with the tags it sends and the offers it gets (scores,
    matched tags, links, packshots); blocked topics are flagged;
  - a free-form request box showing the equivalent API call and the raw JSON;
  - the tag vocabulary, with article and product counts per tag.
- **Result on the real corpus.** All 36 non-sensitive articles get 1–2
  offers; the 4 sensitive ones get none. Examples:
  - melatonin article → Melatonină 3 mg
  - glycine article → Glicină 1000 mg + GABA
  - mouth-breathing article → SinusHelp + Quercetină Bromelaină
  - perimenopause article → Black Cohosh + Vitex
  - hydration article → Cârcel Complex + Base Powder
  - altitude article → Cordyceps

**Deferred**

- The affiliate programme's own tracking id (see Next 6).
- Click tracking, and a real network's reporting.
- Refreshing the snapshot (rerun the capture, then `pnpm advertiser:catalog`).

**Verification (2026-12-10, against the local 5434 stack, never the root `.env`)**

- `pnpm lint`: pass. `pnpm check`: 0 errors / 0 warnings in both projects.
  The Svelte autofixer reports no issues on the new page or the ad card.
- `pnpm test:unit`: 128 files, 1113 passed, 4 skipped, 1 failed. The
  failure is `hooks.server.spec` HSTS, the same pre-existing failure as on
  `main`, caused by the https `PUBLIC_SITE_URL` in the root `.env`. New
  specs: advertiser `match`, `protocol`, `provider` (selection, mock,
  catalogue invariants, HTTP client with fake fetch), the
  `/admin/advertiser` load, and a real-corpus test in `sleep-content.spec`.
- Both builds (`pnpm build`, `DEPLOY_TARGET=vercel DB_DRIVER=neon pnpm build`)
  exit 0.
- Built node server on a fresh local DB (`better_adsim_smoke`, dropped
  afterwards):
  - `/api/advertiser/v1/ads` answers as documented;
  - the article pages show 1–2 ads with packshots (0 on sensitive articles);
  - CSP `img-src` includes `https://zenyth.ro`;
  - screenshots checked, no console errors.
- Playwright (blog, security, a11y, landing, funnel): 12 passed, 6 failed;
  all 6 failures are pre-existing. 5 are axe `color-contrast` on the footer's
  "© Better Sleep" line and on quiz text; neither line is touched by this
  branch, and the ad cards are clean. 1 is the HSTS assertion (root `.env`).
  `e2e/landing.e2e.ts` now imports `night-map.ts` directly; the barrel
  re-exports a `.svelte` file, which Playwright cannot load. The blurhash
  CSP test now uses the demo article's cover.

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

## BS-11 — upstream sync: merge FIX-9…FIX-18, formComp 0.4.0 (2026-09-07)

Plan: `docs/phases/BS-11-UPSTREAM-SYNC.md`. Commits: the merge `cd0b58f`,
then `fix(merge)` (compile), `feat(db)` (0028), `test(merge)` (both suites),
`feat(formcomp)` (0.4.0), `test(e2e)`, and the `docs` commits. Reviewer:
`git show --remerge-diff cd0b58f` shows only the hand resolutions.

### Merge shape

55 conflicted files (49 content, 4 add/add, 2 modify/delete) out of 367
touched; `git merge-base` was `8ad14ac` through the replace ref grafting
`0213355`. Resolution rules are the phase plan's A1…A7; every conflicted file
is in the table below (side taken, what was re-applied or dropped, why).

### Resolution table

| File | Side | Re-applied / dropped — why |
| --- | --- | --- |
| `docs/STATE.md` | theirs | Short shape. BS-10…BS-0 moved verbatim to `docs/CHANGELOG.md` (below FIX-9, above "Image delivery is a provider seam"); the local pre-fork history was already there — dropped. This file is the BS-11 rewrite. |
| `README.md` (add/add) | ours | + upstream's `pnpm gate`, Node 22 / `.node-version` prerequisite, `pnpm --store-dir .pnpm-store install`, `db:check`, `seed:base`/`seed:demo`, the "Where to read next" table and the layout line. |
| `DEPLOYMENT.md` | theirs (structure) | Auto-merged §5 fiscal bucket, §12 ordered deploy, RESTORE, secrets by name. Hunks: the single-site env table kept (M-12) + upstream's `S3_INVOICE_BUCKET` row; §8 dry-run→live paragraph theirs (L-3 subsumed by FIX-13). Re-applied: "Adding a second site (§10)" instead of better-life, locale policy rewritten for the single catalog; H-4 §3 lines and betterSleep bucket names were already ours in the auto-merged text. |
| `LAUNCH-CHECKLIST.md` | theirs | Fiscal-bucket box, chat box with `--allow-mock-providers` (the BS-7 chat bullet is subsumed). Re-applied H-10 as a PER-PRODUCT VAT decision (FIX-12). Secrets named as `ci.yml` / `deploy/sites.json` read them — `migrate-workflow.spec.ts` green. |
| `docs/next/runner.env` | theirs | Auto-merged identical. |
| `.github/workflows/ci.yml` (add/add) | theirs | + the local `neon` job (BS-10 L-15: `pnpm test:neon` through the compose wsproxy — upstream's gate never exercised the neon driver), on upstream's pinned actions and `.node-version`. Removed every second-site leg: the second database's creation ×2, its migrate step, "both preview servers". |
| `package.json` | theirs | `engines`, `packageManager`, scripts `gate`/`db:check`/`db:migrate:concurrent`/`db:role-timeout`/`seed:base`/`seed:demo`/`efactura:requeue`; + ours `name: better-sleep`, `subscriber:export`. |
| `pnpm-lock.yaml` | theirs | Then regenerated by `pnpm install --store-dir .pnpm-store` — unchanged by the merge, changed by the formComp 0.4.0 manifest. Never edited. |
| `packages/formcomp/package.json` | theirs → 0.4.0 | Theirs at the merge; Stage E replaced it (see below). |
| `package.json` | auto | Both script sets present (`articles:from-initialdata`, `products:from-initialdata`, `subscriber:export` + upstream's); dependencies are upstream's patched versions + ours `@fontsource-variable/plus-jakarta-sans` (BS-5). |
| `drizzle/meta/_journal.json`, `0020_snapshot.json`, `0021_snapshot.json` | theirs | Ours `0020_clammy_tana_nile.sql` / `0021_previous_blindfold.sql` removed; their statements are `0028_bettersleep_columns.sql` (Stage C). Schema `.ts` files keep both sides' columns. |
| `messages/ro.json` | union | Hunk: theirs `admin_settings_invoice_vat_standard_rates`; ours `admin_settings_invoice_vat_rate` + `_hint` dropped (the setting is gone with FIX-12). H-10 hint re-added as `admin_product_vat_rate_hint` under the product VAT select — where the question is still open. |
| `messages/en.json` (mod/del) | deleted | Single catalog. Upstream's `src/lib/messages.spec.ts` rewritten for the policy: `ro.json` is the only catalog, `project.inlang` lists exactly `ro`, no blank values. |
| `src/hooks.server.ts` | theirs | `handleRequestId` → `handleSecurityHeaders` → `handleCsrf` → paraglide → settings → route-id admin guard. Deleted `handleHeaders` + `$lib/server/headers.ts` (+ `headers.spec.ts`, `e2e/headers.e2e.ts`): folded into `security-headers.spec.ts` (the nosniff/referrer/frame family, no report-only header) and `security.e2e.ts` (`/admin/login` carries the family; no HSTS on http). The BS-8 client-address resolution is adapter-node's own `ADDRESS_HEADER` (env-matrix, auto-merged). |
| `lib/server/launch-check.ts` (+ spec) | theirs | + H-4 (`ADDRESS_HEADER` / `XFF_DEPTH` on a live node deploy, conditional — holds under `--dev`); H-9 stays in `scripts/launch-check.ts` (`seededDemoLaunchProblems`, auto-merged). Dropped the local C-1/H-7 copies (Stripe key presence/shape, chat/courier mocks) and their 6 table cases + the "--dev still enforces the live-provider rules" case (upstream owns them: FIX-16 empty key, FIX-14 mocks, FIX-18 dry-run, all production-only + `--allow-mock-providers`); its H-4 half stays as its own case. Upstream's `makeLive()` fixture now carries `ADDRESS_HEADER`; the local `liveEnv()` fixture stays. |
| `scripts/launch-check.ts` | theirs | Fiscal privacy probe; + ours "database checks" (settings + H-9) comment. |
| `modules/shop/webhook.ts` | theirs (9 hunks) | FIX-10: four session events, partial/pending refunds, `fiscalIncomplete`. M-4 subsumed. |
| `modules/shop/checkout.ts` | theirs | `maxQty` cap, `available` includes qty ≤ stock; + L-7 `isPurchasable` (zero-priced never purchasable). M-3's clamp dropped (FIX-10 refuses instead) with its two `shop.spec` cases (`stock.spec.ts` covers the cap). |
| `modules/shop/stripe-gateway.ts` (+ spec) | theirs | `paymentMethodTypes` from `shop.allowAllPaymentMethods`; M-4's hard pin subsumed. Spec: ours H-8 `resource_missing` cases kept (no upstream equivalent) + theirs payment-method block; the local pin case dropped (duplicate). |
| `modules/shop/shop.spec.ts` | theirs | FIX-12 VAT-snapshot case; `completedSessionEvent` fixture = union (`paymentStatus` + phone / customerName / paymentMethodTypes). The BS-9 M-4 describe kept for what `async-payments.spec.ts` does not assert (trail, email count across redeliveries), on FIX-10's outcome kinds (`payment-already-settled`, `empty-cart`, fulfillment cancelled). |
| `modules/crm/consent.ts`, `index.ts`, `service.ts` | theirs | `ConsentEvidence` (ip, userAgent, consentTextVersion), `withdrawAllConsents`, `revokeConsentsByEmail`; H-2 subsumed. M-11 integrated into the SAME evidence: `consent-copy.ts` now yields `consentTextVersion = <message key>@<version>:sha256:<16-hex label hash>` (`consentTextRef`, `currentConsentTextVersions()`), passed by the newsletter action and the quiz `?/email` action; `ConsentCopyRefs` / `ConsentRecord.copy` are gone. M-10 `scripts/subscriber-export.ts` compiles unchanged. |
| `modules/crm/crm.spec.ts` | theirs | H-2 `isMailable` assertions folded into upstream's withdrawal case (one surviving spec); M-11 case rewritten on the evidence shape; `newsletter-action.spec` asserts the `key@version:sha256:…` shape (stronger). |
| `modules/email/service.ts`, `email.spec.ts` | theirs | Stale-claim reclaim, dryrun→live in the UPDATE guard, `Idempotency-Key`; L-3 subsumed. Ported the dry-mode in-flight assertion. `templates.ts` (betterSleep copy) auto-merged. |
| `modules/nurture/drain.ts`, `nurture.spec.ts` | both | Theirs pacing / stale cancel / ordered claims + ours `resolveResultUrl` (`{{resultUrl}}` from the enrollment's originating `result_id`, M-1). |
| `lib/server/retention.ts`, `retention.spec.ts` | theirs | Isolated steps, `pendingRefundRows`, `failures`; + ours `quizResultRows` sweep (H-6/M-2) as a step + injectable pruner, in the summary line. |
| `db/seed.ts`, `scripts/seed.ts`, `seed.spec.ts` | theirs | Create-only + `base` / `demo` halves, mapped: archetype quiz and the `content/sleep` bundles are BASE; demo articles / quiz / products are DEMO and land draft / inactive (H-9; `opts.status` for the e2e setup). Operator status survives trivially (create-only is stronger than "status only on INSERT"); `seededDemoLaunchProblems` kept; upstream's no-duplicate assertion counts by slug (the archetype quiz coexists). |
| `modules/content/import.ts`, `bundle.ts` | theirs | Transaction per item, skip unless `overwrite`, strict `parseBundle`; reconciled with M-7/M-8 into ONE mechanism: `findExistingArticle/Product` (import_key → slug fallback) is the identity for BOTH the skip gate and the update, `rowUnchanged` skips the UPDATE under `--overwrite`; `bundle.ts` validates `importKey` AND `vatRateBp`. `sleep-content.spec` asserts skip-by-default, rename-in-place under overwrite, updated_at stable. |
| `modules/settings/registry.ts` | theirs | `invoice.vatStandardRates` schedule, IBAN validate/normalize; `invoice.vatRateBp` gone. H-10 hint moved to the product editor (see ro.json). |
| `routes/(public)/cos/+page.server.ts`, `+page.svelte` | theirs | `maxQty` + `cart_line_max_qty`; + `mockCheckoutBlocked` (BS-7 runtime guard) kept; `stockLimited` dropped. |
| `routes/(public)/magazin/[slug]/+page.server.ts` | theirs | `clampLineToStock`; + ours `imgUrl` / `productJsonLd` / `productMetaDescription` (M-6) and `isPurchasable` (L-7). L-9 price-source line lives in the bundles (auto-merged). |
| `routes/(public)/blog/+page.server.ts` | theirs | `pastLastPage`; the L-8 spec (`blog-page.spec.ts`) passes against it. |
| `routes/(public)/+layout.svelte` | theirs | `hreflangAlternates` → nothing for one locale (replaces BS-0's ro + x-default pair; `frontend.e2e.ts` theirs: zero alternates). Landing composition untouched (auto-merged). |
| `routes/(public)/quiz/[slug]/rezultat/[resultId]/+page.server.ts` | ours | Protocol capture (`newsletter: true`, `profileEmails: false`), L-13 winner page; ported the FIX-15 PILLAR gate and the FIX-13 evidence (ip, user agent, `currentConsentTextVersions()`). The PUBLISHED half of upstream's gate is deliberately not applied: L-4 keeps delivered result links alive after an unpublish; upstream's `quiz-routes.spec` asserts only the pillar case. |
| `routes/admin/(shell)/products/[id]/+page.server.ts`, `+page.svelte` | theirs | Stock re-base + `vatRateBp` select; + `centsToDecimal` (L-14, the one place bani meet a decimal string), the H-10 hint, and the `sync` null guard (H-8: keyless envs skip the Stripe mirror). |
| `routes/admin/(shell)/settings/+page.server.ts` | theirs | `requireAdmin`, audit; + `centsToDecimal` (L-14); the svelte `fieldHints` map is empty now. |
| `routes/sitemap.xml/+server.ts` | ours | `/tipuri` entries (ARCHETYPE_PAGES); quizzes in the sitemap exist on both sides — upstream's `listPublishedQuizzesForSitemap` survives, the M-13 copy deleted, the local spec cases pass. |
| `e2e/frontend.e2e.ts` | theirs | Zero hreflang alternates. |
| `e2e/shop.e2e.ts` | union | CSP-violation guard + the local catalogue (36 cards) / stock cases. `global-setup.ts` (auto): truncate list carries `invoice_submissions`, `pending_refunds` + ours; `admin_audit` is append-only and not truncated upstream either. |
| `modules/quiz/scoring.ts`, `scoring.spec.ts` | ours | Weights kind, ordered dimensions (H-1); + `DEFAULT_NUMERIC_BOUND`, `visibleQuestions` gate (hidden questions score nothing and add no max), typed coercion (9af3f28). `flattenStepResponses` (onFormComplete transport) dropped — unused since BS-2. |
| `modules/quiz/service.ts`, `funnel.ts`, `quiz.spec.ts` | ours | + upstream's `validateForPublish` on save of a published quiz, the question-type table, media-ref check, `ConsentEvidence` passthrough. |
| `config/sites/sleep.ts` | ours | + upstream's `locales` comment; `config/types.ts` auto-merged (no type change needed). |
| `config/sites/<second site>.ts` (mod/del) | deleted | Single site (BS-0); upstream had modified it. |
| `e2e/quiz.e2e.ts`, `db/driver-parity.spec.ts` | auto | Ours + upstream's lines. |

### Duplicated fixes — the surviving implementation

| Local | Upstream | Survivor |
| --- | --- | --- |
| H-2 unsubscribe clears `confirmed_at` | FIX-13 `withdrawAllConsents` | FIX-13 (+ the H-2 `isMailable` assertions in its spec) |
| C-1 + H-7 `launch:check` refuses mock Stripe / chat / courier | FIX-14 mocks, FIX-16 empty key, FIX-18 `EMAIL_DRYRUN` | FIX-14/16/18 (production-only, `--allow-mock-providers`); the local rules and cases dropped; H-4 kept as a conditional rule |
| H-5 `handleHeaders` (report-only CSP) | FIX-9 `security-headers.ts` + `kit.csp` (enforced) | FIX-9; the report-only header is gone on purpose |
| M-3 quantity clamp | FIX-10 cap + refusal | FIX-10 |
| M-4 async-payment events | FIX-10 four events | FIX-10 (the BS-9 cases kept on its kinds) |
| L-3 dry-run rows superseded live | FIX-13 | FIX-13 |
| M-13 quizzes in the sitemap | FIX-15 | FIX-15's function, the local spec cases |
| M-11 consent-copy hash | FIX-13 `consentTextVersion` | ONE field: FIX-13's `key@version` + M-11's hash |
| M-7/M-8 import identity / updated_at | FIX-15 skip-unless-overwrite | ONE mechanism: import_key identity, `--overwrite` policy |
| L-4 result links survive unpublishing | FIX-15 result-page gate | L-4 + the pillar half of FIX-15 |
| H-10 site-wide VAT hint | FIX-12 per-product rates | Per-product hint + checklist |

Kept with no upstream equivalent: H-8 (mock ids never persist, `resource_missing` heals), BS-7 runtime guards, L-6, L-7, M-5, M-6, M-10, L-14, the quiz throttle (H-6/M-2) and its sweep, M-1 `result_id`.

### Stage C — migration 0028

`0028_bettersleep_columns.sql` = exactly the former local 0020 + 0021
statements (`nurture_enrollments.result_id` + FK, `articles.import_key`,
`products.import_key`, two unique indexes) generated against the merged
schema on top of upstream 0020…0027; journal tag set to match. Plain
`CREATE UNIQUE INDEX`: `articles` / `products` are small — the concurrent
path (`concurrent-indexes.ts`) is not needed. The dev database on this
project's compose volume carried the old 0020/0021 under other names and was
recreated (RUNBOOK "Recreating the dev database"); no production database
exists.

### Stage D — single site, single locale

Upstream re-introduced `life` in `ci.yml`, `CLAUDE.md`, the docs and the
blog visibility spec; each runs for `sleep` only without losing its assertion
(`blog.spec` uses an explicit nutritie-active pillar list instead of the
removed site). The second site's funnel spec never came back (deleted at BS-0,
untouched upstream); no second-site content directory exists. `deploy/sites.json` is sleep-only.
`docs/CHANGELOG.md` keeps its history as written.

### Stage E — formComp 0.4.0

`packages/formcomp` `src`, `tests`, `static`, configs, README, CHANGELOG,
LICENSE are the copies from `.initialData/formcomp-0.4.0/` (`src/lib/assets`
gone, favicon in `static/`); `diff -r` on `src` is empty. `package.json`:
0.4.0's fields (version, description, license, exports incl.
`./package.json`, `sideEffects`, `files`, `engines`, scripts,
peerDependencies) with the workspace's devDependency pins from upstream (vite
8, TS 6, vite-plugin-svelte 7, `@types/node` 22, kit 2.63) plus 0.4.0's
`jsdom` (its form-state unit tests) — 0.4.0's suites run on the workspace
toolchain, no own pins needed. Two ADDITIVE subpath exports stay:
`./conditions` (upstream FIX-15, `evaluateCondition` for `scoring.ts`) and
`./config-check` (`validateConfig` for `validate.ts`, which runs inside
`node scripts/seed.ts` where the main barrel's Svelte components cannot load).

App adaptations: `e2e/funnel.ts` and `e2e/quiz.e2e.ts` select
`input[name$="-<questionId>"]` (radio names are prefixed with the form
instance id; the submit payload still carries `questionId`, the submit spec
is unchanged); `QuizForm.svelte` renders `<MultiStepForm>` client-only
(`{#if browser}`) behind a `min-h-[28rem]` `aria-busy` placeholder so a
resumed quiz never paints step 1 and then swaps (the intro copy stays SSR;
perf and a11y e2e green as-is); storage resets after a successful submission
(L-5's wish) with `x-quiz-attempt` still per mount — no quiz e2e expected a
persisted form after submit. `validateForPublish` now includes
`validateConfig`, so the seeds, the save/publish gate and the editor share
one rule; `seed-quizzes.spec.ts` asserts both seeded quizzes validate with
zero warnings. Verified by grep, unused here: `renderMode: 'inline'`,
`TranslateFn` params, number clamping (no `number-input` / `range` in either
seed), `onFormComplete` as transport, `SubmitError` / `onSubmitError`.
`CaptureForm.svelte`'s imports (`TextInput`, `ConsentCheckbox`,
`questionStatus`, `HONEYPOT_FIELD`) still exist in 0.4.0's barrel.

### Spec files removed or narrowed (DoD 3)

Removed: `src/lib/server/headers.spec.ts` and `e2e/headers.e2e.ts`
(fully folded into `security-headers.spec.ts` / `security.e2e.ts`), the
formcomp 0.3.0 `tests/` (replaced by 0.4.0's). Dropped cases: the six
launch-check table cases and one `it` for the local C-1/H-7 rules (upstream
owns them), the two M-3 clamp cases and the M-4 card-pin case (FIX-10),
upstream's `flattenStepResponses` case (function removed). Nothing is
`.skip`ped beyond the pre-existing `skipIf(!PROXY)` driver-parity suite and
the pre-existing perf `raster images…` skip under `IMAGE_PROVIDER=direct`.

### Inherited backlog (upstream's deferred list, verbatim numbering)

From the 2026-09-05 whole-project review, not in FIX-18's scope:

- **#7** A settings-table read failure 500s every public page (no fallback in the request-scoped loader).
- **#9** Content import can publish an unrenderable quiz (the CLI path bypasses the admin render check). *Narrowed here: `validateForPublish` now includes formcomp's `validateConfig`, but the CLI import still does not call it.*
- **#10** `checkout.session.expired` is unhandled — stuck `pending` orders hold stock; no expiry sweep.
- **#12** Neon pool of one connection versus Vercel Fluid Compute.
- **#13** Nightly backup trusts the runner's ambient `pg_dump`; retention can erase every good dump.
- **#14** e-Factura drain has no submit-then-persist idempotency contract (latent while the submitter is the no-op).
- **#15** `invoices.issued_at` has no index although the export comment claims one — goes through `concurrent-indexes.ts`.
- **#16** CI gate does not run everything it claims, and a red e2e is invisible (`continue-on-error`, no summary).
- **#17** E2E coverage gaps the audit listed remain open.
- **#18** Untriaged low findings from the phase reviews that are real defects (bundle).
- **#19** CSP lacks `default-src`; consent cookie unversioned and never `Secure`.
- **#20** STATE/CHANGELOG end state — addressed by upstream's FIX-18 section and this one.

Plus the per-phase "deferred on purpose" items in the FIX-11…FIX-15 CHANGELOG
entries (manual "mark as submitted", AWB labels in the media bucket, ANAF
validator not called from the build, `attention` enrollment status,
`steps_hash` backfill, a launch-check rule for `RESEND_WEBHOOK_SECRET`,
bounces on `email_log`, a `pending/` probe, sweeping abandoned `pending/`
objects, TOTP for admins). Accepted advisories (`pnpm-workspace.yaml`
`auditConfig.ignoreGhsas`): GHSA-w3rx-r6r6-pgpr and GHSA-5p2g-fcmc-qvqq
(image-size ≤ 2.0.2, no published fix; mitigated by `disableTypes` in
`media/service.ts`) — plus, below the gate's level, GHSA-67mh-4wv8-2f99
(esbuild via drizzle-kit, moderate) and GHSA-pxg6-pf52-xh8x (cookie via kit, low).
Noticed, not changed: SvelteKit 2.70 deprecates `kit.csrf.checkOrigin`
(build-time warning only).

## Verification (BS-11)

Real command output from this run (container, compose stack on 5434 / 9010 /
9011, `EMAIL_DRYRUN=true`, mocks everywhere):

- `git log --merges -1`: `cd0b58f` — parents `a6368cf` (betterSleep) and
  `8d8146e` (better-base-2026-09-05); `git merge-base HEAD better-base-2026-09-05`
  → `8d8146e`; `git grep -nE '^(<<<<<<< |>>>>>>> )'` → empty.
- `pnpm gate` (= `pnpm lint && pnpm check && pnpm test:unit && pnpm audit
  --prod --audit-level=high`): exit 0. lint clean (prettier + eslint);
  svelte-check: formcomp 481 files, web 3809 files, 0 errors 0 warnings;
  test:unit — web 148 files, Tests 1457 passed | 4 skipped (1461); formcomp 9 files, Tests 146 passed (146)
  (upstream at FIX-18: 1275; local at BS-10: 955 — both suites are present).
  `pnpm audit --prod --audit-level=high`: exit 0, "4 vulnerabilities found — Severity: 1 low | 1 moderate | 2 high (2 ignored)" — the two
  ignored highs are the accepted image-size advisories, the moderate/low pair
  is below the level (see "Inherited backlog").
- `packages/formcomp`: version 0.4.0; `diff -r .initialData/formcomp-0.4.0/src
  packages/formcomp/src` → empty; `pnpm --filter formcomp test:unit` 9 files /
  146 tests passed; `pnpm --filter formcomp test:e2e` 46 passed (27.5 s).
- Drizzle: `git diff --stat better-base-2026-09-05 -- drizzle` →
  only `0028_bettersleep_columns.sql` (+6), `meta/0028_snapshot.json`,
  `meta/_journal.json` (+7). The SQL is the six former 0020/0021 statements.
  Fresh `better_sleep` (dropped + created on this project's volume) →
  `pnpm db:migrate` "migrations applied successfully", `site_settings_updated_by_idx`
  created (concurrent) → `pnpm db:check` "Everything's fine" → `pnpm storage:init`
  (media bucket + private `bettersleep-fiscal`) → `pnpm db:seed`: 1 pillar,
  3 pages, 15 placeholder settings, 4 nurture sequences, archetype quiz
  ensured, "Initial content from common, sleep: 73 imported, 0 failed",
  3 demo articles / 1 demo quiz / 3 demo products created (draft) → second
  `pnpm db:migrate` no-op ("present site_settings_updated_by_idx") →
  `pnpm db:status` "up to date (29 migrations applied)".
- Single site: `grep -rn "SITE_ID=life\|sites/life\|better_life\|funnel-life"
  apps/ scripts/ .github/ deploy/ docker-compose.yml CLAUDE.md docs/*.md`
  (CHANGELOG excepted) → empty; `messages/` holds `ro.json` only;
  `project.inlang` → `"locales": ["ro"]`.
- Builds: adapter-node ("Using @sveltejs/adapter-node … done", inside
  `pnpm test:e2e`) and `DEPLOY_TARGET=vercel DB_DRIVER=neon pnpm build`
  ("Using @sveltejs/adapter-vercel … done", exit 0). Both print SvelteKit's
  `kit.csrf.checkOrigin` deprecation warning only.
- `pnpm test:e2e` (adapter-node build + the single preview server on 4173,
  chromium installed via `playwright install chromium`): 57 passed, 1 skipped
  (the pre-existing perf `raster images…` skip under `IMAGE_PROVIDER=direct`),
  0 failed, 30.1 s — upstream's `security` / `settings` / `admin` / `media` /
  `analytics-consent` and the local `landing` / `quiz` / `perf` / `a11y`
  alike. The first run had exactly one failure — upstream's blurhash case
  read the demo card's lazy cover below the fold of the 36-product grid —
  fixed by scrolling it into view (the BS-6 fix ported to `security.e2e.ts`),
  spec re-run 4/4, then the full suite again green.
- `pnpm launch:check --dev`: "launch:check — target node, SITE_ID sleep,
  --dev: OK (image probe skipped: IMAGE_PROVIDER=direct has no transforms to
  probe; fiscal privacy probe skipped: --dev; database checks skipped: --dev)".
- Both sides' behaviour, spot-checked in the green runs: the tied-answers
  quiz e2e (`quiz.e2e.ts:222`, H-1/L-16) ✓; `GET /%61dmin/…` → 303 / 401
  (`hooks.server.spec.ts`, `security.e2e.ts:27`) ✓; partial refunds
  (`refunds.spec.ts`) ✓; mock-gateway checkout → 400 in a live env
  (`live-guard.spec.ts`) ✓; unsubscribe clears `confirmed_at` (`crm.spec.ts`,
  one surviving case with the H-2 assertions) ✓; `import_key` re-import
  idempotent and `--overwrite` honoured in one mechanism
  (`sleep-content.spec.ts`, `content.spec.ts`, `init.spec.ts`) ✓.
- Not done: nothing from the phase plan. Not run: `pnpm test:neon` (no wsproxy
  in this container; the ported CI `neon` job runs it).

## Remediation FIX-18 (high findings, launch checklist and the dropped FIX-10 item of the 2026-09-05 review — batch 2, phase 10, 2026-09-05)

See `docs/STATE.md` § "Closed by FIX-18" for this phase (its verification,
the accepted advisories and the deferred list); the next phase moves that
section here when it writes its own. In one line: the 0024-backfilled VAT
schedule is a launch problem and an admin warning until re-saved,
`launch:check` refuses a production env on dry-run email, Resend calls carry
the `email_log` key as `Idempotency-Key`, sanitize-html/SvelteKit/postcss/
nanoid patched with `pnpm audit --prod --audit-level=high` in the gate
(image-size has no fix — parsers disabled, ids accepted), settings saves are
audited and the IBAN mod-97 checked, the checklist names the real secrets
and the `ci.yml` migrate job, and a paid order with a refund exceeding its
stornos is `invoice-missing`. No migration, no new env; new script
`pnpm gate`.

## Remediation FIX-17 (medium findings of the FIX-12…16 phase reviews — batch 2, phase 9, 2026-09-05)

Moved verbatim from `docs/STATE.md` by FIX-18.

Plan: the FIX-17 phase plan under `docs/fixes/`. Five test-first commit pairs
(`git log`: `test(…)` then `fix(…)`/`feat(…)`). **No migration**, no new env.

- **e-Factura parked rows had no way back** (FIX-12 review) —
  `requeueParkedSubmission({db}, invoiceId, {orderId?})`,
  `requeueAllParkedSubmissions`, `listParkedSubmissionsForOrder` in
  `modules/invoice/submissions.ts` (`UPDATE … SET status='pending',
  attempts=0, next_attempt_at/error/claimed_at=NULL WHERE status='failed'`);
  admin-only `?/requeue` on `/admin/orders/[id]` (button "Repune în coada
  ANAF" under a parked document, audited as `efactura-requeue`, scoped to the
  order's documents, in the authz route manifest); **new script**
  `pnpm efactura:requeue -- --all | <invoiceId>` (root + web
  `package.json`). DEPLOYMENT §7/§9, RUNBOOK, LAUNCH-CHECKLIST updated.
- **Nurture reseed never re-sent a re-added step** (FIX-13 review) —
  `replanSequenceSends` also selects rows cancelled as `replanned` and, when
  the step index exists again, UPDATEs them back to `pending` with the new
  `scheduledAt`/`stepsHash`, `attempts: 0`, `lastError: null` (the unique
  `(enrollment_id, step_index)` index means such a step can never get a
  second row).
- **Chat inactivity timer defeated the retry** (FIX-14 review) — the
  watchdog is two-phase: until the first stream event only a hard cap of
  `firstEventTimeoutMs` = `timeoutMs × (maxRetries + 1) + inactivityMs`
  (55 s by default, under `maxDuration = 60`) is armed, so the SDK's own
  `timeout`/`maxRetries` run as configured; the 15 s inactivity timer is armed
  from the first event on. `chat/README.md` rows corrected.
- **Upload confirm trusted any key** (FIX-15 review) — `confirmUpload`
  returns `not-found` / "not a pending upload" for any key outside
  `PENDING_PREFIX` before touching storage.
- **Request id adopted a client `x-vercel-id` everywhere** (FIX-16 review) —
  `resolveRequestId(headers, random, { onVercel })` adopts the header only
  with `env.VERCEL` set (threaded from `hooks.server.ts`) and only when it is
  a `[A-Za-z0-9:-]{1,128}` token; otherwise a UUID. The old hook assertion
  ("echoes the x-vercel-id") asserted the defect and was replaced.

Deferred / disagreed: nothing. Not in scope and untouched: everything else
in those review verdicts (all rated low or informational).

### Verification (FIX-17)

- `pnpm lint && pnpm check && pnpm test:unit`: green — 131 files, 1245 tests
  passed, 4 skipped (the pre-existing `skipIf(!PROXY)` driver-parity suite).
  One flaky `migrate-script.spec.ts` hook timeout under the full parallel run
  passed on re-run alone (5 s) and in the second full run.
- Builds: adapter-node and `DEPLOY_TARGET=vercel DB_DRIVER=neon` both green.
- Both sites boot from the adapter-node build (`SITE_ID=sleep` / `life`):
  home 200, `/api/health` 200 with the site name; a request carrying
  `x-vercel-id: spoofed` gets a UUID `x-request-id` back.
- `pnpm efactura:requeue` smoke-tested against the dev database: usage error
  and unknown invoice exit 1, `--all` reports the count (0).

## Remediation FIX-16 (audit 2026-09-03 P0 #5 + Ops & platform, P2 migration contract / pins / health / secrets / docs — batch 2, phase 8, 2026-09-05)

Moved verbatim from `docs/STATE.md` by FIX-17.

- **P0 #5 — no gate, no ordering**: `.github/workflows/ci.yml` (`gate` on
  every PR/push with Postgres + MinIO, fresh-db `db:migrate`, `db:check`,
  `test:unit`, both builds, `launch:check --target=vercel`; `e2e` on PRs
  non-blocking; `migrate` needs `gate`, main only, `environment:
  production`, per-site concurrency, `--ignore-scripts --filter web`,
  fails closed; `deploy` needs `migrate`, `vercel pull/build/deploy
  --prebuilt --prod`). `migrate.yml` deleted; `deploy/sites.json` is the
  matrix (sleep entry). DEPLOYMENT §12 rewritten; checklist box added.
- **Ops: PII in the error log** — `redactQueryParams` strips the
  `params:` block from message and stack; `requestId` on the line;
  `handleRequestId` outermost hook (`x-vercel-id` or UUID → `locals`,
  echoed as `x-request-id`, shown on the error page); optional
  `ERROR_REPORT_URL` sink via `@vercel/functions` `waitUntil`;
  `LOG_REQUESTS` request line (default on for adapter-node).
- **Ops: launch:check blesses a mock shop** — empty `STRIPE_SECRET_KEY`
  fails outside `--dev`; `DB_DRIVER=neon` on `--target=node` fails;
  warnings for vercel-without-neon, `DB_POOL_MAX > 2` on neon, no
  `ERROR_REPORT_URL`. `.env.example` `CRON_SECRET` / `DB_POOL_MAX` comments.
- **Ops: `maxDuration`** — verified landed in FIX-13 (four cron routes +
  Stripe webhook export `config = { maxDuration: 60 }`).
- **Ops: no backup/restore** — `scripts/backup.sh` (dump + rclone sync,
  30/90-day retention, fiscal never expires, `--dry-run` under test),
  `backup.yml`, `docs/RESTORE.md` (rehearsed locally: dump → fresh db →
  `db:status` up to date → `launch:check` OK), R2 lifecycle guidance,
  checklist box = 7 green nights + one verified restore.
- **Ops: Neon path edges** — the on-connect `SET` is `applyNeonStatementTimeout`
  (logs, never rejects unhandled); `pnpm db:role-timeout` (`ALTER ROLE
  current_user SET statement_timeout`, idempotent, integration-tested);
  `DB_POOL_CONNECTION_TIMEOUT_MS=15000` documented for Vercel; `/api/health`
  = liveness (no I/O, site + commit + chat kind), `/api/health/ready` =
  readiness (503 on a dead dependency; e2e funnel checks both).
- **P2 migration contract** — `docs/MIGRATIONS.md`; `db:migrate` =
  `scripts/migrate.ts` (polled `pg_try_advisory_lock(hashtext('better-base-migrate'))`
  → `drizzle-kit migrate` → `scripts/migrate-concurrent.ts`); the
  `site_settings.updated_by` index ships through the concurrent path
  (`concurrent-indexes.ts`); `db:check` in the gate. Proven by racing two
  script runs on a fresh scratch database. Note: a BLOCKING advisory lock
  deadlocks against `CREATE INDEX CONCURRENTLY` (the waiter holds a
  snapshot), hence the poll.
- **P2 toolchain pins** — root `engines` `>=22.18 <23 || >=24`,
  `.node-version` 22 (CI `node-version-file`; Vercel set to 22.x by hand),
  `@types/node` 22 in web AND formcomp, formcomp on vite 8 / TS 6 /
  vite-plugin-svelte 7 / kit 2.63 (check + tests green), `pnpm dedupe` (one
  vite, one TypeScript, one `@types/node` in the lockfile),
  `postgres:16.15`, MinIO release tag, actions pinned to SHAs,
  `renovate.json`, `ENABLE_EXPERIMENTAL_COREPACK` + "no `NODE_ENV`"
  documented.
- **P2 health & logs** — above. **P2 secrets on the command line** —
  `user:create` prompts (no echo) or `--password-stdin`; `--password` refused
  on a TTY; runbook lines and `scripts/dev-run.sh` updated.
- **P2 docs** — this split; `docs/NEXT-VERCEL-NEON.md` merged into
  `docs/RUNBOOK.md` and deleted; root `README.md` + `CLAUDE.md`;
  `apps/web/README.md` replaced; imgproxy-era statements corrected in
  `ARCHITECTURE.md` (compose profiles) and flagged in `LAUNCH-DRY-RUN.md`.

Deferred / not done in this phase: the first Actions run and the Vercel
dashboard flips (human, above); no Cloudflare-provider rehearsal (needs a
zone). Nothing in the phase plan was disagreed with.

Verification (FIX-16): recorded in that phase's independent review verdict
(runner state); the gate, both builds and both site boots were green at the
phase boundary.

## Remediation FIX-15 (audit 2026-09-03 P1 "Media, content & blog" ×3, P1 hreflang, P2 quiz / content / media-ref / `?page=` — batch 2, phase 7)

Quarantine confirm, safe re-seed, pillar-gated detail pages + sitemap,
locale truth, quiz safety, media refs + paginated library. One session,
test-first per group (`4c11236` → `ba3443a` quarantine + finalize + SVG allowlist,
`5c6404d` → `b3d98ee` create-only seed / import overwrite / atomic import /
deterministic export / strict parseBundle, `454e435` → `fc9ead3` visibility +
sitemap + `?page=`, `af66ecf` → `22b33cf` hreflang, `9bfc0df` → `9af3f28` quiz
safety, `7a40a03` → `38bf61e` media refs + pagination). **No migration.**

**New scripts:** `pnpm seed:base` (pillars, legal pages, placeholder
settings, nurture definitions, initial content — safe on a live site),
`pnpm seed:demo` (demo articles/quiz/products, create-only), `pnpm db:seed`
= both (`scripts/seed.ts base|demo|all`). `pnpm content import|import-dir
--overwrite` replaces existing slugs (default: skip). **New env / flags:**
none. **New constants:** `PENDING_PREFIX = 'pending/'` + `pendingKeyFor`
(media/validation), `IMMUTABLE_CACHE_CONTROL` (`src/lib/server/media-objects.ts`),
`MEDIA_PAGE_SIZE = 48`, `DEFAULT_NUMERIC_BOUND = 1000` (quiz scoring).
**New files:** `src/lib/server/media-objects.ts` (`finalizeMediaObject`,
framework-free so the seed/content CLIs run it), `src/lib/util/page.ts`
(`parsePageParam`, `pastLastPage`), `src/lib/modules/quiz/media-ref.ts`,
`src/routes/admin/(shell)/media/library/+server.ts` (picker pages),
`src/lib/messages.spec.ts` (ro/en key parity), route specs
`src/routes/(public)/blog/blog-routes.spec.ts` and
`src/routes/(public)/quiz/quiz-routes.spec.ts` (real loads as the sleep
site, `$lib/db` + `$lib/server/site` mocked like the sitemap spec).
`packages/formcomp` gains a `./conditions` subpath export (the pure
`evaluateCondition`), so the scoring engine evaluates conditions without
pulling `.svelte` into node.

**Storage layout (documented in DEPLOYMENT.md §5 and the media README):**
`pending/<uuid>.<ext>` — presigned uploads, NEVER served (MinIO bucket
policy now carries an explicit `Deny s3:GetObject` on `pending/*`; on R2 a
WAF rule on the media host, LAUNCH-CHECKLIST has the curl check);
`uploads/<yyyy>/<mm>/<slug>-<8 hex>.<ext>` — served originals minted by
confirm; `seed/…` — demo covers. Every served image goes through
`finalizeMediaObject`: rasters are a `CopyObject` (`MetadataDirective:
REPLACE`) from the pending key with `Cache-Control: public,
max-age=31536000, immutable`; SVGs are re-written sanitized with
`Content-Disposition: attachment` (+ the cache header); the pending object
is deleted. `storage.putObject(key, body, mime, headers?)` and the new
`storage.copyObject(from, to, mime, headers?)` replace
`setContentDisposition` (gone).

**Behavior changes the next phase must know:**

- `requestUpload` returns a `pending/` key; `confirmUpload` returns a row
  whose `key` DIFFERS from the ticket key (the browser client already used
  the returned row). An "SVG" upload that is not an SVG document is refused
  (`invalid-mime`, detail `not an SVG`) instead of stored. `sanitizeSvg`
  drops `<style>` and any attribute whose value has `@import` or a non-`#`
  `url(…)`; `fill="url(#g)"` survives. `media.spec`'s fake transformer is
  keyed by the filename slug the served key embeds (the key is minted at
  confirm).
- Demo seeds are create-only and return the number CREATED (0 on re-run);
  `seedDemoQuiz` still returns the slug. `importContent` returns `action:
  'skipped'` for an existing slug (no media written) unless
  `options.overwrite`; the row + join rows are written in one
  `db.transaction`; `exportContent` orders media by key then id and pillars
  by `pillars.sort`; `parseBundle` rejects unknown keys at every level
  (allowed keys derived from the drizzle tables minus
  `BUNDLE_EXCLUDED_COLUMNS`, so a new column still round-trips). `init.ts`
  prints `–` lines for skipped files. Three old assertions that encoded
  overwrite-by-default (`init.spec` site-overrides-common and idempotent
  re-run, `content.spec` quiz/product second import) now expect `skipped`
  and assert `updated` under `overwrite` — commit messages say so.
- `getBySlug(deps, slug, { pillarSlugs })` returns null when the article
  is tagged to none of them (admin callers omit it); `/blog/[slug]` passes
  the site's pillars. `getResultWithQuiz` returns `pillarSlug` and the
  result page gates on it like the quiz page. `listPublishedQuizzesForSitemap`
  feeds `/quiz/<slug>` entries into sitemap.xml. `/blog?page=` and
  `/admin/media?page=` go through `parsePageParam` (non-integers → 1) and
  404 past the last page.
- `SiteConfig.locales` is `['ro']` on both sites and is the single source
  for the subscriber locale AND hreflang: `hreflangAlternates` (`$lib/seo`,
  pure) emits entries only for >1 locale AND `'url'` in paraglide's runtime
  `strategy` — today nothing. The root layout load passes `site.locales`.
  `e2e/frontend.e2e.ts` now asserts zero `link[rel=alternate][hreflang]`
  and no `/en/` href (the old `/en/` assertion was the audit's bug).
- Quiz: `updateQuiz` on a PUBLISHED quiz validates the merged form +
  scoring with `validateForPublish` → `not-publishable` (admin editor
  renders it); `validateFormSchema` rejects unknown question types
  (`QUESTION_TYPES satisfies Record<QuestionType, true>`); `scoreQuiz`
  evaluates step/group/question conditions to a fixpoint
  (`visibleQuestions`) — hidden questions neither score nor count in
  `maxScore`; map answers coerced by type (arrays only for multi-select,
  each value once; arrays/objects elsewhere → 0); numerics accept
  numbers/numeric strings, clamped to `[min ?? -1000, max ?? 1000]`
  before multiplier and cap (`maxScore` stays `null` for an unbounded
  numeric — the bound is a safety cap, not a semantic max).
- Media refs: `mediaRefPattern(ref)` (`$lib/util/media-refs`) is a
  Postgres/JS regex used with `~` by the articles, products and (new)
  quizzes checks — titled refs `![a](media:ID "t")` count, `ID2` does not.
  `MEDIA_REFERENCE_CHECKS` = articles, products, quizzes (spec pins it).
  `listMedia(deps, { page, pageSize })` returns `MediaPage`;
  `loadLibraryImages(page)` returns `LibraryPage`; `MediaPicker` takes
  `library` (page 1) and fetches `/admin/media/library?page=N`;
  `imageSources`/`imgSources` accept `placeholder: false` (library and
  picker thumbs skip the blurhash decode); the product editor's cover and
  gallery thumbs come from `getProduct`'s own media rows (`productThumbs`).

**Closed by FIX-15:**

- P1 media "SVG sanitize at rest is bypassable; import/seed never
  sanitize" — closed (quarantine + finalize + allowlist; integration tests
  for the re-PUT after confirm, the pending 403, the cache header, the
  imported and seeded SVGs; svg unit spec).
- P1 media "`db:seed` / `content:init` overwrite live data" — closed
  (create-only demo seed, `seed:base`/`seed:demo`, import skip +
  `--overwrite`, DEPLOYMENT §4/§12 corrected).
- P1 media "Blog detail ignores pillar activity" (+ quiz result pages,
  quizzes absent from the sitemap) — closed.
- P1 "hreflang `en` points at Romanian pages" — closed with the honest
  option (no alternates on a single-locale site; policy in DEPLOYMENT §12).
- P2 quiz (publish-state save, scoring shape, hidden questions in
  `maxScore`, `?page=1.5` → 500) — closed.
- P2 content (import not atomic, export order, unknown bundle keys) — closed.
- P2 media refs (titled refs, quiz intros), unbounded admin library +
  per-row blurhash decode, missing `Cache-Control` on originals — closed.

**Deferred / not done, on purpose:**

- A launch-check probe for the `pending/` rule on the media host — the
  phase asks for documentation (DEPLOYMENT §5 + a LAUNCH-CHECKLIST curl);
  a probe would be the natural next step next to the fiscal privacy probe.
- Sweeping abandoned `pending/` objects (an R2 lifecycle rule is documented;
  locally they are harmless orphans).
- "Write-once storage freezes defective renders" from the same P2 bullet
  belongs to the invoice module (FIX-12 territory), not this phase.

**Verification (2026-09-05):** `pnpm lint && pnpm check && pnpm test:unit`
green (web: 121 files, 1189 passed, 4 skipped — the same 4 as FIX-14;
formcomp: 27 passed; the first full unit run failed only the admin route
manifest, which now lists `GET /admin/media/library`). `pnpm test:e2e`
(adapter-node build + both preview sites): 91 passed, 5 skipped, 2 failed —
`chat.e2e.ts` "rate limit surfaces as a friendly ro message" on both sites
(no 429 within 25 POSTs), a chat-limiter spec this phase does not touch;
the same two cases pass on an immediate targeted rerun against the same
build (`playwright test -g "rate limit surfaces"`: 2 passed), so it is
order-dependent in the full run. The hreflang, blog, media and quiz e2e
cases pass. The touched DB specs (media, content, seed, blog, quiz,
sitemap, blog/quiz route specs: 14 files, 114 tests) also pass under
`DB_DRIVER=neon` over the local proxy; `DEPLOY_TARGET=vercel pnpm build`
succeeds. No migration in this phase.

## Remediation FIX-14 (audit 2026-09-03 P1 "Chat" ×3, P2 mock provider undetectable — batch 2, phase 6)

Chat history parity, provider configuration, abuse bounds, observability.
One session, test-first per group (`e4f7ee6` → `f60486d` history parity,
`9c60ba2` → `305307a` provider configuration + stop frames + panel,
`79c5f1f` → `edf6731` IP-before-session + batched prunes + isolated sweep,
`e2e482d` → `911dd42` launch-check rule + boot line + health kind). No
migration.

**New env / flags:** none required. `ANTHROPIC_TIMEOUT_MS` default is now
20 000 (was 60 000; `.env.example` updated). `pnpm launch:check
--allow-mock-providers` acknowledges a live env (`EMAIL_DRYRUN=false`) on the
mock chat and/or courier provider. **New constants:**
`ANTHROPIC_MAX_RETRIES = 1` (was 2), `ANTHROPIC_INACTIVITY_MS_DEFAULT`
(15 s), `CHAT_MAX_TOKENS = 2048` (was 1024), `PRUNE_BATCH_SIZE` (5000,
`src/lib/server/prune.ts` with `deleteInBatches`). **New messages:**
`chat_reply_truncated`, `chat_reply_declined` (en + ro). **New file:**
`src/lib/modules/chat/server.spec.ts` (boot line). Chat README rewritten
(stream contract, history window, the provider-settings table with the
reasons, abuse bounds, observability).

**Behavior changes the next phase must know:**

- `ChatProvider.stream()` yields `ChatStreamEvent` (`{ delta }` |
  `{ stop: 'max_tokens' | 'refusal' }`) instead of strings; `ChatOutcome.stream`
  and `chatSseStream` take the same type. Hand-built fake providers in tests
  must yield `{ delta }` objects.
- SSE contract: deltas, then exactly ONE terminal frame — `{ done: true }`,
  `{ stop }`, or `{ error }`. A stream that closes without one is a broken
  reply: the panel marks the bubble failed with retry. A `stop` renders as a
  truncated/declined bubble (`data-stop`) with the same retry; a truncated or
  declined reply is NOT persisted as an assistant message.
- `capHistory` drops leading non-`user` turns after slicing; the history read
  is `ORDER BY created_at DESC, id DESC LIMIT 20` + reverse. In steady state
  (odd row count at call time) the provider sees 19 rows, never an
  assistant-first window. Two old assertions that expected the
  assistant-first 20-row window were corrected (commit message says so).
- Anthropic call: `thinking: { type: 'disabled' }` (chosen over
  `output_config: { effort: 'low' }` — deterministic output budget, every
  token visible; README), `max_tokens` 2048, `stop_reason` read from
  `message_delta`, 20 s timeout × 2 attempts (< `maxDuration = 60`),
  15 s stream-inactivity abort, one `formatServerError` JSON line per failed
  call with the SDK error class (`error.constructor.name` — the SDK leaves
  `name` at `Error`) and upstream status (`status: 0` for network errors;
  `path: /api/chat`).
- `handleChatMessage` consumes the IP counter BEFORE `resolveSession`, then
  the session counter; a forbidden token now also costs an IP slot; a
  cookieless caller past the cap creates no session row.
- `pruneChatSessions(db, now, retentionDays, batchSize)` and
  `pruneNurtureEnrollments(db, cutoff, batchSize)` loop `DELETE … WHERE id IN
  (SELECT … LIMIT n)`. `runRetentionSweep(db, now, overrides?)` runs each
  pruner in its own try/catch; `RetentionSweepResult.failures` lists
  `{ step, message }` (count 0 for that step, one `console.error` line);
  `/api/cron/chat-prune` answers 500 and `pnpm chat:prune` exits 1 when a
  step failed. `pruneStaleRateLimits`/`pruneProcessedEvents`/
  `pruneMatchedPendingRefunds` are still single statements (small tables,
  not in the phase).
- `/api/health` body gains `chatProvider: 'mock' | 'anthropic'`; the chat
  barrel logs `chat provider: <kind>` once when it constructs the singleton.
  `launchCheckProblems(env, { …, allowMockProviders })`: with
  `EMAIL_DRYRUN=false`, `CHAT_PROVIDER !== 'anthropic'` or
  `COURIER_PROVIDER !== 'sameday'` is a problem unless the flag is set
  (production-only rule, next to the `sk_test_` one).

**Closed by FIX-14:**

- P1 Chat "History window can start with an assistant turn" — closed
  (`capHistory` parity + bounded newest-first read; unit + integration).
- P1 Chat "Provider call misconfigured for this workload" — closed (thinking
  disabled, higher cap, stop frames, error log line, 20 s/1 retry,
  inactivity timeout, panel failed-on-close-without-done; provider unit tests
  through the fake-fetch seam, SSE unit test, service integration test, two
  chat e2e cases).
- P1 Chat "Cookieless POSTs insert session rows before the limiter; retention
  deletes in one statement" — closed (IP counter first; batched prunes for
  chat sessions and nurture enrollments; isolated sweep steps; integration
  tests incl. 12 000-row prune and a failing-pruner run).
- P2 "Mock chat provider in production is undetectable" — closed (launch-check
  rule + `--allow-mock-providers`, boot line, health kind; courier covered by
  the same rule).

**Deferred / not done, on purpose:**

- Batching the three remaining single-statement pruners (rate-limit
  counters, processed events, matched pending refunds) — not in the phase;
  their tables are bounded by their own windows.
- A retry that re-asks with a "shorter answer" hint after a `max_tokens`
  stop — the panel re-sends the same question; the copy asks the visitor to
  retry for a shorter answer.

**Verification (2026-09-05):** `pnpm lint && pnpm check && pnpm test:unit`
green (web: 113 files, 1142 passed, 4 skipped — the same 4 as FIX-13;
formcomp: 27 passed). `pnpm test:e2e` (adapter-node build + both preview
sites) first failed only on the funnel's exact-match `/api/health` assertion,
which now includes `chatProvider: 'mock'`; after that change the two funnel
specs pass on the same build (2 passed) and the full run was 91 passed,
5 skipped with those two as the only failures — the preview log shows the
`chat provider: mock` boot line. The touched DB specs (chat, retention,
nurture: 54 tests) also pass under `DB_DRIVER=neon` over the local proxy;
`DEPLOY_TARGET=vercel pnpm build` succeeds. No migration in this phase.

## Remediation FIX-13 (audit 2026-09-03 P1 "Email, CRM & nurture" ×4, P2 nurture queue frozen at enrollment, Ops `maxDuration` — batch 2, phase 5)

Mail and queue semantics. One session, test-first per group (`c924879` →
`19d90f8` email-log semantics, `7b1b5e9` → `61cea16` drain skipped
semantics, `a1486e3` migration, `3a871c5` → `02b4960` unsubscribe/confirm/
consent/CSRF, `fd11206` → `3cca0a3` transport classification + webhook,
`d2da7ae` → `1009e4d` queue re-planning, then `maxDuration` + docs).
Migration `0027_mail_queue` (additive, nullable: `email_log.headers` jsonb,
`nurture_sends.steps_hash` text).

**New env var:** `RESEND_WEBHOOK_SECRET` (Resend endpoint signing secret,
`whsec_…`; the route answers 503 without it — not required at boot, not a
launch-check rule; LAUNCH-CHECKLIST carries the step). **New route:**
`POST /api/webhooks/resend`. **New constants:** `EMAIL_SENDING_STALE_MS`
(10 min), `NURTURE_SEND_PACE_MS` (500), `NURTURE_STALE_SEND_HOURS` (48),
`CONSENT_TEXT_VERSIONS`, `RESEND_WEBHOOK_TOLERANCE_SECONDS` (300). **New
messages:** `newsletter_confirm_prompt/button`, `unsubscribe_confirm_prompt/
button`, `admin_nurture_retry`; `newsletter_already` removed (the branch was
the oracle). **Admin audit action:** `nurture-retry`. **Cron JSON:** the
nurture drain answers a `stale` counter (DEPLOYMENT §9/§12 samples updated).

**Behavior changes the next phase must know:**

- `shouldSkipResend(row, { dryRun, now })` — signature changed (row + sender
  mode). `EmailSender` exposes `dryRun`; hand-built fakes need the field.
  `SendEmailOutcome`'s `error` variant carries `retryable`.
- `RenderedEmail.headers` (optional) flows into `email_log.headers` and the
  Resend body; only the `nurture` template sets it (`listUnsubscribeHeaders`).
- `unsubscribeByToken` clears `confirmed_at`; `revokeConsentsByEmail(deps,
  email, 'bounce' | 'complaint')` does the same for provider feedback.
  `ConsentRecord` gains optional `ip`/`userAgent`/`consentTextVersion`
  (jsonb, no migration); `applyConsents(…, evidence?)`, `upsertSubscriber`/
  `requestNewsletterSignup`/`claimQuizResult` take `evidence`.
- `/unsubscribe/[token]` and `/newsletter/confirm/[token]` are GET-renders +
  POST-actions (single `default` action each — kit forbids mixing a default
  with named actions, and the RFC 8058 POST arrives at the bare URL).
  e2e/quiz.e2e.ts presses the buttons.
- **CSRF:** `kit.csrf.checkOrigin` is `false` in `vite.config.ts` (kit
  2.69 marks it deprecated in favour of `trustedOrigins`, which cannot admit
  an Origin-less request) and `handleCsrf` in `hooks.server.ts` re-implements
  the identical rule from `$lib/server/csrf.ts` with ONE exemption,
  `/unsubscribe/[token]` POST (the token is the credential). Hook-level tests
  in `hooks.server.spec.ts` cover parity and the exemption. If kit removes
  `checkOrigin`, the fallback is `trustedOrigins: ['*']` — which STILL blocks
  Origin-less requests, so the one-click POST would then need its own
  non-form content type or a `+server.ts` at a path kit does not check.
- `seedNurtureSequences` now re-plans mismatched pending rows inside a
  transaction per definition (`stepsHash` = sha256 of canonical JSON; jsonb
  does not preserve key order, hence canonical). NULL-hash rows (planned
  before 0027) are left alone — pre-launch there are none in prod.
- The drain's claim cancels stale rows (`cancelled`, `last_error='stale'`)
  under the same eligibility as the claim (active sequence + enrollment), so
  a paused sequence is judged at resume time; `closeEnrollmentIfDone` treats
  `failed` as open — an enrollment with a parked send stays `active`;
  `retryParkedSend` re-opens a legacy `completed` one.

**Closed by FIX-13:**

- **P1 `email_log` treats `dryrun`/`sending` as final** — reclaim rule in
  `shouldSkipResend` AND the reclaim `UPDATE … WHERE` (one winner under
  concurrency, proven with two concurrent callers); the drain accepts
  `skipped` only when the log row is `sent` (or `dryrun` while dry);
  `maxDuration = 60` on the four cron routes and the Stripe webhook.
- **P1 unsubscribe as GET side effect / no `List-Unsubscribe`** — GET renders,
  POST revokes (button + one-click), headers on every nurture email (logged in
  dry run too). Same pattern applied to the DOI confirm link.
- **P1 unsubscribe keeps `confirmed_at` / "already subscribed" oracle** —
  cleared on withdrawal (a re-grant sends a fresh DOI); the newsletter action
  answers `{ status: 'sent' }` for new and confirmed addresses. Consent
  evidence recorded (ip, UA, copy version).
- **P1 Resend errors unclassified / no pacing / no bounce feedback** —
  `EmailTransportError.retryable` (429/5xx/network/timeout retry, other 4xx
  park with the body), 500 ms pacing between live sends, Svix-verified
  webhook revoking + cancelling nurture.
- **P2 nurture queue frozen at enrollment** — stale grace (48 h), (enrollment,
  step) send order, steps hash + reseed re-plan, admin retry, failed keeps the
  enrollment active. DEPLOYMENT §12 states the Vercel Pro requirement for
  sub-daily crons.

**Deferred / not done, on purpose:**

- **`attention` enrollment status** — the plan offered it as an alternative to
  keeping `active`; `active` was chosen (no enum change, the drain's
  eligibility is unchanged, `listSequencesWithStats.activeEnrollments`
  includes enrollments waiting on a retry).
- **Backfilling `steps_hash`** for rows planned before 0027 — no production
  rows exist yet; NULL means "leave alone" and is documented in the README.
- **Launch-check rule for `RESEND_WEBHOOK_SECRET`** — not in the phase; the
  LAUNCH-CHECKLIST step and the 503 answer cover the gap until a later phase
  decides whether `EMAIL_DRYRUN=false` should require it.
- **Recording bounces on `email_log`** (by `providerId`) — the webhook only
  withdraws + cancels, as specified; a per-message delivery status column is
  a later phase.


**Verification (fix round 1, 2026-09-05):** the first gate run failed only on
`admin-authz.spec.ts` — the new `retry` action was not declared in the route
manifest (`1941cf9`, manifest row `retry: 'admin'`; the action already called
`requireAdmin` before reading the form). `pnpm test:e2e` then failed in
global setup on both site databases: `invoice_submissions` (0026) references
`invoices`, so the fiscal `TRUNCATE` was refused — it is now in the list
(`d79adfe`, test infrastructure only; this predates FIX-13). Results in this
round: `pnpm lint && pnpm check && pnpm test:unit` green (112 files, 1119
passed, 4 skipped); `pnpm test:e2e` (adapter-node build + both preview
sites) 89 passed, 5 skipped, 0 failed; `pnpm db:migrate` clean on a fresh
database (28 migrations, 35 tables) and on the populated dev database, with
`email_log.headers` and `nurture_sends.steps_hash` present on both.

## Remediation FIX-12 (audit 2026-09-03 P0 #4, P1 "Invoicing & e-Factura" ×6, P2 CSV hygiene / VAT category holes / write-once renders — batch 2, phase 4)

Fiscal content around a ledger that was already sound. Two sessions: the
first landed the VAT model, CUI checksum, CIUS-RO structured addresses,
share capital, B2B company seat, payer name, prepaid card payments, the
exemption-reason column and the golden fixtures (`cf9af7c` → `f61d8b3`,
`7d767c1` → `3208012`, migrations `0024_vat_model`, `0025_fiscal_content`);
this session landed SPV submission tracking, the private fiscal bucket
with renderer-versioned keys, CSV hygiene and the docs (`cecc740` →
`4e889fd`, `6951374` → `65f6039`, `fea1e2b` → `8659acf`, `2577ac7`,
`3d796de`; migration `0026_efactura_submissions`).

**New env vars:** `S3_INVOICE_BUCKET` (private fiscal bucket; default
`<S3_BUCKET>-fiscal` locally, required by `launch:check` under
`IMAGE_PROVIDER=cloudflare`, must differ from `S3_BUCKET`). **New tables:**
`invoice_submissions`. **New scripts:** `pnpm storage:fiscal-migrate`
(`scripts/fiscal-storage-migrate.ts`). **New cron route:**
`GET /api/cron/efactura-submit` (hourly at :37 in `vercel.json`;
DEPLOYMENT §9/§12). **New settings** (first session): `company.street`,
`company.city`, `company.county`, `company.postalCode`,
`company.shareCapital`, `invoice.vatStandardRates`; `products.vat_rate_bp`,
`order_items.vat_rate_bp`, the structured issuer/buyer address, capital,
exemption-reason, order/payment reference, payment method and `paid_at`
columns on `invoices`. `storage:init` and the e2e global setup now create
the fiscal bucket too.

**Closed by FIX-12:**

- **P0 #4 fiscal documents in the publicly bound media bucket** — documents
  live in `S3_INVOICE_BUCKET` (`getInvoiceStorage()`; download route,
  accountant export, admin re-send, Stripe webhook attachment and the cron
  all use it); `storage:fiscal-migrate` moves pre-FIX-12 objects out of
  the media bucket idempotently; `launch:check` refuses a cloudflare deploy
  without the bucket, refuses `S3_INVOICE_BUCKET == S3_BUCKET`, and probes
  that `${MEDIA_PUBLIC_BASE_URL}/invoices/…` is not readable (skipped under
  `--dev`, where the local media bucket is public by design). README and
  DEPLOYMENT §5/§7 corrected.
- **P1 one global VAT rate** — `products.vat_rate_bp` (allowlist), snapshot
  on `order_items` and `invoice_lines`, effective-dated
  `invoice.vatStandardRates` selected by `order.createdAt`, one
  `TaxSubtotal` per rate (first session).
- **P1 CUI shape-only / prefix not reconciled** — `isValidCui` (mod-11),
  `displayCui` at snapshot, prefix/registration mismatch in
  `missingIssuerSettings`, fixtures fixed (first session).
- **P1 XML not valid CIUS-RO for any RO address** — structured addresses,
  `CountrySubentity`/`PostalZone`, `SECTORn` city names, no buyer
  `PartyTaxScheme` under O, extended offline validator, two golden
  fixtures (first session). NOT run through ANAF's public validator from
  the build — LAUNCH-CHECKLIST carries that step; README/DEPLOYMENT say so.
- **P1 SPV submission untracked, XML rendered on a customer GET** —
  `invoice_submissions` written in the issuing transaction for every
  invoice and storno (backfilled as `pending` by migration 0026);
  `submitPendingEFactura` claims `FOR UPDATE SKIP LOCKED` with a 15-min
  lease, renders into the fiscal bucket, submits through the seam:
  `submitted` terminal with the ANAF index, thrown → doubling backoff
  (15 min → 6 h) and parked `failed` after 5 attempts, `skipped` (no
  enrollment) → not an attempt, deferred an hour. `ensureInvoiceDocument`
  no longer calls the submitter. `/admin/orders` → "De trimis la ANAF"
  with calendar days left (`efacturaDaysLeft`, Europe/Bucharest; red when
  negative). DEPLOYMENT §7 now states the duty (B2B 2024, B2C 2025-01-01,
  5 calendar days) instead of "when required".
- **P1 share capital** — `company.shareCapital`, `issuer_capital`, printed
  under Reg. Com. and in BT-33 (first session).
- **P1 B2B parcel address / B2C parcel name** — company seat in the form
  and snapshot, `customer_details.name` preferred (first session).
- **P2 CSV hygiene** — `util/csv.ts` (BOM, `= + - @ TAB CR` prefixed with
  `'`, delimiter-aware quoting) used by the accountant export (display
  number, buyer, CUI, storno ref) and the subscribers export; per-rate
  `baza_<r>`/`tva_<r>` columns; the month window is an indexed `issued_at`
  range on the Romanian calendar. `OrderReference`, payment reference,
  `PrepaidAmount`/means code 48 and "Achitat cu cardul la <data>" (first
  session).
- **P2 VAT category holes** — exemption reason in its own column; a zero
  rate on a registered issuer is rejected by the settings validator (first
  session).
- **P2 write-once storage freezes defective renders** — keys carry
  `INVOICE_PDF_RENDERER_VERSION` / `EFACTURA_RENDERER_VERSION` (both 2
  since FIX-12); submission state lives in the table, not in object
  existence.

**Deferred / not done, on purpose:**

- **Manual "mark as submitted"** for documents uploaded to SPV by hand: the
  phase names the queue, the cron, the filter and the seam, not an operator
  action. Until the real adapter exists every row stays `pending` (the
  no-op submitter answers `skipped`), so "De trimis la ANAF" is the
  operator's daily worklist rather than a ledger of what was uploaded. The
  next fiscal phase should add the action (order page, records the ANAF
  index) or the adapter — whichever comes first.
- **AWB labels** (`shipping-labels/`) still live in the media bucket. They
  are not fiscal documents and the audit finding is about invoices, but they
  carry a name and address too; the same move (`getInvoiceStorage`-style
  getter or the fiscal bucket) is a one-file change for a later phase.
- **ANAF public validator** not called from the runner (no live service
  from the build); recorded as a LAUNCH-CHECKLIST step for both golden
  fixtures and for the first real invoice.
- **`maxDuration` on the cron routes** (audit "Ops & platform") is FIX-13
  territory; `efactura-submit` follows the existing routes (bounded batch,
  no `config` export).

## Remediation FIX-11 (audit 2026-09-03 P1 shop & shipping, P2 courier call in the transaction — batch 2, phase 3)

A deliverable AWB, a self-healing sync, no dead ends. Closes the four
shipping P1s (Sameday adapter, shipment-sync starvation, courier-cancelled
AWB, status classification by substring) and the P2 "courier call inside the
shipment transaction" of `docs/AUDIT-2026-09-03.md`. Migration
`0023_shipment_lifecycle` (additive: `shipments.awb` nullable, new
`next_sync_at` / `error_count` (default 0) / `last_error`; the one-row-per-
order `shipments_order_id_uq` replaced by the PARTIAL
`shipments_order_id_active_uq` on `status not in ('cancelled','failed')`
plus a plain `shipments_order_id_idx`). No new env vars, no new settings.

**Closed by FIX-11:**

- **P1 Sameday adapter cannot produce a deliverable AWB** — Checkout
  sessions enable `phone_number_collection`; the webhook persists
  `customer_details.phone` into `shippingAddress.phone` (erasure already
  nulls the jsonb); `createShipmentForOrder` returns a typed
  `missing-recipient-data` (detail = the missing fields among phone, county
  = Stripe `state`, city, line1) BEFORE any courier call; the adapter sends
  the phone, takes the county from the address `state` only (no city
  fallback), sends `clientInternalReference` = order id, and every failure
  carries Sameday's bounded response body (`samedayFailure`, 600 chars) so
  the operator reads the actual reason on the order page. Admin: the error
  names the fields (localized) and links to a new address editor
  (`?/updateShippingAddress`, admin-only, in the authz manifest): trimmed,
  bounded fields, the courier's four required, and a `shipping-address-
  updated` event that names the CHANGED FIELDS only (never values — the
  trail outlives GDPR erasure). The stored phone shows in the address box.
- **P2 courier call inside the transaction** — creation is two-phase:
  (1) claim under the order lock — validate, insert a `creating` row,
  commit; (2) courier call with NO lock held (a NOWAIT lock on the order
  succeeds meanwhile — pinned by test); (3) record under the lock again:
  `registered` (awb, tracking) + the fulfillment walk, or `failed` with the
  courier's reason and an `awb-failed` event (a retry inserts a fresh
  claim; the failed row stays as history). A racing second click finds the
  claim (`created: false`); a claim older than
  `SHIPMENT_CREATING_STALE_MS` (5 min) with no outcome is failed with a
  "check the courier portal by order id" text and replaced. A refund that
  lands while the courier is registering (the claim counts as "nothing left
  the warehouse", fulfillment → cancelled) makes phase 3 cancel the fresh
  AWB with the courier and answer `order-not-shippable` — raced by test
  with a gated courier. `getShipmentForOrder` prefers the live row, else
  the latest replaced one; `applyRefundShipmentInTx` acts on the live row.
- **P1 shipment-sync starvation** — the sync polls only DUE rows
  (`next_sync_at is null or <= now`), oldest-synced first. A throwing
  lookup bumps `last_synced_at`, backs the row off exponentially
  (`syncBackoffMs`: 15 min × 2^(n−1), capped at 24 h), increments
  `error_count`, stores the bounded `last_error`, and writes a
  `shipment-sync-error` event on the order; a successful poll heals the
  row. Pinned with a batch of ONE: the throwing row no longer blocks the
  next one (the pre-fix code re-polled the same row forever). A
  `CourierAuthError` (Sameday login refused, or a 401/403 on a call — the
  adapter forgets its token) flags the row it hit (event + `error_count`,
  no backoff — the credentials are at fault) and ABORTS the run at error
  level; the result and the cron JSON carry `aborted: 'auth'`. The admin
  dashboard (`/admin`, new `+page.server.ts`) shows a "sincronizarea
  eșuează" banner with the count and the latest error text while any
  in-flight row has `error_count > 0` (`shipmentSyncHealth`).
- **P1 courier-cancelled AWB is a dead end** — a courier `cancelled` seen
  by the sync (the refund path closes its row in-tx, so it never reaches
  here) marks the row `cancelled`, writes `awb-cancelled-externally`, and
  steps a `shipped` order back to `packed` — a NEW edge that only
  `SHIPMENT_SYNC_ACTOR` may take (`canTransition(from, to, actor)`;
  `legalTransitions` and the admin transition action stay unchanged, pinned
  in `fulfillment.spec` and `orders-page.spec`). The partial unique index
  lets `createShipmentForOrder` register a replacement (new row, new AWB,
  its own shipping email); the refund rule then cancels the replacement,
  not the old row.
- **P1 status classification by substring** — `classifySamedayStatus`
  classifies on the numeric `statusId` through `SAMEDAY_STATUS_BY_ID`
  first, then on `statusState`/`status`/`statusLabel` through ANCHORED,
  diacritics-folded text rules with explicit negatives first (`nelivrat` →
  in-transit, never delivered; `anulat`, `retur`, `livrat`, `emis|creat`,
  the movement vocabulary), and logs any unknown text at warn level WITH
  the raw payload before mapping it to `in-transit`. `normalizeSamedayStatus`
  keeps its text-only shape. DEPLOYMENT §7 "Shipping" step 5 and the
  LAUNCH-CHECKLIST live-AWB box carry the capture-real-payload procedure
  (token + status curl → `tests/fixtures/sameday/`, extend the table).

**Deferred / noted:**

- `SAMEDAY_STATUS_BY_ID` ships with ONE row (1 = "AWB Emis"): no captured
  Sameday payload exists in this repo and the author would not invent ids.
  The text rules do the classifying until the live-AWB launch step fills
  the table from real answers; the warn line is the cue for each missing
  row.
- The stale-claim takeover can, when the process died AFTER Sameday
  registered the AWB, produce a second AWB at Sameday on the retry. The
  failed row's text and the DEPLOYMENT paragraph say to check eAWB by order
  id (`clientInternalReference`) first; the adapter has no "find by
  reference" call. Accepted for this phase.
- Trail growth is bounded, not zero: a poisoned AWB writes a
  `shipment-sync-error` per retry (≈ 10 in the first week, then daily);
  broken credentials flag one row per hourly run (the batch head) until
  fixed.
- Migrations note (for FIX-16): 0023 drops and creates its indexes
  in-transaction on `shipments` (small today); adopt the out-of-transaction
  path if the table grows before it lands.
- No new e2e (the phase lists none). The existing `settings.e2e` shipping
  flow now carries phone + county, as do every AWB-generating fixture
  (`orders-page.spec`, `shipment-label-route.spec`, `refunds.spec`,
  `shipment.spec`). The audit's e2e gap for a phone-less order stays open.
- `shipment.spec`'s old "a courier failure writes nothing" asserted the
  single-phase design the audit replaced; it now asserts the `failed` row,
  its reason, no transition, no email, and that the retry registers exactly
  one AWB (said so in the commit). Its parking helper touches only in-flight
  rows — setting a replaced row to `delivered` would create a second live
  row under the partial index.

**New:** columns `shipments.next_sync_at`, `error_count`, `last_error`
(`awb` nullable); shipment statuses `creating`, `failed`; order-event kinds
`awb-failed`, `awb-cancelled-externally`, `shipment-sync-error`,
`shipping-address-updated`; `ShippingAddress.phone`; services
`missingRecipientFields`, `REQUIRED_RECIPIENT_FIELDS`,
`updateOrderShippingAddress`, `shipmentSyncHealth`, `syncBackoffMs`,
`SHIPMENT_SYNC_BACKOFF_BASE_MS/MAX_MS`, `SHIPMENT_CREATING_STALE_MS`,
`SHIPMENT_REPLACEABLE_STATUSES`, `classifySamedayStatus`,
`matchSamedayStatusText`, `SAMEDAY_STATUS_BY_ID`, `samedayFailure`
/`samedayFailureMessage`, `CourierAuthError` / `isCourierAuthError`,
`canTransition(from, to, actor?)`, `SHIPMENT_SYNC_ACTOR` now lives in
`fulfillment.ts` (re-exported), `createShipmentForOrder(…, { now })`,
`syncShipmentStatuses(…, { now })`, `ShipmentSyncResult.aborted`,
`cancelShipmentBestEffort` returns the outcome and can close a row; mock
courier `trackFailures`; admin action `updateShippingAddress`, dashboard
`+page.server.ts`; messages for the editor, statuses, events and banner;
`CheckoutSession` created with `phone_number_collection`.

**Verification (builder run 2026-09-04):** `pnpm lint && pnpm check &&
pnpm test:unit` green from the repo root (apps/web 99 files, 923 passed, 4
skipped — the pre-existing `driver-parity` suite gated on `NEON_WS_PROXY`;
+37 new tests across `shipment.spec.ts`, `courier.spec.ts`,
`fulfillment.spec.ts`, `stripe-gateway.spec.ts`, `shop.spec.ts`,
`orders-page.spec.ts`, `shipment-sync-route.spec.ts`,
`dashboard-page.spec.ts`, `admin-authz.spec.ts`); `pnpm test:neon` 99 files,
927 passed, 0 skipped (the two-phase claim, the NOWAIT probe, the gated
courier race and the partial index all run through the WebSocket driver);
`pnpm db:migrate` + `db:status` clean on a FRESH scratch database (24
applied) and on one brought to 0022 through a trimmed journal copy and
seeded with 400 orders / 133 shipments (45 registered, 44 in-transit, 44
cancelled) before 0023 ran — every row kept, `error_count` 0 / `last_error`
and `next_sync_at` null everywhere, `awb` nullable, `shipments_order_id_uq`
gone, `shipments_order_id_active_uq` (partial) + `shipments_order_id_idx`
present, a `creating` claim next to a cancelled row accepted, a second live
row next to a registered one refused (23505), a `failed` row next to a live
one accepted; `DEPLOY_TARGET=vercel pnpm build` green; `pnpm test:e2e`
(adapter-node build + both preview sites) 89 passed, 5 skipped, 0 failed
across the sleep and life projects, the settings.e2e AWB flow included.
Test-first proven, not just ordered: the T1 spec commit (0a140fd) run
against the code before bfec952 fails 8 of 8 new tests (no typed error,
phone dropped, county became the city, body discarded); the T2 commit
(3a49dd7) before 7457711/fabfef7 fails 17 of 17 (no `creating` row within
2 s, no `error_count` column, `nelivrat` read as delivered, no sync-actor
edge, no `CourierAuthError`); the T3 commit (e8d3e4c) before 9fa407a fails 8
of 9 (the retry-from-failed guard already passed on the F2 service).
Sequence in `git log`: 0a140fd → bfec952; 3a49dd7 → 7457711 → fabfef7;
e8d3e4c → 9fa407a; 515d319 docs.

**New env vars:** none. **New tables:** none. **New migrations:**
`0023_shipment_lifecycle.sql`.

## Remediation FIX-10 (audit 2026-09-03 P0 #2 + #3, shop P1/P2 money & stock — batch 2, phase 2)

Money after the first payment. Closes the two refund P0s, the pending-order
P1, quantity-vs-stock P1 and the three small shop P2s of
`docs/AUDIT-2026-09-03.md`. Migration `0022_damp_santa_claus` (additive:
`orders.refunded_cents` backfilled from status, new `pending_refunds`, the
one-storno-per-invoice unique index replaced by a plain index + a `BEFORE
INSERT` trigger bounding Σ storno gross ≤ original). No new env vars. One
new setting key: `shop.allowAllPaymentMethods` (boolean, off, server-only).

**Closed by FIX-10:**

- **P0 #2 partial refund processed as a full one** —
  `handleChargeRefunded` reads `charge.amount` / `amount_refunded`
  (cumulative). Partial → `orders.refunded_cents = greatest(current,
  amount_refunded)`, a `refund-partial` trail event with the amounts, status
  stays `paid`, NO storno, fulfillment and the AWB untouched (the customer
  keeps the goods). Full → today's path plus `refunded_cents`; the storno
  reverses the whole invoice or only the REMAINDER after earlier partial
  stornos (`issueStornoForOrderInTx` locks the original row, sums what is
  reversed, and issues a single negative line at the original rate for
  anything short of the full negation — exact line negation is kept for the
  full case). Admin `/admin/orders/[id]` `?/stornoPartial` (admin-only, in
  the authz manifest) reverses `refunded_cents − Σ stornos` via
  `issuePartialStornoForOrder`; the operator types no amount, so the fiscal
  document cannot disagree with the money Stripe recorded. Work queue: a
  partially refunded order stays in `action` with a "rambursare parțială"
  badge; the detail page shows the refunded amount and the button with the
  exact amount it will reverse. `listOrders` aggregates stornos in subqueries
  (several per invoice now) and exposes `reversedCents` + `fiscalIncomplete`
  — ONE SQL definition shared by the `invoice-missing` filter and the badge
  (refunded with stornos short of the invoice counts as incomplete).
  `partialStornoLineAmounts` (vat.ts) is the only computed storno line: VAT
  extracted from the refunded gross with the same half-up rule, negated,
  integer bani, `0 - x` so a 0 % rate yields 0 not -0.
- **P0 #3 refund before its order lost** — an unmatched `charge.refunded`
  is recorded in `pending_refunds` (PK payment intent; charge id, charge
  amount, cumulative refunded amount, received/matched at, order id) and
  acknowledged as `refund-pending` (still exactly-once via the ledger).
  `createOrderFromSession` consults the row for its intent: a pending FULL
  refund creates the order `refunded` (invoice + storno, fulfillment
  `cancelled`, no stock taken, no confirmation email, no nurture); a
  PARTIAL one creates it `paid` with `refunded_cents` and the event, then
  proceeds normally. Both handlers take a transaction-scoped advisory lock
  on the payment intent (`pg_advisory_xact_lock(hashtext(…))`), so the
  refund and its session converge in either order AND under a concurrent
  race (`refunds.spec.ts` races them with `Promise.all`). Matched rows are
  pruned by the retention sweep after the 90-day ledger window
  (`pruneMatchedPendingRefunds`, `RetentionSweepResult.pendingRefundRows`);
  UNMATCHED rows are never swept — they surface in an amber "Semnale
  Stripe" box on `/admin/orders`. A refund with no payment intent at all
  stays `refund-unmatched` (nothing to key it on). `shop.spec`'s old
  `refund-unmatched` assertion for a refund with no order was asserting the
  bug and now expects `refund-pending` (said so in the commit).
- **P1 pending orders are a dead end** — the confirmation email and the
  nurture trigger fire ONLY for a `paid` order (a pending one is not paid
  yet; refunded/failed never will be). New handlers:
  `checkout.session.async_payment_succeeded` flips `pending → paid` in the
  `runOnce` shape (invoice, then email + nurture post-commit; `payment-
  succeeded` event) and, arriving BEFORE `completed`, creates the order paid
  from the session it carries (the later `completed` is a duplicate
  session); `checkout.session.async_payment_failed` marks it `failed`,
  restores the reserved stock (`stock + qty` in SQL, tracked products; NOT
  for an oversold order — its decrement was clamped so the true reservation
  is unknown, the trail says so), cancels fulfillment, and arriving first
  creates the order `failed` with no stock taken. A result for an
  already-settled order is `payment-already-settled`. Card-only default:
  sessions are created with `payment_method_types: ['card']` unless
  `shop.allowAllPaymentMethods` is on (`paymentMethodTypesFor`,
  `CheckoutSessionInput.paymentMethodTypes`, sent verbatim by the real
  gateway — captured through the fetch seam in `stripe-gateway.spec`).
  DEPLOYMENT §7 lists the four subscribed events and the default;
  LAUNCH-CHECKLIST has the events + a partial-refund rehearsal box.
- **P1 quantity vs stock** — `CartLine.maxQty` (tracked stock, null =
  untracked) and `available` now includes `qty ≤ stock`;
  `createCheckoutFromCart` refuses with `unavailable` and a detail naming
  the count (`Name (max N)`, language-neutral, rendered verbatim by `/cos`);
  `?/setQty` and the product page `?/add` clamp the line through the pure
  `clampLineToStock` (zero stock keeps the line at 1 and flagged, never
  silently deleted); `/cos` caps the qty input at the stock, shows
  "(maxim N buc.)" and a "redu cantitatea" line message.
- **P2 absolute stock write racing the webhook** — `updateProduct` gained
  `expectedStock` (optimistic `WHERE stock = loaded`; 0 rows →
  `stock-changed` with the current value, the WHOLE save incl. the retag
  rolls back) and `stockDelta` (`stock = stock + N` in SQL, tracked only).
  The product form posts the loaded value as a hidden guard, writes the
  absolute field only when the operator actually changed it, gains an
  "adaugă în stoc (relativ)" field, and re-bases its buffer on the saved
  stock. `stock.spec.ts` races both against a real webhook decrement:
  the absolute save is refused or lands harmlessly first (final stock is
  the sold-down value either way, never a phantom unit); the relative
  restock adds exactly N.
- **P2 completed session without a cart** — logged at error level with
  session id, amount, currency and intent; still an `empty-cart` ledger row
  (logged once, not on redelivery), listed for the admin
  (`listEmptyCartEvents`) in the same "Semnale Stripe" box.
- **P2 shipping display name / ETA unbounded** — registry `maxLength`
  (name 60, ETA 40; new validator code `too-long` + message) on the four
  shipping text keys; `shippingDisplayName` trims at Stripe's 100 as the
  last line of defense (60 + 40 + the parentheses would be 103).

**Deferred / noted:**

- The async-payment handlers were written as part of the webhook rewrite
  in `91596a1` (the P0 #3 fix reshaped `createOrderFromSession` and the
  post-commit path they share) and their spec (`async-payments.spec.ts`)
  followed in `d91b0f9`; the card-only registry key, checkout wiring and
  gateway parameter in that spec were test-first (`8a0d9cc`). The two P0
  regressions and the admin storno action are strictly test-first.
- No new e2e (the phase lists none); the audit's P2 "e2e gaps" for partial
  refund / async payment stay open for a later phase. The existing suite
  was re-run (see verification).
- **Migrations note (for FIX-16):** 0022 drops `invoices_storno_of_uq` and
  creates `invoices_storno_of_idx` + `pending_refunds_matched_at_idx`
  in-transaction (small tables today); the `refunded_cents` backfill is one
  `UPDATE … WHERE status = 'refunded'`. Adopt the out-of-transaction index
  path if `invoices` grows before it lands.
- Advisory locks are transaction-scoped (`_xact_`), so they are released at
  commit and safe behind a transaction-mode pooler (Neon's pooled endpoint)
  — verified under `DB_DRIVER=neon` in the verification run.

**New:** table `pending_refunds`; column `orders.refunded_cents`; setting
`shop.allowAllPaymentMethods`; order-event kinds `refund-partial`,
`payment-succeeded`, `payment-failed`; webhook outcomes `refund-partial`,
`refund-pending`, `payment-succeeded`, `payment-failed`,
`payment-already-settled` (and `order-created` now carries `status`);
invoice errors `nothing-to-storno`, `storno-exceeds-original`; services
`issuePartialStornoForOrder`, `reversedCentsFor`, `partialStornoLineAmounts`,
`clampLineToStock`, `paymentMethodTypesFor`, `listUnmatchedRefunds`,
`listEmptyCartEvents`, `pruneMatchedPendingRefunds`; admin action
`stornoPartial`; product-form fields `stockLoaded` / `stockDelta`; e2e
reset truncates `pending_refunds` with the order tables.

**Verification (builder run 2026-09-03):** `pnpm lint && pnpm check &&
pnpm test:unit` green from the repo root (apps/web 98 files, 886 passed,
4 skipped — the pre-existing `driver-parity` suite that only runs with
`NEON_WS_PROXY`; +33 new tests across `refunds.spec.ts`,
`async-payments.spec.ts`, `stock.spec.ts`, `vat.spec.ts`,
`orders-page.spec.ts`, `stripe-gateway.spec.ts`, `efactura.spec.ts`,
`retention.spec.ts`); `pnpm test:neon` green (98 files, 890 passed, 0
skipped — the advisory locks and `tx.execute` run through the WebSocket
driver); `pnpm db:migrate` + `db:status` clean on a FRESH scratch database
(23 applied) and on a POPULATED one brought to 0021 via a truncated journal
copy and seeded with 503 orders (73 refunded) plus an invoice + full storno
pair before 0022 applied — every refunded order backfilled to its total,
no non-refunded row touched, `invoices_storno_of_uq` gone,
`invoices_storno_of_idx` + `invoices_storno_bounded` present, a raw storno
past the original refused, `pending_refunds` present;
`DEPLOY_TARGET=vercel pnpm build` green; `pnpm test:e2e` (build + both
preview sites) green: 89 passed, 5 skipped, 0 failed across the sleep and
life projects. Test-first order in `git log`: d2c92f9 (P0 #2/#3 specs) →
91596a1 (fix); 7a7f553 (partial storno amounts) → dad5e28; 2bd9c0b (admin
storno action) → 281f569; d91b0f9 (card-only, stock, race, caps) → 8a0d9cc.

**Re-verification (builder run 2026-09-04, fresh context):** gate green from
the repo root (apps/web 98 files, 886 passed, 4 skipped — the `driver-parity`
suite gated on `NEON_WS_PROXY`); `pnpm test:neon` 98 files, 890 passed, 0
skipped; `pnpm db:migrate` + `db:status` clean on a FRESH scratch database
(23 applied) and on one brought to 0021 through a trimmed journal copy and
seeded with 503 orders (72 refunded), an invoice + full storno pair and a lone
invoice before 0022 ran — all 72 refunded orders backfilled to their total, no
other row touched, `invoices_storno_of_uq` gone, `invoices_storno_of_idx` +
`invoices_storno_bounded` present, and the trigger refused a raw storno past
the original, a one-ban overshoot after two partial stornos that exactly reach
the invoice, and a second full storno of an already reversed invoice;
`DEPLOY_TARGET=vercel pnpm build` green; `pnpm test:e2e` (build + both
preview sites) 89 passed, 5 skipped, 0 failed. Test-first proven, not just
ordered: the P0 spec exactly as committed in d2c92f9, run against the code at
102bfd7 (schema and migration in, webhook fix 91596a1 not yet applied), fails
6 of 7 tests — `refund-marked` where `refund-partial` is expected,
`refund-unmatched` where `refund-pending` is expected, `refundedCents` 0
after a full refund — while the session-first control passes on both.

**New env vars:** none. **New tables:** `pending_refunds`. **New
migrations:** `0022_damp_santa_claus.sql`.

## Remediation FIX-9 (audit 2026-09-03 P0 #1 + auth/GDPR/headers — batch 2, phase 1)

Closes the authorization, header and account-hardening findings of
`docs/AUDIT-2026-09-03.md` (P0 #1 and the "Auth, GDPR & frontend" P1 block).
Every fix landed test-first — the failing regression precedes its fix in
`git log` — and the table-driven authz spec makes the admin surface
closed-by-construction.

**Closed by FIX-9:**

- **P0 #1 encoded-path guard bypass** — `handleAdminGuard` now keys on
  `routeIdPathname(event.route.id)` (route groups stripped; null route → no
  guard, the 404 answers), never on the un-decoded `url.pathname`; the
  session lookup for `/api/invoices/` + `/api/shipments/` moved to the same
  basis. Hook-level harness in `src/hooks.server.spec.ts` (enters kit's
  request store via `@sveltejs/kit/internal/server`, runtime-resolved
  specifier because the entry's published types are not a module) + raw-fetch
  e2e against the built app (`e2e/security.e2e.ts`).
- **Defense in depth** — `requireStaff`/`requireAdmin` in `$lib/server/forms`
  (anonymous → 401, editor on admin-only → 403, narrowed return replaced
  every `locals.user!`); called FIRST in every admin action and every
  `+server.ts` under `/admin/**` and `/api/shipments/**`;
  `createEntityAction` takes `require: 'staff' | 'admin'`.
  `src/routes/admin-authz.spec.ts` is a MANIFEST the spec cross-checks
  against `import.meta.glob` both ways — adding an admin route/action
  without declaring who may call it fails the suite. NOTE: anonymous is now
  401 (was 403) on orders/export and the shipment label; the two old
  assertions conflated unauthenticated with under-privileged and were
  updated deliberately.
- **Security headers + CSP, enforced** — static half in `kit.csp`
  (vite.config.ts: `script-src 'self' 'strict-dynamic'`, `style-src 'self'
  'unsafe-inline'`, `object-src 'none'`, `base-uri 'self'`, mode auto);
  runtime env-derived half appended per-response by `handleSecurityHeaders`
  (FIRST in the sequence) from `$lib/server/security-headers.ts`: `img-src`
  'self' data: + media origin (MEDIA_PUBLIC_BASE_URL or S3-derived) +
  IMGPROXY_URL/CF_IMAGE_BASE_URL origins, `connect-src` 'self' + analytics
  host + S3_ENDPOINT origin on ADMIN routes only, `frame-src` the two
  sanitizer-allowlisted video hosts, `form-action 'self'
  https://checkout.stripe.com` (Chrome enforces it on the checkout 303),
  `frame-ancestors 'none'`; plus nosniff, referrer-policy
  strict-origin-when-cross-origin, x-frame-options DENY, permissions-policy,
  HSTS when PUBLIC_SITE_URL is https, `cache-control: private, no-store` on
  /admin. Proven on the preview build by e2e (`e2e/security.e2e.ts` +
  `armCspGuard`/`assertNoCspViolations` in `e2e/helpers.ts`, wired into
  chat/media/analytics-consent/shop): form-action enforced in BOTH
  directions from a real page (a post to a foreign origin is refused
  pre-flight with a `securitypolicyviolation`; a post to the Stripe checkout
  origin navigates — the navigation is stubbed with `page.route`, real
  Stripe is never contacted) while shop.e2e.ts asserts the checkout 303
  `Location` under the same header; chat streaming; admin upload (presign +
  PUT to the bucket); consent-gated analytics injection; and a real PNG
  cover with a blurhash from the app's own encoder rendering its data:-URL
  placeholder, then dropping it via the JS-attached load listener — all with
  zero violations. Two things learned the hard way: (a) Playwright routes
  only the FIRST request of a redirect chain, so a test that lets the
  browser follow the checkout 303 reaches real checkout.stripe.com — never
  do that; (b) Svelte 5 server-renders `onload={}`/`onerror={}` on media
  elements as inline replay attributes (`onload="this.__e=event"`) that
  `script-src` blocks under the nonce policy — attach such listeners in an
  `$effect`, never as markup (Img.svelte is the reference). Seeded demo
  covers are SVGs and SVGs never get a placeholder, so blurhash checks need
  a raster row. Dev caveat: SvelteKit strips 'strict-dynamic' in dev —
  validate CSP on `pnpm build && pnpm preview` only.
- **Editor scoping** — `pages` joined `ADMIN_ONLY_SECTIONS` (the WHOLE
  section: it is the legal surface — terms/privacy/cookies — so per-slug
  rules that a new legal page could miss were rejected); quiz editor load
  branches on role: admins get `latestResultsWithEmail`, editors get
  `latestResults` with `email: null` (same shape, PII never queried).
- **Login hardening** — second sliding-window counter keyed `email:<email>`
  (20/h, `EMAIL_LOGIN_RATE_LIMIT`) consumed atomically next to the 5/15min
  IP+email counter; either cap → 429; success clears both. Sessions:
  `expiresIn` 12 h, `updateAge` 1 h (was better-auth's 7 rolling days).
  Racing spec: 25 parallel attempts, 25 distinct IPs, one email → exactly
  20 admitted.
- **admin_audit** (migration 0020) — append-only at the DB level (same
  reject-triggers as invoices; TRUNCATE deliberately possible for test
  harnesses), written via `recordAdminAudit` after success in: login,
  subscriber CSV export, monthly orders/invoices zip export (target =
  month), media delete, nurture toggle, legal-page save.
- **Erase completeness** (migration 0021) — webhook lowercases
  `customer_details.email` at write; the email sender normalizes `to` once
  (log row + transport agree); `eraseSubscriberData` matches
  `lower(orders.email)` / `lower(email_log.to_email)` (expression indexes
  `orders_email_lower_idx`, `email_log_to_email_lower_idx`, declared in the
  drizzle schemas) and nulls `email_log.error` (SMTP replies can quote the
  address).

**Not done, validated for the next batch:** TOTP for the `admin` role.
Validated against better-auth 1.6.23 in `node_modules`: the `twoFactor`
plugin exists (`better-auth/plugins`, `two-factor/` dist entry) and exposes
`auth.api.verifyTOTP` (endpoint `/two-factor/verify-totp`) — the intended
design is the plugin on `createAuth` + server-side `auth.api.verifyTOTP` in
the login form action (no `/api/auth` mount needed). Needs its own phase:
schema additions (twoFactor table + user fields), enrollment UI, login-form
second step.

**Migrations note (for FIX-16):** 0020/0021 create indexes on
`admin_audit` (new, empty) and `orders`/`email_log` via the normal
in-transaction path. On today's data sizes that is fine; the
out-of-transaction `CREATE INDEX CONCURRENTLY` path the pipeline phase
establishes should adopt `orders_email_lower_idx`/
`email_log_to_email_lower_idx` as its first candidates if tables grow
before it lands.

**Known limit (accepted):** a redirect or error thrown by a HOOK (the
guard's 303 to `/admin/login`, its 403) is materialized by SvelteKit outside
the `sequence`, so `handleSecurityHeaders` never sees it — the 303 carries
no security headers at all. Its body is empty and it sets nothing, so there
is nothing to protect; every RENDERED response (pages, the 404/403 error
pages, endpoints) goes through the hook. Turning hook-thrown redirects into
hook-built responses was rejected: kit answers data requests
(`__data.json`) and JSON action posts with a redirect *payload*, not a 303,
and a hand-built 303 would break client-side navigation into /admin once
the 12 h session lapses.

**Verification (builder run 2026-09-03):** `pnpm lint && pnpm check &&
pnpm test:unit` green (apps/web 847 passed, 4 skipped — the pre-existing
`driver-parity` suite that only runs with `NEON_WS_PROXY`); `pnpm db:migrate`
+ `db:status` clean on a FRESH database (22 applied) and on a POPULATED one
brought to 0019 first via a journal copy truncated to 20 entries, seeded
with `db:seed`, then given 500 mixed-case `orders` + 500 `email_log` rows
before 0020/0021 applied (expression indexes present, `admin_audit`
UPDATE/DELETE rejected by the trigger); `DEPLOY_TARGET=vercel pnpm build`
green; `pnpm test:e2e` (build + both preview sites) green: 89 passed, 0
failed, 0 flaky across the sleep and life projects; `pnpm test:neon`
(the same unit suite under `DB_DRIVER=neon` through the compose proxy,
driver-parity included) green: 851 passed, 0 skipped.

**New env vars:** none. **New tables:** `admin_audit`. **New migrations:**
`0020_wonderful_pretty_boy.sql`, `0021_odd_green_goblin.sql`.

## betterSleep BS-0…BS-10 (2026-08-20 → 2026-08-21, the product layer on the fork of 2026-08-19)

The ten betterSleep phases ran on a clone of `feat/vercel-neon` at `8ad14ac`
(2026-08-19), in parallel with FIX-9…FIX-18 above; BS-11 (2026-09-07) merged
the two lines — see `docs/STATE.md` for the resolution table. The sections
below are the BS phase records verbatim (they were `docs/STATE.md` in the
betterSleep repository until BS-11); their references to "STATE.md" mean
this history.

## BS-10 — hygiene batch: the review loop closes (2026-08-21)

Executes the remaining accepted findings of `docs/REVIEW-2026-08-21.md`
(M-9…M-15 minus the ones BS-9 already closed, plus the whole L list). With
this phase every finding in the review is disposed of — table below. Root
gate green (105 files / 955 passed / 4 skipped — the neon-parity suite,
now loudly announced), Playwright e2e green (53 passed / 1 pre-existing
skip), formcomp unit (41) + e2e (19) green.

### Disposition table (review 2026-08-21, closing BS-7…BS-10)

| Finding | Phase | Disposition |
| --- | --- | --- |
| C-1 mock checkout in prod | BS-7 | FIXED — preflight + runtime guard |
| H-1 jsonb scrambles dimensions | BS-9 | FIXED — ordered array; BS-10 adds the tied-answers e2e |
| H-2 unsubscribe not sticky | BS-8 | FIXED — confirmedAt cleared |
| H-3 global budget drain | BS-8 | FIXED — per-IP first |
| H-4 proxy client addresses | BS-8 | FIXED — ADDRESS_HEADER required live |
| H-5 no security headers | BS-7 | FIXED — handleHeaders hook |
| H-6 unthrottled quiz submit | BS-8 | FIXED — throttle + retention sweep |
| H-7 mock chat/courier in prod | BS-7 | FIXED — preflight rules |
| H-8 prod_mock ids persist | BS-7 | FIXED — sync skips/heals |
| H-9 demo content live | BS-7 | FIXED — draft seeds, status survives |
| H-10 VAT rate | BS-7 | HUMAN DECISION flagged (admin hint + checklist) |
| M-1 claim-action guards | BS-8 | FIXED |
| M-2 hostile submissions | BS-8 | FIXED |
| M-3 qty vs stock | BS-9 | FIXED |
| M-4 async payments | BS-9 | FIXED |
| M-5 night-map drift | BS-9 | FIXED |
| M-6 product SEO layer | BS-9 | FIXED |
| M-7 import identity | BS-9 | FIXED |
| M-8 updated_at churn | BS-9 | FIXED |
| M-9 sweep can eat hand-authored bundles | BS-10 | FIXED — manifest-owned sweep, tmp+rename, README ownership |
| M-10 no SAR export | BS-10 | FIXED — `pnpm subscriber:export -- --email …` |
| M-11 consent wording unproven | BS-10 | FIXED — `copy: v<N>:sha256:<hash>` per grant |
| M-12 DEPLOYMENT.md two-site residue | BS-10 | FIXED — single-site rewrite, §10 appendix |
| M-13 sitemap misses quizzes | BS-10 | FIXED — found still open at BS-10 close-out; published site-pillar quizzes now listed, spec-pinned |
| M-14 silent pattern-copy lookup | BS-10 | FIXED — literal-union-typed map (compile error on rename) |
| M-15 landing copy ~40% pinned | BS-10 | FIXED — full namespace pin + per-block render spec |
| L-1 formcomp warnings | BS-10 | FIXED — src annotated/`$derived`, rebuilt; 0 warnings |
| L-2 honeypot semantics | BS-10 | FIXED — only filled ⇒ bot; success copy server-only |
| L-3 dry-run rows terminal | BS-10 | FIXED — live send supersedes dryrun rows; documented |
| L-4 unpublish 404s results | BS-10 | FIXED — results render; only taking gated |
| L-5 form state in `$derived` | BS-10 | FIXED — QuizForm child created once (no direct unit pin — covered by check + quiz e2e) |
| L-6 missing shipping row | BS-10 | FIXED — success page + order email |
| L-7 zero-priced purchasable | BS-10 | FIXED — `isPurchasable` gates every buy path |
| L-8 blog soft-404 | BS-10 | FIXED — 404 past the archive |
| L-9 dofollow supplier links | BS-10 | FIXED — Sursă-preț rendered unlinked |
| L-10 landing polish list | BS-10 | FIXED — all items (details below) |
| L-11 demo publishedAt tie | BS-7 | FIXED |
| L-12 exact-match leak guards | BS-10 | FIXED — sentence-level stopword heuristic |
| L-13 curation order / copy triplication / winner link | BS-10 | FIXED |
| L-14 money string surgery + PROMPT.md path | BS-10 | FIXED — `centsToDecimal`; PROMPT.md corrected |
| L-15 no test CI, silent neon skip | BS-10 | FIXED — ci.yml (gate + neon jobs); skip prints to stderr |
| L-16 named test gaps | BS-8/9/10 | FIXED — BS-10 adds real-corpus pagination + tied-answers e2e |

### What BS-10 changed, by group

- **Content pipeline (M-9, L-12)**: the regeneration scripts delete ONLY
  files recorded in the committed `content/sleep/.generated-manifest` (their
  own previous output) — a hand-authored bundle exported into the directory
  is never swept, whatever its filename. Bundle + manifest writes are
  tmp+rename (`scripts/atomic-write.ts`). Ownership + regeneration commands
  documented in `content/README.md`. `findEnglishSentence`
  (`modules/content/english-leak.ts`, spec'd) backstops the exact-match
  guards in both scripts' fail paths: ≥3 distinct unambiguous English
  stopwords in one sentence fails the run (corpus verified clean; the word
  regex counts Romanian diacritics as letters so "sforăit" cannot shed a
  fake "it").
- **GDPR/CRM (M-10, M-11)**: `pnpm subscriber:export -- --email …` prints a
  consistent JSON snapshot (one read transaction) of everything held for an
  address — subscriber, linked quiz results, nurture enrollments, orders,
  invoices (retained under accounting law), email log — the read-side twin
  of `subscriber:delete`, same tables (`modules/gdpr/export.ts`, spec'd).
  Every consent grant now records `copy: 'v1:sha256:<16hex>'` — hash of the
  exact wording shown (`modules/crm/consent-copy.ts`); bump
  `CONSENT_COPY_VERSION` when the consent's MEANING changes, the hash tracks
  text edits by itself. Revocations record no copy. `profile_emails` has no
  public grant surface, hence no wording registered yet.
- **Docs (M-12, L-14)**: DEPLOYMENT.md is single-site betterSleep;
  "adding a second site" is an appendix that starts with "create the site
  config file first". PROMPT.md's money path corrected to
  `apps/web/src/lib/util/money.ts`; the two admin `formatCents(...).split`
  call sites now use `centsToDecimal(value, ',')` (same rendered strings).
- **Landing (M-14, M-15, L-10)**: the pattern copy map is
  `Record<PatternSlug, …>` where `PatternSlug` is the literal union off
  `SLEEP_PATTERNS` (`as const satisfies`) — a slug rename fails `pnpm
  check`. Card titles moved to Paraglide (`home_pattern_*_title`, mixed
  case + CSS `uppercase`); `SleepPattern.title` is GONE.
  `landing-copy.pinned.json` pins all 90 `home_*` messages
  (regenerate it deliberately when copy changes);
  `landing-render.spec.ts` server-renders all ten blocks and asserts each
  block's own strings in place (patterns sliced per card, reframe/steps/
  nightmap/proof/objections checked lead-before-body). Polish: eyebrows
  numbered by render position (…07, 08, 09); hero `100svh`; reveal CSS
  behind `@media screen and (prefers-reduced-motion: no-preference)`;
  `reveal()` skips hiding elements already in-viewport at mount; hero trust
  list keyed by index; dead `color-night-raised` and the `text-scale` meta
  removed; `BezelCard.svelte` replaces four copy-pasted double-bezel blocks
  (objections keeps its inline variant — there the white face is the
  `<summary>`); `--ease-glide` theme token replaces every inline
  cubic-bezier; the two font subsets (latin + latin-ext) are preloaded and a
  metric-tuned `Plus Jakarta Sans Fallback` (`size-adjust` over local Arial,
  approximate values derived from the fonts' metrics) shrinks the swap/CLS
  window. **Deck block-3 images: CUT, recorded here** — the deck specifies
  card images for the four patterns; none shipped in BS-5 and none ship now
  (no usable vendored art; cards carry title/symptom/mechanism/archetype
  chips). Revisit together with the product/article image launch item.
- **Quiz/blog/shop (L-2, L-4…L-9, L-13)**: honeypot is a bot signal only
  when FILLED (a privacy extension stripping the field no longer swallows a
  human's signup) and the delivery-success copy renders only from a real
  server `form.sent`; result pages of unpublished quizzes render (only
  taking is gated — the `?/email` action keeps its M-1 gates); the quiz page
  creates form state + `x-quiz-attempt` token ONCE in a `QuizForm` child
  remounted per slug by `{#key}`; paid shipping is its own row on the
  success page and in the order-confirmation email (lines now sum to the
  total); `isPurchasable` (price > 0 AND in stock) gates product page add,
  cart availability and checkout; `/blog?page=N` past the archive 404s;
  the Sursă-preț line is plain text (regenerated in all 33 product bundles
  — provenance stays in `.initialData` and the import key);
  `listPublishedBySlugs` returns CURATION order; the archetype dimension
  labels derive from `ARCHETYPES` via `ARCHETYPE_TIEBREAK_ORDER` and a
  drift spec pins `/tipuri` page copy to the scoring definitions; the
  result page links the winner to `/tipuri/<slug>`
  (`quiz_result_archetype_guide`); dead `flattenStepResponses` removed.
- **Sitemap (M-13, caught at close-out)**: the review's disposition sweep
  found M-13 still open — no phase had picked it up.
  `listPublishedQuizzesForSitemap` (published + site-pillar, mirroring the
  public quiz page's visibility) feeds the sitemap's `Promise.all`;
  sitemap.spec pins published-in / draft-out / foreign-pillar-out and that
  no `/rezultat/` URL ever appears.
- **Platform (L-1, L-3, L-15, L-16)**: formcomp emits ZERO
  `state_referenced_locally` warnings (deliberate initial captures carry
  `svelte-ignore` + rationale; `settings` is `$derived`; dist rebuilt);
  `shouldSkipResend(status, { dryRun })` — a dryrun email_log row is final
  only while the sender runs dry, so flipping `EMAIL_DRYRUN=false` needs no
  cleanup and the first live send supersedes (CAS-guarded, once);
  `.github/workflows/ci.yml` runs the root gate against compose
  Postgres+MinIO plus a `test:neon` job through the wsproxy on every
  push/PR; blog pagination is pinned against the real 40-article corpus
  (5 disjoint pages); a new e2e submits an exact 10–10 ST/MN tie and
  asserts Străjerul wins by declaration order, then follows the winner
  link to `/tipuri/strajerul`.
- **Key commands**: `pnpm subscriber:export -- --email x@y.ro` (SAR JSON on
  stdout). CI: workflow `ci` (gate + neon). Everything else unchanged.
- **Next phase must know**: `SLEEP_PATTERNS` entries no longer carry
  `title`; use the `home_pattern_*` messages (type `PatternSlug` is the slug
  union). `shouldSkipResend` takes `{ dryRun }`. `applyConsents` takes an
  optional 5th `copyRefs` param; `ConsentRecord` gained optional `copy`.
  `isOutOfStock` still exists but purchase gating goes through
  `isPurchasable`. `content/sleep/.generated-manifest` must stay committed —
  without it the sweep deletes nothing (safe) but stale generated bundles
  linger. Editing any `home_*` message requires regenerating
  `landing-copy.pinned.json` in the same commit.

## BS-9 — correctness & data integrity (2026-08-21)

Closes the review's correctness family (`docs/REVIEW-2026-08-21.md` H-1,
M-3…M-8). Theme: what production stores and serves now matches what the
code — and the tests — claim.

- **jsonb-proof scoring order (H-1)**: `ScoringConfig.dimensions` is now an
  ORDERED ARRAY `[{ key, label }]`. Postgres jsonb preserves array order but
  re-sorts object keys, so the old record shape silently made "Antena" win
  every sparse archetype tie in production and rendered the band quiz's
  dimension bars out of narrative order. The record shape is still READ
  (band-mode compat; its order is jsonb's key sort), but
  `validateScoringConfig` refuses it in archetype mode, where array position
  IS the tie-break. Both seeds converted; `pnpm db:seed`'s quiz upsert
  rewrites the two stored configs on the next deploy. NEW TEST CLASS —
  quiz.spec "scoring order survives the jsonb round-trip": store → reload →
  score (incl. through `submitQuiz`); it fails against the pre-BS-9 code
  with the review's exact symptom. Stored `quiz_results.profile`s are
  snapshots — no data migration.
- **Stock clamp pre-payment (M-3)**: `loadCartDetails` clamps a line's qty
  to the tracked stock and flags it (`CartLine.stockLimited`); the cart page
  explains (`cart_stock_limited` message), checkout charges the clamped
  snapshot, and the product `?/add` action caps at stock. The webhook's
  oversell clamp is now only the concurrent-buyer race backstop.
- **Async payments cannot strand orders (M-4)**: session creation pins
  `payment_method_types: ['card']` (a Stripe-dashboard toggle can no longer
  arm the delayed-payment flow silently), and the webhook handles
  `checkout.session.async_payment_succeeded` (pending → paid + invoice +
  confirmation email + nurture, through the processed-events ledger) and
  `async_payment_failed` (→ failed + restock; OVERSOLD orders keep stock
  untouched with a trail note — the flag already routes them to a human).
  BEHAVIOR CHANGE: a pending (unpaid) order gets NO confirmation email at
  `completed` time — email and invoice both belong to the paid moment.
- **Night map checked against the DB (M-5)**: the landing load filters
  `NIGHT_MAP_SKUS` through `activeNightMapSkus` (one query: active +
  site-pillar tagged, mirroring `getProductBySlug`'s visibility rule) via
  the pure `filterNightMapSkus`; segments degrade to fewer or zero chips
  (per-segment label included). sleep-content.spec pins all 11 SKUs active
  on a seeded database.
- **Product SEO layer (M-6)**: product pages emit Product/Offer JSON-LD
  (`productJsonLd`: price via `centsToDecimal`, `priceCurrency: 'RON'`,
  availability from stock — valid without an image) and a per-product meta
  description (`productMetaDescription`: Sursă-preț line excluded, markdown
  stripped, sentence-boundary cut ≤160; the shop tagline remains only as the
  empty-description fallback). `Seo.svelte` gained a SITE-WIDE og:image
  fallback: `SiteConfig.ogImage` (`/og-default.png`, committed 1200×630
  night card; regenerate with `apps/web/scripts/og-default-image.sh`,
  requires ImageMagick), absolutized via `canonicalUrl` — every public page
  now ships a social card. LAUNCH ITEMS (extends BS-6's list): real product
  images AND article cover images are both still missing (`coverMediaId:
  null` everywhere); the branded fallback card papers over both until then.
- **Stable import identity (M-7)**: `articles`/`products` gained a nullable
  UNIQUE `import_key` (ADDITIVE migration 0021). Generated bundles carry
  `topic-<id>` (topics.json) / `zenyth-<url-segment>` (captured URL), and
  `importContent` upserts on the key first — a slug edit in the sources now
  RENAMES the seeded row instead of leaving the old slug published forever.
  Slug stays the fallback for legacy/admin rows (they adopt the key on first
  re-import); a keyless bundle never erases a stamped key. All 73 bundles
  regenerated with keys.
- **`updated_at` survives re-seeds (M-8)**: the import update path
  deep-compares every mapped field (jsonb key-order-insensitive) and SKIPS
  the UPDATE when nothing changed — sitemap lastmod and article JSON-LD
  dateModified no longer churn on every deploy. Spec pins both stability
  across a full re-import and the bump on a genuinely changed bundle.
- **Key commands**: unchanged; `pnpm db:migrate` applies 0021.
- **Next phase must know**: the `dimensions` ARRAY shape is canonical —
  admin-authored archetype quizzes must use it (validation enforces).
  `CartLine`/`CartPageLine` gained `stockLimited`. `WebhookOutcome` gained
  `payment-succeeded`/`payment-failed`/`async-unmatched`. `SiteConfig`
  gained a required `ogImage`. Bundle content types gained `importKey`
  (required in the TS type, tolerated-absent when parsing legacy files).
  landing.spec now mocks `$lib/modules/shop/server` + `$lib/db` (the load
  queries the catalogue).

## BS-8 — abuse economics & consent integrity (2026-08-21)

Closes the review's public-endpoint abuse family (`docs/REVIEW-2026-08-21.md`
H-2, H-3, H-4, H-6, M-1, M-2). Theme: the throttles and the double-opt-in
guarantee now hold under adversarial use.

- **Unsubscribe sticks (H-2)**: `unsubscribeByToken` clears `confirmedAt`
  alongside revoking consents — confirmation is per-grant, not
  per-address-forever. A third party re-typing an unsubscribed address on any
  public form starts a FRESH double opt-in (`already-confirmed` fast path and
  nurture `isMailable` both key on `confirmedAt`); nothing is mailable until
  the mailbox owner clicks a new confirm link. Spec: crm.spec "unsubscribe
  revokes confirmation".
- **Global budget isolation (H-3)**: `consumePublicEmailBudget` (and the new
  quiz-submit budget) consume the per-IP counter FIRST and short-circuit —
  a refused over-cap IP no longer drains the shared `:global` bucket
  (previously `Promise.all` consumed both unconditionally). Refused requests
  still count against their own IP key. Spec: rate-limit.spec H-3 case.
- **Proxy-aware client addresses (H-4)**: `launch:check` now REQUIRES
  `ADDRESS_HEADER` in a live env (`EMAIL_DRYRUN=false`) on the NODE target,
  and a positive-integer `XFF_DEPTH` when the header is `x-forwarded-for`
  (`cf-connecting-ip` needs no depth; Vercel is exempt — platform-resolved).
  Both vars are in `env-matrix.ts`; DEPLOYMENT.md §3 states plainly that
  without them the per-IP throttles are not load-bearing on adapter-node.
- **Quiz submit throttled + swept (H-6)**: the public submit endpoint
  consumes a `quiz-submit` scope (20/hour/IP, 500/hour global —
  `consumeQuizSubmitBudget`, same `rate_limits` table) before any insert and
  429s when spent; body cap shrunk 256 KB → 16 KB. `runRetentionSweep` now
  also deletes UNCLAIMED `quiz_results` older than 180 days
  (`pruneUnclaimedQuizResults`; claimed results live until subscriber
  erasure). E2e runs stay under the caps (global-setup clears `rate_limits`).
- **Result `?/email` action guards (M-1)**: the action re-runs the
  slug/published/pillar gates; unknown ids, cross-slug/unpublished claims and
  claims on someone else's result ALL return the same `{ sent: true }` shape
  (no existence oracle; pre-fix unknown ids 404'd). `claimQuizResult` is
  first-claim-wins: a different address on a claimed result is refused
  BEFORE any consent grant or email, via an ownership check plus a
  conditional UPDATE that guards the race. DELIBERATE trade-off: the old
  "corrected typo gets its result email" path is gone for already-claimed
  results (indistinguishable from the attack; the result stays visible
  on-page). `enrollFromQuizResult(deps, resultId, claimedSubscriberId)` now
  takes the claimer explicitly and no-ops on mismatch. New ADDITIVE
  migration `0020` adds `nurture_enrollments.result_id` (FK → quiz_results,
  set-null): the originating result, stored at enrollment (both the claim
  path and the confirm-time back-fill) and preferred by the drain's
  `{{resultUrl}}` resolution — a retake between enrollment and send no
  longer redirects the email; fallback to latest linked result for null/
  erased.
- **Hostile submissions (M-2)**: `sanitizeSubmittedAnswers` returns
  `{ answers, missingRequired }` and validates per question type against the
  schema: declared option values only, single-selects must be strings (an
  array no longer scores as a summed multi-select), multi-selects deduped,
  numbers finite + in-bounds, strings bounded (2000 chars), duplicate
  questionIds collapse to first; uuid/stepId/type/label/displayValue are
  REBUILT from the schema, never stored from the payload. The endpoint 400s
  when a required (unconditionally-visible) question is missing — `answers:
[]` no longer stores a winner. Questions behind a step/group/question
  `condition` are exempt from the required check (documented limitation:
  formcomp's visibility fixpoint is not evaluated server-side).
- **Key commands**: `EMAIL_DRYRUN=false pnpm launch:check --dev --no-probe`
  now also lists the ADDRESS_HEADER problem on the node target.
- **Next phase must know**: `sanitizeSubmittedAnswers`' signature changed
  (object, not array). `enrollFromQuizResult` has a new required param.
  capture-action.spec now creates one fresh result per claiming test
  (first-claim-wins makes the old shared-result pattern invalid). The
  quiz-submit per-IP cap is 20/hour — a manual dev session that submits a
  lot clears `rate_limits` or waits.

## BS-7 — launch safety: no mock ever faces a customer (2026-08-21)

Closes the review's mock-in-prod family (`docs/REVIEW-2026-08-21.md` C-1,
H-5, H-7, H-8, H-9, H-10, L-11). One live signal everywhere:
`EMAIL_DRYRUN === 'false'` means "this env is live" — dev, vitest and e2e all
run dry, so every mock stays fully usable there.

- **Preflight** (`launchCheckProblems`, `src/lib/server/launch-check.ts`): in
  a live env it now REQUIRES a present `sk_live_` `STRIPE_SECRET_KEY`
  (missing / `sk_test_` / other-shaped each get their own message),
  `CHAT_PROVIDER=anthropic` and `COURIER_PROVIDER=sameday`. The rules sit
  BEFORE the `--dev` early-return (they are conditional requirements like
  `RESEND_API_KEY`), so `EMAIL_DRYRUN=false pnpm launch:check --dev` shows
  them. `STRIPE_SECRET_KEY` is in `env-matrix.ts` now.
- **Runtime guards** (`modules/shop/live-guard.ts`, pure + spec'd; exported
  via the shop server barrel): `mockCheckoutBlocked` — the cart `?/checkout`
  action fails 400 with `cart_payments_disabled` Romanian copy and the page
  disables the button (load returns `checkoutBlocked`) instead of 303ing to
  the mock's dead checkout.stripe.com URL; `mockAwbBlocked` — the admin
  `?/generateAwb` action refuses (`awbError: 'courier-mock-live'`);
  `stripeSyncEnabled` — see next bullet.
- **Stripe sync heals** (`modules/shop/sync.ts`): admin product saves skip
  the Stripe mirror entirely when keyless (both `/admin/products` create and
  `[id]` save gate on `stripeSyncEnabled`), so `prod_mock_N` ids can no
  longer persist. Both gateways throw a typed `GatewayResourceMissingError`
  (`gateway.ts`); sync treats it on update as "create fresh" and on the
  old-price archive as already-archived — an account/mode switch or mock
  residue now self-heals on the next save. The MOCK gateway also throws it
  for unknown update/archive ids (Stripe parity).
- **Demo content is draft by default** (`src/lib/db/seed.ts`): demo
  articles/products/quiz seed as `draft`; `status` was dropped from EVERY
  seed conflict-update set (quizzes included), so operator archive/unpublish
  decisions survive any re-seed. The archetype quiz still inserts
  `published` — it is launch content. The e2e global-setup opts back into
  active/published explicitly and force-resets quiz status (quiz rows
  persist across runs; everything else it deletes). `pnpm launch:check`'s
  database pass (skipped on `--dev`/`--no-probe`) now also runs
  `seededDemoLaunchProblems` — any live `seed-*` demo row is a launch
  problem; proven on a scratch DB: fresh migrate+seed → exactly 33 active
  products, demo trio draft. Demo article `cicluri-somn` moved to 07:45Z
  (L-11 tie with bundle 0010).
- **Security headers** (`src/lib/server/headers.ts` + `handleHeaders` first
  in the hooks sequence): `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options:
DENY`, CSP `frame-ancestors 'none'`, HSTS only when `PUBLIC_SITE_URL` is
  https, and a REPORT-ONLY `default-src 'self'` CSP (the path toward an
  enforced policy backstopping the sanitized `{@html}` routes). Unit spec +
  `e2e/headers.e2e.ts` (public `/` and `/admin/login`). Note: responses that
  THROW out of inner handles (hook-level redirects/403s) bypass the outer
  handle, so the guarantee is for resolved responses — both tested pages
  resolve normally.
- **VAT stays a human decision** (H-10): rate unchanged. The admin settings
  screen renders a hint under `invoice.vatRateBp` (new `fieldHints` seam in
  `settings/+page.svelte`, `admin_settings_invoice_vat_rate_hint`):
  supplements are commonly at the reduced RO rate — confirm with the
  accountant. LAUNCH-CHECKLIST carries the decision. LIMITATION (documented,
  deliberate): ONE site-wide VAT rate applies to all products AND shipping;
  per-product `vatRateBp` was not built — it would ripple through invoice
  lines/e-Factura/shipping and is only needed the day two rates coexist.
- **Key commands**: `EMAIL_DRYRUN=false pnpm launch:check --dev --no-probe`
  demonstrates the new provider rules against a dev env; `pnpm db:seed` on a
  fresh DB yields /magazin = 33 real SKUs.
- **Next phase must know**: e2e and dev DBs are the same `better_sleep` —
  global-setup owns demo-row statuses there. The cart page's new
  `payments-disabled` form error uses `as const` on `checkoutError` (a
  widened string collapses the ActionData union and erases `companyValues`
  from the form type). LAUNCH-CHECKLIST's provider/Stripe/demo lines were
  rewritten to reflect enforcement; DEPLOYMENT.md was NOT touched this phase.

## BS-6 — the real Zenyth catalogue + night-map SKUs (2026-08-20)

The shop now sells the 33 real products captured in
`.initialData/zenyth-products.json` (real names, real integer-lei prices),
and the landing night map names the SKUs that support each phase of the
night — the deck's block-6 loop is closed.

- **Conversion script** (`apps/web/scripts/products-from-initialdata.ts`,
  `pnpm --filter web products:from-initialdata`): deterministic, rerunnable —
  the BS-4 article-script pattern. Reads the zenyth capture (slug = last URL
  segment; name/price as captured; the `blurb` is working copy that must
  never ship) + the committed Romanian editorial pass
  `scripts/product-descriptions.ro.json` (fresh 2–4 sentence `description`
  per slug — edit THIS and regenerate) and writes 33 v2 product bundles
  `content/sleep/1010-…1330-<slug>.json`, numbered after the article bundles
  so import order stays articles-then-products. Each: pillar `somn`, status
  `active`, `priceCents = priceLei * 100`, currency `ron` (lowercase — the
  schema default and Stripe's code; the phase doc's 'RON' means the same),
  stock 25 (arbitrary test stock), `coverMediaId: null`, `gallery: []`,
  Stripe ids untraveled (bundle-excluded), and a trailing
  `Sursă preț: [zenyth.ro](<url>), 2026-08-20` line in `descriptionMd`.
  Fails loudly on slug/price/description gaps or a description that copies
  the captured blurb; stale generated product bundles are deleted on re-run.
- **Seeding**: no seed-script changes — `pnpm db:seed` / `content:init`
  import `content/sleep/`. Proven on a scratch DB: fresh migrate+seed
  imports all 73 bundles (40 articles + 33 products), exit 0; re-run is a
  no-op (36 products total incl. the 3 demo ones — same precedent as BS-4's
  43 articles). `sleep-content.spec.ts` re-proves on `TEST_DATABASE_URL`:
  33 active pillar-tagged products, captured prices in integer bani,
  stock 25, null Stripe ids, Romanian descriptions with the Sursă-preț
  line and never the blurb, idempotent re-import, and the 216-lei product
  formatting as `216,00 lei`.
- **Night-map SKUs** (`modules/shop/night-map.ts`, universal barrel):
  `NIGHT_MAP_SKUS` maps the four `NightSegment` keys to 2–3
  `{ slug, label }` entries chosen from the actual ingredients — adormirea:
  melatonină 3/10 mg + glicină; somn-profund: magneziu bisglicinat 1000 mg,
  treonat Magtein, bisglicinat Optimum; fereastra-fragila: PentaMag (Mg+B6),
  taurat, GABA; rem: L-teanină + ashwagandha KSM-66 Forte. `label` is the
  product name minus the pack-size suffix. The landing load passes the map
  into `LandingNightMap`'s BS-5 `segmentExtra` seam; chips under a
  `home_nightmap_sku_label` ("Susținere în această fază") label link to
  `/magazin/[slug]`. `night-map.spec.ts` pins every slug+label to a
  committed ACTIVE product bundle — a catalogue rename/removal fails the
  suite, not the page.
- **Money proof** (`night-map.spec.ts`): 216 lei + 2×49 lei = `314,00 lei`
  crosses a 300-lei free-shipping threshold (`>=` at exactly 30000); minus
  one item, 265 lei + 19,99 lei standard shipping = `284,99 lei` — all
  integer bani through `cartTotalCents`/`shippingOptionsForCart`/
  `formatCents` (money helpers live in `$lib/util/money.ts`).
- **e2e**: global-setup imports the PRODUCT bundles only into the e2e DB
  (article bundles stay out so blog listing assumptions hold) → /magazin
  serves 36 there. landing.e2e: every night-map chip renders per segment in
  order, each href answers 200, click-through to the first ADORMIREA SKU.
  shop.e2e: catalogue count 36; a real product's `32,00 lei` price,
  Romanian description and correct cart total; the demo-mask cover check
  now scrolls into view first (lazy-load below the fold in the 36-grid).
- **What remains for a real launch**: live Stripe keys + product sync
  (`stripe_product_id`/`stripe_price_id` are null by design; admin re-sync
  exists), real product images (bundles ship `coverMediaId: null` — the
  /magazin cards render the neutral placeholder block), supplier
  confirmation of the captured prices/stock (stock 25 is arbitrary; prices
  are a 2026-08-20 snapshot, see each product's Sursă-preț line), and a
  decision on retiring the 3 demo products from `db:seed`.

## BS-5 — the landing page: ten deck blocks (2026-08-20)

`/` now implements the copy deck (`.initialData/somnium-landing-copy-deck.md`)
— ten of its twelve blocks, deck order, Romanian copy verbatim via `home_*`
Paraglide keys. Blocks 8 (Authority) and 10 (Testimonials) are ABSENT by
design (deck forbids placeholders); the block-9 "calculator de mai jos"
sentence was cut (references UI that doesn't exist). Brand renders from site
config, never hardcoded.

- **Components** — one per block in `lib/components/landing/`: `LandingHero`
  (min-h-[100dvh] night section; primary CTA → `/quiz/arhetip-somn` via
  `ARCHETYPE_QUIZ_SLUG`, secondary → `#cum-functioneaza` on the steps block),
  `LandingCost`, `LandingPatterns`, `LandingReframe`, `LandingSteps`,
  `LandingNightMap`, `LandingProof`, `LandingObjections` (native `<details>`),
  `LandingRisk`, `LandingFinalCta`; shared `Eyebrow`/`CtaButton` +
  `reveal.ts` (IntersectionObserver entry reveals; classes only added by JS,
  motion rules behind prefers-reduced-motion in `routes/layout.css`).
- **Patterns → /tipuri.** `+page.server.ts` maps `SLEEP_PATTERNS` ×
  `ARCHETYPE_PAGES` to 4 cards whose chips link all NINE archetype pages —
  this is the intended public entry to /tipuri (still not in the nav).
- **BS-6 seam.** `LandingNightMap` accepts an optional `segmentExtra`
  snippet (`Snippet<[NightSegment]>`, keys `adormirea`/`somn-profund`/
  `fereastra-fragila`/`rem`) for per-phase product naming; nothing renders
  until a caller passes it.
- **Theme/design.** `sleep.ts` theme gained night tokens (`color-night`,
  `-raised`, `-ink`, `-muted`, `color-moon`) — dark sections use them via
  `bg-(--color-…)`. Font is self-hosted Plus Jakarta Sans Variable
  (`@fontsource-variable/plus-jakarta-sans`, latin-ext) set as `--font-sans`
  in `routes/layout.css` — same-origin, so the perf no-third-party gate
  holds. High-end-visual-design skill applied (double-bezel cards, island
  CTAs, py-24+ rhythm, cubic-bezier(0.32,0.72,0,1) everywhere,
  transform/opacity-only animation); §2 self-audit recorded in the
  feat(landing) commit body.
- **Layout changes.** The (public) layout renders `/` full-bleed (all other
  pages keep the `max-w-4xl` main, switched on `page.route.id`); the header
  nav now wraps (360px had 147px of horizontal overflow before).
- **Tests.** `landing.e2e.ts`: exactly ten `section[data-testid^=landing-]`
  in deck order (order equality = absence proof for blocks 8/10), hero CTA →
  quiz, per-card /tipuri click-throughs, accordion opens, no horizontal
  scroll at 360×740. `landing.spec.ts` (unit, no DB): load shape + all-nine
  coverage + deck-verbatim ro.json pins. smoke/funnel now assert the hero
  (pillar grid is gone from `/`). NOTE: `a11y.e2e.ts` audits under
  `reducedMotion: 'reduce'` — axe's scrolling triggers the reveals and
  otherwise samples text mid-fade as false contrast violations.
- Messages: `home_*` rewritten for the deck (old `home_tagline`/
  `home_pillars_heading` removed); `home_seo_title`/`home_seo_description`
  carry the deck positioning line.

## BS-4 — 40 articles seeded + /tipuri archetype pages (2026-08-20)

The 40 finished Romanian articles from `.initialData/articles/` are now
seeded content, and each of the nine archetypes has a public landing page
with adapted long-form copy and a curated reading list.

- **Conversion script** (`apps/web/scripts/articles-from-initialdata.ts`,
  `pnpm --filter web articles:from-initialdata`): deterministic, rerunnable.
  Reads `.initialData/articles/NN-<slug>.md` (line 1 = `# H1` → title, rest
  → bodyMd — the files have NO frontmatter) + `topics.json` (ONLY `slug` is
  used; its `title`/`excerpt` are ENGLISH working copy) and writes the 40
  committed v2 article bundles `content/sleep/0010-…0400-<slug>.json`
  (pillar `somn`, published, `coverMediaId: null`, publishedAt staggered
  2 days apart anchored at 2026-08-18 → range 2026-06-01…08-18). Fails
  loudly on: missing file/topic/meta entry, empty or overlong seo fields,
  or any field equal to the English topics.json text. Stale generated
  article bundles (`NNNN-*.json`, `type: article`) are deleted on re-run.
- **Editorial meta** (`apps/web/scripts/article-meta.ro.json`): committed,
  keyed by slug — fresh Romanian `excerpt` (deck tone), `seoTitle` (≤60)
  and `seoDescription` (≤160) for all 40, written from the articles' actual
  content. Edit THIS file (not the bundles) and regenerate.
- **Seeding**: no seed-script changes — `pnpm db:seed` / `pnpm content:init`
  already import `content/sleep/`. Proven on a scratch DB: fresh
  migrate+seed imports all 40 (exit 0), re-run creates nothing (43 published
  articles total incl. the 3 demo ones). `sleep-content.spec.ts` re-proves
  on `TEST_DATABASE_URL`: 40 published + pillar-tagged, idempotent re-run,
  diacritics/markdown intact, and NO article title/excerpt/seo field equals
  the English topics.json title/excerpt.
- **Archetype→articles** (`modules/quiz/archetype-articles.ts`, universal
  barrel): `ARCHETYPE_ARTICLES` — each of the 9 ids → ≥3 seeded slugs by
  subject matter (many-to-many). Spec validates against the committed
  bundles, so a renamed article slug fails the suite.
- **Archetype page copy** (`modules/quiz/archetype-pages.ts`, universal
  barrel): `ARCHETYPE_PAGES` / `ARCHETYPE_PAGES_BY_SLUG` — slug (source
  filenames: `strajerul`…`epuizatul`), name, essence, keyPhrase, 2 intro
  paragraphs + avoid/start lists, adapted to site voice from the
  archetype-copy ALARMA sections (doctor persona removed). Also
  `ARCHETYPE_QUIZ_SLUG` (= `arhetip-somn`, spec-pinned to the seed) so
  client code never imports the full seed config.
- **Route `(public)/tipuri/[archetype]`**: header (kicker/name/essence/
  quoted key phrase), intro, two list cards, curated article grid, CTA into
  the quiz. Unknown slug → 404. Loads via `listPublishedBySlugs` (NEW blog
  service: published articles from an explicit slug list, newest first,
  unknown/unpublished slugs silently absent) + `imgSources`. Pages are in
  `sitemap.xml` (static-path list; spec asserts all nine). NOT in the nav —
  BS-5's landing patterns section is the intended entry point.
- **`modules/blog/ArticleCards.svelte`** (universal barrel): the /blog card
  grid extracted as a shared component (`cards`, optional `testid` — /blog
  keeps `blog-card`, tipuri uses `archetype-article-card`); /blog was
  refactored to use it, pillar pages keep their own h3 variant.
- **Tests**: `archetype-articles.spec.ts` (coverage, no dead slugs, quiz-slug
  pin), `sleep-content.spec.ts`, `tipuri.spec.ts` (route-level with real
  bundles: all 9 resolve with ≥1 article, 404 on unknown), blog.spec
  `listPublishedBySlugs` cases, sitemap.spec /tipuri assertions.
- Messages: `tipuri_*` keys (kicker, list headings, articles heading, CTA).

## BS-3 — email capture on the quiz result: the protocol offer (2026-08-20)

The deck's block-5 follow-up ("îți trimitem protocolul complet"): the quiz
result stays fully ungated; a capture form below it exchanges email +
newsletter consent for "the full protocol". The footer newsletter plain-form
path is untouched.

- **Capture form** (`CaptureForm.svelte`, route-local next to the rezultat
  page): built from BS-1's formcomp pieces — `TextInput` (email question,
  `questionStatus` gives the invalid/missing distinction), `ConsentCheckbox`
  (label = the footer's `newsletter_consent_label`, required), and the
  off-screen honeypot (`HONEYPOT_FIELD` = `website`, always posted, empty for
  humans). It submits as a PLAIN form POST to the route's `?/email` action —
  SvelteKit actions only take form-encoded bodies, so `MultiStepForm`'s JSON
  submit is NOT used; the component intercepts submit for client validation
  and mimics formcomp's silent bot drop (filled honeypot ⇒ fake success, no
  POST). The trusted field `newsletter_consent=yes` is a hidden input that
  exists only while the box is ticked (checkbox itself posts a decoy name).
  The old name + profile-consent inputs are GONE (and `profile_emails` can no
  longer be granted from this route).
- **Hardened `?/email` action** ("never trust the browser", newsletter-action
  pattern), gate order: honeypot missing-or-non-empty → silent fake
  `{ sent: true }` (nothing written, no budget spent) → consent ≠ 'yes' →
  `fail(400, { error: 'consent' })` → `consumePublicEmailBudget('quiz-email')`
  → 429 → `claimQuizResult` (email validity → 400 `invalid-email`, unknown
  result → 404, always `newsletter: true` / `profileEmails: false`) →
  `enrollFromQuizResult`. The throttle spec's quiz events now carry
  consent + empty honeypot.
- **Nurture `{{resultUrl}}` token** (`RESULT_URL_TOKEN`, definition.ts,
  exported from the universal barrel): a step `cta.url` that is EXACTLY the
  token resolves at send time to the subscriber's own latest result for the
  sequence's trigger quiz (`/quiz/<slug>/rezultat/<id>` absolutized); result
  erased ⇒ cta dropped, email still sent. Validation confines it to
  quiz-completed sequences and refuses any other `{{…}}` (typos can't ship).
- **`protocol-arhetip-somn` sequence** in `config/sites/sleep.ts`: trigger
  `quiz-completed`/`arhetip-somn`, consent `newsletter`; step 0 same-day
  "Protocolul tău de somn" with the `{{resultUrl}}` CTA, step +3d 09:00 a
  follow-up with a retake CTA. Seeded by the existing `seedNurtureSequences`
  upsert (operator `active` flag untouched). NOTE: `sleep.ts` imports the
  token via a RELATIVE path to the nurture universal barrel (plain-node seed).
- **Tests.** `capture-action.spec.ts` (route-level, real seeded quiz + real
  sleep nurture config): consent missing/'no'/'on' → 400; honeypot filled or
  absent → success-shaped no-op (no subscriber, no email); invalid email →
  400; fresh email → 1 subscriber + both dry-run emails + NO enrollment
  before confirm; confirmed subscriber → exactly 1 subscriber + 1 enrollment
  in `protocol-arhetip-somn`, resubmit a no-op (1 result email total);
  spent budget → 429 before anything. nurture.spec: token resolves to the
  subscriber's own URL; erased result drops the cta. schedule.spec: token
  validation. e2e: archetype walk now submits email+consent and asserts both
  dry-run emails; funnel/quiz e2e use the new capture-form selectors
  (`capture-form` testid, `input[name="email"]`,
  `input[name="newsletter_consent_box"]`).
- Messages: `quiz_capture_*` keys added; `quiz_email_heading/blurb/
name_placeholder/submit/sent` and `quiz_consent_profile_label` removed;
  consent errors reuse `newsletter_consent_required`.

## BS-2 — the archetype quiz `/quiz/arhetip-somn` (2026-08-20)

The site's central conversion device: a 12-question ro quiz that identifies
the visitor's sleep archetype. The seeded `evaluare-somn` band quiz is
untouched. All in `modules/quiz`:

- **Scoring engine (additive, `scoring.ts`).** Two orthogonal extensions:
  - `resultMode?: 'band' | 'archetype'` (+ `archetypes?: Record<key,
{ label, essence, advice }>`): in archetype mode every dimension key IS
    an archetype key (validated 1:1 both ways, ≥2 dimensions required) and
    `scoreQuiz` adds `profile.winner`/`profile.runnerUp` (full copy
    snapshotted into the stored profile, like bands). Tie-break: higher
    score wins; equal scores → earlier declaration order in `dimensions`
    (stable sort). Bands stay REQUIRED in archetype mode — configs carry one
    catch-all band so band consumers (result email `bandLabel` fallback,
    admin results table) keep working. Band-mode profiles carry none of the
    new fields; all old tests untouched.
  - New question-scoring kind `weights`: `{ kind: 'weights', weights:
{ optionValue: { dimensionKey: points } } }` — the PICKED option decides
    which dimension(s) score (map/numeric attribute a whole question to one
    dimension, which cannot express "each option names a different
    archetype"). Multi-select sums selected values; validation checks option
    values, declared dimensions, numeric points.
- **Patterns (`patterns.ts`, exported from the universal barrel).**
  `SLEEP_PATTERNS`: the deck's four block-3 patterns (adormitul-imposibil,
  trezirea-de-la-3, somnul-care-nu-odihneste, ritmul-dat-peste-cap) → lists
  of `ArchetypeId` (`'ST'|'MN'|'RU'|'VU'|'SA'|'PE'|'AN'|'FU'|'EP'`,
  many-to-many, union covers all nine). BS-4/BS-5 consume this.
- **Seed (`seed-archetype-quiz.ts`).** `/quiz/arhetip-somn`, "Testul de
  somn", 12 required questions / 3 steps (Seara, Noaptea, Ziua și tu; 11
  single-select + 1 multi-select), per-question `uuid`s, pillar `somn`,
  published. Options name lived experiences (+2 main / +1 secondary signal);
  the closing key-phrase question gives +3 so every archetype is reachable.
  `archetypes` result copy adapted from `.initialData/archetype-copy/`
  (~2 paragraphs each, blank-line separated). Wired into `pnpm db:seed` AND
  the e2e global-setup via `seedArchetypeQuiz(db)` (idempotent
  upsert-by-slug like the demo quiz; both now share `upsertSeedQuiz`).
- **Result rendering.** `(public)/quiz/[slug]/rezultat/[resultId]` branches
  on `profile.winner` (snapshot-consistent — old stored results keep the
  band view): archetype kicker + winner name + essence, "Ce înseamnă asta"
  paragraphs from `winner.advice`, runner-up card (name + essence). NO
  score/band/dimension-bars UI in archetype mode (deck tone: no clinical
  numbers). Result stays fully visible WITHOUT email; the optional email
  form below is unchanged. The transactional quiz-result email now uses
  `winner.label` as `bandLabel` when present.
- **Tests.** `scoring.spec.ts`: weights scoring/max/validation, archetype
  winner/runnerUp/tie-break, archetype validation refusals.
  `seed-archetype-quiz.spec.ts`: publishability, 12 scored+required+uuid'd
  questions, and the reachability proof — for each of the 9 archetypes an
  answer set constructed from the scoring map makes it the strict winner;
  plus the patterns↔archetypes coverage test. e2e (`quiz.e2e.ts`): walks
  all 12 questions → rendered Ruminatorul result, asserts no band UI, email
  optional, noindex.

## BS-1 — formcomp 0.3.0: email validation, consent, honeypot (2026-08-20)

`packages/formcomp` bumped 0.2.1 → **0.3.0** with three additive extensions
that unblock lead capture (BS-2+ will use them on the quiz result form).
Nothing existing changed shape; all previous configs keep working.

- **Email-format validation.** A `text-input` question with
  `inputType: 'email'` now fails as `reason: 'invalid'` (red ring +
  `settings.invalidMessage`) unless a non-empty value matches a conservative
  pattern: one `@`, non-empty local part, domain with a dot, no whitespace.
  Empty + not required stays valid. Rule lives in `questionStatus()`
  (`src/lib/validation/validator.ts`), so both Next-blocking and the
  red-ring UX use it; `isValidEmail()` is exported for reuse.
- **`consent` question type.** Single checkbox, boolean answer; when
  `required`, ONLY `true` validates (reported as 'missing' — GDPR's "this
  specific box must be ticked", which multi-select + required cannot say).
  Full consent sentence goes in the question's `label`, rendered next to the
  box by the new `ConsentCheckbox.svelte` (exported from the barrel).
  `formatAnswer` → `translate('Yes')` / `'—'` (host localizes 'Yes' → 'Da');
  `validateConfig` warns if a consent question carries `options`.
- **Opt-in honeypot.** `settings.honeypot: true` renders an off-screen text
  input named `website` (`HONEYPOT_FIELD` export) — `aria-hidden`,
  `tabindex="-1"`, `autocomplete="off"`, NOT display:none. Filled at submit
  ⇒ the client shows the normal success flow (or navigates to
  `submit.successUrl`) WITHOUT POSTing and without firing submit callbacks.
  `buildSubmitPayload(config, get, translate, honeypotValue?)` always adds
  `payload.honeypot = { field, value }` when the setting is on — a server
  should reject when the key is absent or the value non-empty (BS phase that
  builds the capture endpoint must implement that check).
- **Tests.** `tests/unit/email-consent-honeypot.test.ts` (all cases verified
  to fail against 0.2.1 by stashing src); new `/examples/lead-capture` +
  `tests/lead-capture.spec.ts` (playwright: invalid-email block, consent
  block, payload contents, silent bot drop with zero requests). Suites:
  formcomp 41 unit + 19 e2e green; root gate green (web 769 unit tests, so
  the seeded `evaluare-somn` quiz still renders/submits unchanged).
- README documents all three (config shape + example each); CHANGELOG 0.3.0.
  Remember `pnpm --filter formcomp package` (root `prepare`) rebuilds `dist/`
  consumed by apps/web.

## BS-0 — single brand, single locale (2026-08-20)

This repo is now **betterSleep only** (cloned from better-base, which served
two sites from one codebase). Everything below this section describes the
inherited platform; where it says "both sites" / "life", read it historically.

- **One site.** `config/sites/life.ts`, the `life-coach` persona, `content/life/`
  and the `better_life` bootstrap database are gone. `SITES` holds only
  `sleep` (`resolveSiteConfig('life')` now throws — asserted in
  `config.spec.ts`). `sleepSite`: `id: 'sleep'`, `name: 'Better Sleep'`,
  `domain: 'bettersleep.ro'`, and the nav gained
  `{ label: 'Testul de somn', href: '/quiz/arhetip-somn' }` — the quiz slug
  BS-2 will seed (404 until then).
- **One locale.** `project.inlang/settings.json` and `sleepSite.locales` are
  `['ro']`; `messages/en.json` is deleted. The public layout emits one
  self-referential `ro` hreflang plus `x-default` (no `en` alternate —
  `frontend.e2e.ts` asserts its absence).
- **E2E harness is single-site.** `playwright.config.ts` runs ONE project
  (`sleep`) against ONE preview server on :4173; `e2e/env.ts` `SITE_DB_NAMES`
  has only `sleep`; `funnel-life.e2e.ts` is deleted (`funnel.ts` +
  `funnel-sleep.e2e.ts` remain). Test conventions otherwise unchanged.
- **Specs that needed "all 9 pillars like better-life"** (blog, content
  export/import, shop, seed idempotency) now seed
  `CANONICAL_PILLARS.map((p) => p.slug)` — the canonical pillar registry in
  `config/pillars.ts` is untouched and still has all 9.
- **Identity.** Root `package.json` name is `better-sleep`; a root `README.md`
  describes the repo and key commands. Phase plans for this project:
  `docs/phases/BS-*.md`.

Verified for this phase: `pnpm lint && pnpm check && pnpm test:unit` green;
fresh volume → `docker compose up -d --wait` → `pnpm db:migrate &&
pnpm storage:init && pnpm db:seed` clean; `pnpm test:e2e` green on the single
site.

---

# Inherited platform state (better-base, up to 2026-08-19)

# STATE — after launch polish (2026-08-08, branch `feat/vercel-neon`)

## Image delivery is a provider seam; Cloudflare replaces imgproxy (2026-08-19)

Motivation: the Vercel deploy needed one always-on box purely for imgproxy
(decided in NEXT-2, `deploy/imgproxy/fly.toml`). Cloudflare Image
Transformations remove it — R2 already stores the originals and the zone
already fronts the site, so the whole deploy becomes Vercel + Neon +
Cloudflare with no container of ours anywhere. No schema change.

- **The seam.** `imageSources()` no longer knows how to build a URL; it takes
  an `ImageProvider` (`modules/media/image.ts`): `{ name, transforms,
  url(key, opts) }`. Three implementations —
  - `cloudflare.ts` — `/cdn-cgi/image/<opts>/<origin>/<key>`, options emitted
    in a FIXED order (a reordered list is a separate edge-cache entry and a
    separate billed transformation), `metadata=none` always (EXIF/GPS off our
    derivatives), imgproxy's fit modes mapped onto Cloudflare's;
  - `imgproxy.ts` — unchanged signing, now wrapped as a provider;
  - `direct.ts` — the stored original, `transforms: false`.
  Selected by `IMAGE_PROVIDER` (`env.ts`), defaulting to `direct`. Pages,
  components and `ImageSources` are untouched — the swap is one env var.
- **`transforms: false` is honest, not degraded.** `buildSrcset` returns ''
  (N identical URLs would make the browser fetch the largest for nothing) and
  `computeBlurhash` throws rather than downloading a megapixel original.
- **Boot/preflight validate by BUILDING the provider** (`imageProviderFromEnv`
  throws naming the missing vars) instead of a static list — a Cloudflare
  deploy is no longer asked for an imgproxy key. `IMGPROXY_*` therefore left
  `boot: true` in the env matrix. `launch:check` refuses `direct` on a real
  deploy, requires https on both public image origins, and its probe is
  provider-aware: for Cloudflare it asserts the R2 custom domain answers 200
  AND that `format=webp` really comes back as webp — with transformations off
  the endpoint returns the untouched source with a 200, the one failure mode
  that otherwise looks perfectly healthy.
- **SVG safety moved from serve-time to rest** (audit M1 stays closed).
  imgproxy sanitized on every serve; the origin-serving providers hand the
  stored object straight to the browser. So `confirmUpload` now sanitizes the
  SVG (`svg.ts`, sanitize-html with an SVG allowlist: no script, no `on*`, no
  `href`/`xlink:href`), writes the clean bytes back, and sets
  `Content-Disposition: attachment` on the object (`storage.setContentDisposition`,
  a self-copy with `MetadataDirective: REPLACE`). Strictly better than before:
  the dangerous bytes stop existing rather than being cleaned on the way out.
- **Local dev and the whole suite run on `direct`** — imgproxy is behind a
  compose profile (`docker compose --profile imgproxy up -d`) and `dev-run.sh`
  no longer starts it or generates a key/salt. `storage:init`, `db:seed` and
  the e2e global setup call `storage.allowPublicRead()` so MinIO serves
  originals anonymously, exactly as R2's custom domain will (the call is
  best-effort: R2 rejects PutBucketPolicy and says so).
- **Tests.** Provider-agnostic assertions live in `image.spec.ts` (each runs
  against all three providers); `cloudflare.spec.ts` pins the URL grammar and
  `env.spec.ts` the selection rules — all pure, so they need no Cloudflare
  account, zone or domain. `media.spec.ts` no longer needs a transformer: it
  asserts anonymous origin serving + the SVG sanitize/attachment pair, and
  blurhashing runs against a stand-in provider that answers `data:` URLs
  DERIVED from the bytes the test uploaded (a corrupt upload still fails to
  encode, so the corrupt-row and backfill-resumability cases keep their
  meaning). `perf.e2e.ts` audits against whichever provider the env selects
  rather than one hard-coded URL shape.
- **What only a real deploy can prove:** that Cloudflare answers these URLs at
  all. That is precisely what `launch:check`'s probe is for — run it against
  the deployed env.

Docs: DEPLOYMENT.md §1/§2/§5/§6 (§6 rewritten as "Image delivery") and §12
(the Fly decision revised, "no always-on box" in Known limits);
LAUNCH-CHECKLIST accounts/DNS/env/preflight boxes; `.env.example`,
`docker-compose.yml`, PROMPT.md, `deploy/imgproxy/README.md` (now marked
optional), the media README and the run-app skill.

## Launch polish: chat history restore, blurhash, launch dry run (2026-08-08, NEXT-10)

The last phase of the launch batch — closes the two remaining named gaps and
rehearses the launch procedure. No schema changes; two new pure-JS deps
(`blurhash`, `pngjs` + `@types/pngjs`); one new script.

- **Chat history restore** (`GET /api/chat`): `getChatHistory` in
  `modules/chat/service.ts` mirrors the POST path's rules — the signed cookie
  token is the ONLY authorization (malformed/foreign-secret/re-pointed tokens
  → 403; the anonymous-token equality check runs even for existing sessions),
  a pruned or unknown session yields `{messages: []}` (retention wins, no new
  session is created), and the result is bounded to the newest
  `HISTORY_RESTORE_LIMIT = 50` messages returned in chronological order
  (`ORDER BY … DESC LIMIT n` then reversed). The same sliding-window limiter
  applies via the shared core on SEPARATE keys (`history:session:` /
  `history:ip:` — `historySessionRateKey`/`historyIpRateKey`), so page
  reloads never consume the send budget; the sweep prunes those counter rows
  like any other. `ChatPanel.svelte` fetches once on mount (best-effort,
  silent on failure) and applies the snapshot ONLY while no local messages
  exist — if the visitor sent something before the fetch resolved, the
  snapshot may contain that very message, so it is discarded rather than
  merged (duplication is impossible by construction). A cookie-less visitor
  costs one pure-CPU check, no DB touch. Tests: 6 new integration cases in
  `chat.spec.ts` (order, bound incl. `limit` override, token matrix,
  restore-vs-send budget isolation, post-prune emptiness) and an e2e
  reload-restore test (two reloads, exact message counts).
- **Blurhash** (`media.blurhash` was always null since Phase 2):
  - `modules/media/blurhash.ts` (pure, offline-testable): `blurhashFromPng`
    (pngjs decode → `blurhash` encode at 4×3 components, guarded to refuse
    anything over 64×64 so a pipeline bug can never burn serverless CPU) and
    `blurhashPlaceholder` (hash → ≤32px data-URI PNG, aspect from the row's
    natural dimensions, 4:3 fallback; invalid hash → null, never a throw).
  - `computeBlurhash(imgproxy, key)` (service.ts): fetches a ≤32px PNG
    render of the stored original FROM IMGPROXY — the same pipeline every
    page view uses, so every stored raster format (jpg/png/webp/avif/gif) is
    covered by one tiny PNG decode; ~1 KB fetch + tiny encode ≈ serverless-
    cheap. `confirmUpload` computes it when the new OPTIONAL `imgproxy`
    field is in `MediaDeps` (the admin upload route passes
    `getImgproxyConfig()`); failures are non-fatal (row confirms with null),
    SVGs are skipped (served unrasterized).
  - **`pnpm media:blurhash`** (root + web script, `scripts/media-blurhash.ts`
    → `backfillBlurhashes`): fills legacy null rows; idempotent + resumable
    (null-only selection, per-row commit, failures logged + skipped, exit 1
    while any row stays unfilled). Excludes SVGs.
  - **`ImageSources.placeholder`** (string | null, REQUIRED field — object
    literals elsewhere must include it): `imageSources()` decodes the row's
    blurhash into an inline data-URI; `imgSources`/`imageSources` accept an
    optional `blurhash` on the source row (full `MediaRow` callers get it
    for free). `<Img>` paints it as the `<img>` background (SSR ships it —
    visible pre-hydration) and clears it `onload` (+`complete` check at
    hydration) so transparent images are not permanently backed by the blur.
    No blurhash → no `style` attribute → byte-identical old markup.
  - Tests: `blurhash.spec.ts` (deterministic encode on a generated fixture,
    corrupt/oversized refusal, placeholder dimensions incl. portrait + 4:3
    fallback, invalid-hash null), `img-component.spec.ts` (SSR render with/
    without placeholder), media.spec additions (confirm populates the hash;
    corrupt upload still confirms with null; backfill fills legacy rows,
    reports corrupt ones, re-run is a no-op).
- **Launch dry run executed** (2026-08-08): fresh DBs for BOTH sites →
  migrate/seed/user:create/launch:check --dev → adapter-node build → §11
  walked with curls + the admin upload API → all three cron routes curled
  (authorized 200 JSON / unauthorized 401) → full e2e (81 passed, both
  sites) → vercel build + neon suite. The record with every command and
  output is **`docs/LAUNCH-DRY-RUN.md`**; the walk found §11 predated
  invoices/shipping/analytics/cron (now steps 5–11), `media:blurhash`
  documented nowhere (now §9, §11, §12, checklist Ops), and the chat smoke
  item predating history restore (checklist updated).
- Verified: gate green (lint + check + 715 unit/integration), `pnpm
  test:neon` green, e2e 81 green across both sites, `DEPLOY_TARGET=vercel
  pnpm build` green, `pnpm db:migrate` clean on fresh DBs for both sites.

## What this batch did NOT do (final gap list, 2026-08-08)

The honest remainder for whoever picks this up. Nothing here was blocked —
each line is either human-only by nature or a recorded, deliberate deferral.
Nothing else is known to stand between this build and a better-sleep launch.

**Human-only launch steps** (the LAUNCH-CHECKLIST boxes; the code side is
done and rehearsed — `docs/LAUNCH-DRY-RUN.md`):

- Lawyer review of the three legal pages — the seeded texts are working
  skeletons, not legal advice.
- Accounts + contracts: registrar/Cloudflare (DNS, R2), Stripe live
  activation, Resend domain verification, Anthropic billing, the Sameday
  business contract, a deploy target (Vercel+Neon or VPS), Fly.io for
  imgproxy.
- DNS + TLS for the site and imgproxy hostnames.
- Cloudflare zone: Image Transformations enabled, and the R2 bucket bound to
  a public custom domain on that same zone (`MEDIA_PUBLIC_BASE_URL`). Both are
  dashboard steps no script can do; `launch:check`'s probe verifies them.
- Live keys/secrets in the prod env + `pnpm launch:check` (non-`--dev`)
  green against it — locally it can only be rehearsed as `--dev` (its job is
  to refuse dev values).
- Company identification, ANPC/SOL links, invoice series and shipping
  prices saved in `/admin/settings` (placeholders refuse launch:check).
- One real LIVE card purchase + refund; one real Sameday AWB generated and
  cancelled — the adapter follows the public API but is unverified against
  a live account until then.
- ANAF: SPV enrollment + qualified certificate; until the `EFacturaSubmitter`
  adapter is implemented against real OAuth credentials, e-Factura XML is
  produced but uploaded to SPV manually.
- One run of migrate + suite against a real (free-tier) Neon project —
  the local wsproxy proves the transport, not Neon's own pooler/TLS
  (DEPLOYMENT §12 "Residual risk").

**Deliberate deferrals** (would be code, consciously not built):

- Automated e-Factura submission — blocked on the human ANAF steps above;
  the seam (`efactura-submitter.ts`) and the hard-fail flag exist. Includes
  the known XML gap: `CountrySubentity` (ISO 3166-2:RO county) is omitted
  because the fiscal snapshot stores flattened address strings — extend the
  snapshot when the adapter lands (`modules/invoice/README.md`).
- A second courier adapter (Cargus etc.) — the `CourierProvider` interface
  is the seam; Sameday is the one implemented.
- better-life real content — the platform boots as life (9 pillars, own
  sequences) but everything beyond `somn` is seed-level; content
  export/import + `content/life/` is the mechanism, filling it is editorial
  work.
- ~~Vercel Image Optimization as an imgproxy replacement — rejected in NEXT-2;
  imgproxy on Fly stays the one always-on box.~~ **Superseded 2026-08-19**:
  `IMAGE_PROVIDER` is a seam and deploys default to Cloudflare Image
  Transformations, so there is no always-on box. Vercel Image Optimization
  stays rejected — it would re-bind image delivery to one host.
- Prod split of `S3_ENDPOINT`/`IMGPROXY_URL` into internal + public pairs —
  not needed while both roles resolve to one reachable host; would need two
  new env vars if a private S3 endpoint ever appears.
- Automated Lighthouse in CI — perf/a11y assertions run in e2e
  (`perf.e2e.ts`, `a11y.e2e.ts`); the checklist keeps a manual Lighthouse
  spot-check at launch.

## Nurture sequences: DB-backed email queue on the cron seam (2026-08-07, NEXT-9)

The "no scheduled sending" gap is closed with the design decision the README
records first: **a database-backed queue drained by the existing guarded cron
seam** — no worker, no external scheduler, identical on adapter-node and
Vercel. Migration `0019_milky_gateway` (tables `nurture_sequences`,
`nurture_enrollments`, `nurture_sends`). No new env vars (`CRON_SECRET` now
also guards `/api/cron/nurture-send`).

- **`modules/nurture`** (new module; design record in its README — read it
  before touching scheduling/drain semantics):
  - Sequences are DATA rows: unique `key`, `trigger` jsonb
    (`consent-confirmed` | `quiz-completed` (quizSlug + optional band filter)
    | `order-paid`), `consent_key` (which marketing consent gates it), ordered
    `steps` jsonb (offsetDays, optional `hourLocal` in Europe/Bucharest,
    templateKey, subject/paragraphs/cta — the COPY itself is data), `active`.
    Definitions live per site in `config/sites/{sleep,life}.ts` under
    `nurture:` (sleep: 3 sequences, life: 1 — deliberately different, proving
    sites diverge without code). `pnpm db:seed` upserts by key via
    `seedNurtureSequences` — updates name/trigger/steps/consent but NEVER
    `active`: the operator kill switch survives reseeds. Definitions are
    validated loudly (`validateSequenceDefinition`).
  - **Enrollment**: `UNIQUE (sequence_id, subscriber_id)` IS the
    re-enrollment rule — once per sequence, ever; every re-trigger
    (quiz retake, second order, re-confirm) is a no-op, even after
    cancellation. `isMailable` is THE consent gate (GDPR-critical): granted
    `consent_key` consent AND `confirmed_at` — every trigger path runs
    through it and the drain re-checks it per send. Enrollment materializes
    all step sends atomically with `scheduled_at` from
    `computeStepScheduledAt` (pure; Intl-based Europe/Bucharest wall-clock,
    DST-proof — unit-tested across both 2026 transitions; never schedules
    into the past).
  - **Trigger hook points**: newsletter confirm route (also back-fills
    quiz-triggered sequences for results claimed before confirming — the
    quiz → signup → confirm path), quiz rezultat `?/email` action (mailable
    subscribers only), shop webhook post-commit for paid orders
    (best-effort, try/caught — nurture must never fail a processed payment;
    "first order only" falls out of the unique enrollment, no counting).
  - **Drain** (`drain.ts`, behind `/api/cron/nurture-send`, every 15 min in
    `vercel.json`): one transaction claims ≤ `NURTURE_SEND_BATCH=25` due
    sends with `FOR UPDATE SKIP LOCKED` (concurrent invocations get DISJOINT
    batches — proven with real parallel drains) and flips them `sending`;
    per send it re-checks the consent gate (cancels the enrollment when
    consent is gone), renders the step and sends with idempotency key
    `nurture:<enrollmentId>:<stepIndex>` — the email_log unique key is the
    independent second layer (a stale-claim retry after delivery comes back
    `skipped`, recorded as sent). Failures: back to `pending` with backoff
    15m/1h/4h/16h (`retryDelayMs`), parked as `failed` after
    `NURTURE_MAX_ATTEMPTS=5`. Crashed invocations: `sending` rows re-claim
    after `NURTURE_STALE_CLAIM_MINUTES=15`. Max drift = one cron interval
    (+1 per 25 backlogged sends) — day-granular steps make that irrelevant.
  - **Withdrawal stops everything**: unsubscribe route calls
    `cancelSubscriberNurture` (pending sends + active enrollments cancelled
    across sequences, immediately); the per-send gate recheck is defense in
    depth. Every nurture email renders the subscriber's non-expiring
    unsubscribe link (template `nurture` — subject/copy from step data,
    unsubscribe footer NOT optional). GDPR erasure cascades enrollments +
    sends with the subscriber row.
  - Barrels: `index.ts` universal (types + pure schedule/definition — safe
    for site config and plain node), `server.ts` (schema, services, drain,
    `getNurtureDrainDeps()`); `service.ts` stays alias-free and node-safe
    (the seed script imports it directly). NOTE: runtime imports of another
    module's non-schema internals are lint-banned — nurture inlines crm's
    one-line granted check in `isMailable` instead of importing `hasConsent`.
- **Admin** `/admin/nurture` (admin-only; in `ADMIN_ONLY_SECTIONS` + nav):
  per-sequence stats (enrolled, sends pending/sent/failed) and the
  activate/deactivate toggle — deactivation pauses the queue rows in place
  (the claim filters on `sequences.active`), reactivation resumes them; no
  deploy needed to stop a bad sequence. Parked sends listed with email,
  step, attempts, error. Toggle action re-checks `role === 'admin'`.
- **Retention**: `runRetentionSweep` also deletes closed (completed or
  cancelled, via `closed_at`) enrollments after `NURTURE_RETENTION_DAYS=180`;
  sends cascade. email_log stays the durable proof of what was sent.
- **Tests** (+37; unit suite 698 green): `schedule.spec.ts` (DST both ways,
  Bucharest-calendar-day anchoring, past-clamp, backoff table, definition
  validation), `nurture.spec.ts` (consent gate incl. NO-consent ⇒ NO
  enrollment ever, once-per-sequence, quiz band filter + confirm back-fill,
  order normalization, step1-then-step2 time-travelled via injected `now`,
  2-concurrent-drains exactly-once, bound + backlog drains over runs,
  retry→park visible via `listParkedSends`, stale-claim recovery without
  double delivery, deactivate/reactivate, withdrawal cancels everything +
  drain-time recheck, unsubscribe link end-to-end through the REAL route
  module, seed idempotence + kill-switch survival, GDPR cascade, retention
  window), `nurture-send-route.spec.ts` (503/401/no-op contract),
  `nurture-page.spec.ts` (stats + parked surfaced, editor 403 writes
  nothing, admin toggle, bad payload 400), nurture template render in
  `email.spec.ts`, nurture rows in `retention.spec.ts`. e2e `global-setup`
  clears `nurture_sequences` (cascade) before subscribers.
- Docs: DEPLOYMENT §9 (cron row + retention note), §12 "Scheduled jobs"
  (third route + curl); LAUNCH-CHECKLIST: nurture-cron box (incl. "review
  seeded sequences in /admin/nurture before going live").
- Verified: gate green (lint + check + 698 unit), migrate clean on fresh
  (every DB spec re-migrates from zero) AND populated dev DBs, `db:seed` on
  BOTH sites (3 vs 1 sequences).

## Shipping: cost at checkout, courier seam, AWB, tracking (2026-08-07, NEXT-8)

Shipping went from "free by accident" to priced, charged, invoiced and
fulfilled. Migration `0018_calm_wrecker` (`orders.shipping_cents` +
`orders.shipping_name`; new `shipments` table — unique `order_id`, status,
`last_synced_at` index for the cron). New env vars (all OPTIONAL — mock is
the default): `COURIER_PROVIDER`, `SAMEDAY_USERNAME/PASSWORD/PICKUP_POINT`,
`SAMEDAY_BASE_URL/SERVICE_ID/TIMEOUT_MS`; `CRON_SECRET` now also guards
`/api/cron/shipment-sync`. Six new `shop.*` settings keys.

- **Shipping cost is settings DATA** (`modules/shop/shipping.ts`, pure):
  two option slots from `shop.*` settings — `standard` (always offered;
  `shop.shippingStandardName/PriceBani/Eta`) and `express` (offered while
  `shop.shippingExpressName` is non-empty; the existing
  `shop.freeShippingThresholdBani` zeroes the STANDARD price only — express
  stays a paid upgrade, rule pinned by test).
  `shop.shippingStandardPriceBani` is **launch-required with no placeholder**
  (the `invoice.vatRateBp` pattern): launch:check refuses until the operator
  consciously saves a price (0 = deliberate free shipping). The cart offers
  the options as a no-JS radio (`cart-shipping-option` testids, default
  standard); the `?/checkout` action prices the selected id SERVER-side from
  settings + goods total (`invalid-shipping` on an id not currently
  offered) and passes it to Stripe as the session's single
  `shipping_options` entry (`CheckoutSessionInput.shippingOption`;
  fixed_amount, so the charged total is fixed at creation). The chosen
  option snapshots into session metadata key `ship` (`{i,n,p}`).
- **Order carries shipping separately** — webhook: `shippingCents` from
  `session.shipping_cost.amount_total` (authority) falling back to the
  `ship` metadata; `shippingName` from metadata; `amountTotalCents` stays
  the grand total as charged. Mock gateway sessions add the shipping amount
  to `amountTotalCents` like Stripe; `CheckoutSessionView` gained
  `shippingCents`.
- **Invoice: shipping is its own VAT-bearing line** (`invoice/service.ts`):
  `shipping_cents > 0` appends line `Transport — <shippingName>` (qty 1,
  goods VAT rate — transport follows the main supply), so
  `invoice.grossTotalCents === order.amountTotalCents` EXACTLY — the
  regression anchor test in `shipment.spec.ts`; stornos negate stored lines
  and needed no change.
- **`CourierProvider` seam** (`modules/shop/courier.ts`, StripeGateway
  pattern): `createShipment/getLabel/trackShipment/cancelShipment`, statuses
  normalized to `registered|in-transit|delivered|returned|cancelled`.
  `selectCourierProvider(env)` (pure, chat-provider rules): mock default,
  ambient `SAMEDAY_*` alone never activates, `COURIER_PROVIDER=sameday`
  with incomplete credentials is a BOOT error (validated at shop server
  barrel init). Mock (`mock-courier.ts`): sequential `MOCKAWB…`, in-memory
  map, tracking advances ONLY via the `setTrackingStatus` test hook, label =
  minimal valid deterministic PDF embedding the AWB. Real adapter
  (`sameday-courier.ts`): Sameday chosen (largest RO e-commerce courier,
  public token-auth REST API; interface stays provider-agnostic) — token
  caching, bounded timeouts, `normalizeSamedayStatus` keyword mapping
  (unit-tested offline). HONESTY NOTE: the adapter follows the public API
  but has never been exercised against a live account from this codebase —
  that is a documented launch step (DEPLOYMENT §7 "Shipping" step 4,
  LAUNCH-CHECKLIST Ops box). Playwright forces `COURIER_PROVIDER=mock`.
- **AWB from admin** — `createShipmentForOrder` (`shipment-service.ts`):
  ONE transaction holding the order row lock (courier call inside it, bounded
  by the adapter timeout — that lock is what makes a double-click provably
  unable to register two AWBs; unique `shipments.order_id` backstops),
  paid + `unfulfilled|packed` only, walks fulfillment to `shipped` through
  the state machine via the NEW `applyFulfillmentTransitionInTx` (shared
  in-tx core of `transitionFulfillment` — the single-writer grep still holds:
  the column write lives only in fulfillment-service.ts), events
  `awb-generated` + the transitions. Courier failure returns
  `{error:'courier'}` and writes NOTHING. Post-commit: typed
  `shipping-notification` email (AWB, tracking URL, order link), idempotency
  key `shipping-notification:<awb>` — once per shipment ever, retried only
  after a failed send. Admin detail: shipment box (AWB, status, tracking
  link, label download), generate button (admin-only action, editor 403),
  shipping cost row in the items card. Label route
  `/api/shipments/[id]/label`: admin session ONLY (labels are operator
  artifacts — deliberately no customer token variant), bytes fetched from
  the courier on first request and stored write-once under S3 prefix
  `shipping-labels/` (invoice-documents pattern); hooks.server.ts resolves
  the staff session on `/api/shipments/*`.
- **Status sync cron** — `syncShipmentStatuses`: polls in-flight
  (`registered|in-transit`) rows, oldest `last_synced_at` first (nulls
  first), bounded `SHIPMENT_SYNC_BATCH=25` per run; unchanged status only
  bumps `last_synced_at` (no event — idempotent), a change updates the
  shipment, appends `shipment-status`, and moves fulfillment
  (`delivered`/`returned`) only when legal (an order already `returned` by
  the refund rule just keeps its record in sync); per-AWB courier errors are
  counted and skipped, never kill the run. Route
  `/api/cron/shipment-sync` behind `authorizeCron` (401/503 rules), hourly
  in `vercel.json`; machine-cron equivalent = the same curl (DEPLOYMENT §9 —
  it must run through the app, so `CRON_SECRET` is now relevant on
  adapter-node too). Delivered-status customer email: deliberately NOT
  implemented (the optional part of the deliverable) — kept out to hold the
  diff; the seam is the sync's transition block.
- **Refund rule** (in the `charge.refunded` ledger tx,
  `applyRefundShipmentInTx`): no shipment → fulfillment `cancelled`;
  shipment still `registered` → shipment `cancelled` + fulfillment
  `returned` + the AWB is cancelled with the courier AFTER commit
  (best-effort — outcome recorded as `shipment-cancelled` /
  `shipment-cancel-failed` events; a courier API failure never rolls back
  refund bookkeeping); `in-transit`/`delivered` → both `returned`. Either
  way the cron stops polling. `WebhookDeps` gained optional `courier`.
  NOTE the behavior change vs NEXT-5: a refund now ALSO moves fulfillment
  (it used to leave it untouched).
- **Tests** (+43; unit 661 green) — `shipping.spec.ts` (option selection
  incl. threshold/express/no-code-change repricing, metadata round-trip,
  email template), `courier.spec.ts` (selection rules, mock semantics,
  Sameday status mapping offline), `shipment.spec.ts` (order amounts incl.
  metadata fallback, the invoice==Stripe anchor, AWB idempotency + event
  trail + one-email-per-AWB, courier-failure atomicity, cron bound/
  idempotence/no-op/error-skip, all three refund branches),
  `orders-page.spec.ts` (`?/generateAwb`: editor 403 writes nothing, admin
  happy + idempotent re-click, unpaid 400), label-route spec (authz matrix +
  write-once against real MinIO), cron-route spec (503 unset secret / 401 /
  no-op run; mocks `$env/dynamic/private` — it is a SNAPSHOT under vitest).
  The invoice fs-tripwire now also scans modules/shop, api/shipments,
  api/cron. e2e: new shipping flow in `settings.e2e.ts` (it owns
  site_settings): configure prices via the real settings UI → cart shows
  both options at the configured prices → express purchase → order/invoice
  reconcile → admin generates AWB → shipped badge, tracking link, label
  download, one dry-run shipping email. `global-setup` TRUNCATE list gained
  `shipments` (FK to orders — without it the truncate fails).
  Gotcha hit: `text-(--color-ink)/60` fails the serious-contrast a11y gate
  on the life theme — public-page secondary text needs `/70`.
- Docs: DEPLOYMENT §2 (courier env rows), §7 "Shipping (courier & AWB)"
  (adapter choice, human verification steps), §9 (cron table row), §12
  ("Scheduled jobs" incl. the sync curl); LAUNCH-CHECKLIST: courier account
  box, shipping-settings box, env box, sync-cron box, one-real-AWB box.

## Invoices part 2 — PDF, e-Factura XML, delivery, admin (2026-08-07, NEXT-7)

The NEXT-6 record now becomes documents a customer/accountant can hold, from
the SAME snapshot (`modules/invoice/model.ts` — `InvoiceDocumentModel`; a
storno model carries the original's number/date for the reference). One
migration `0017_lazy_bruce_banner` (`email_log.attachments` jsonb — metadata
only, never bytes). New deps: `pdf-lib` + `@pdf-lib/fontkit` (PDF),
`fast-xml-parser` (offline XML validation), `fflate` (export zip); dev
`unpdf` (text-layer assertions). No new REQUIRED env vars; reserved:
`ANAF_EFACTURA_ENABLED` (setting it without an adapter is a boot error).

- **Deterministic PDF** (`pdf.ts`) — pure pdf-lib+fontkit, no native/browser
  deps (Vercel-safe); per-run stamps pinned to the snapshot ⇒ byte-identical
  re-renders (proven). Font: DejaVu Sans, committed at
  `modules/invoice/fonts/` (TTF + LICENSE + generated base64 module via
  `node scripts/embed-font.ts` — no runtime fs; prettier/eslint-ignored).
  739 KB font, but SUBSET at render ⇒ ~12 KB per invoice PDF. Text layer
  proven complete by extraction (`pdf.spec.ts`): identification, per-line
  VAT, totals, `neplătitor` mention, `FACTURĂ STORNO` + original reference,
  comma-below diacritics. Dates print Europe/Bucharest (`invoiceDateIso/Ro`
  in model.ts — 00:30 EET is NOT yesterday).
- **e-Factura XML** (`efactura.ts`) — UBL 2.1, CIUS-RO 1.0.1
  CustomizationID; storno = negative InvoiceTypeCode 380 + BillingReference
  (RO practice, not 381); categories S/Z/O (O = neplătitor: no percent,
  exemption reason from the snapshotted mention, no supplier VAT id).
  `efactura-validate.ts` = offline tripwire (structure, BR-CO arithmetic
  with the documented per-line-rounding tolerance on BR-CO-17, BR-O, exact
  snapshot agreement), property-tested over odd-bani carts; NOT the ANAF
  schematron. Known gap: no `CountrySubentity` county code (flattened
  NEXT-6 addresses) — documented in README + DEPLOYMENT §7. Submission seam
  `EFacturaSubmitter` (`efactura-submitter.ts`): no-op default returns
  `skipped`, invoked once on first XML store; enrollment steps (qualified
  cert, SPV, OAuth) in DEPLOYMENT.md §7 "Fiscal documents"; nothing fakes a
  submission.
- **Write-once storage + signed retrieval** — documents stored lazily on
  first request in the S3 bucket under private `invoices/<id>.<pdf|xml>`
  (never `uploads/`); determinism makes the write-once race-proof (second
  render = identical bytes). `/api/invoices/[id]/[format]`: admin session
  OR `?t=` HMAC token (`access.ts`, TOKEN_SECRET, 15-min TTL, binds
  id+format+exp) — minted ONLY on the success/lookup page (the unguessable
  Stripe session id is the buyer's proof of claim); anonymous/foreign/
  expired/tampered/editor ⇒ 403, unknown ⇒ 404 (full matrix in
  `invoice-doc-route.spec.ts` against real MinIO). hooks.server.ts now
  resolves the staff session on `/api/invoices/*` too (route decides authz;
  the hook only answers who is asking).
- **Email delivery** — `modules/email` gained typed attachments
  (`EmailAttachment`; Resend adapter posts base64; the log records
  {filename, contentType, size}). Confirmation email attaches the invoice
  PDF via the optional `WebhookDeps.invoiceAttachment` seam
  (`invoicePdfAttachmentForOrder`) — attachment-path chosen over link-only
  (PDFs are ~12 KB); ANY document-layer failure is caught and the email
  still goes (customer keeps the durable link; test pins it). New template
  `invoice-email` for the admin re-send. `order-confirmation` data gained
  optional `invoiceNumber`/`orderUrl` — the durable no-account way back is
  `PUBLIC_SITE_URL + /cos/succes?session_id=…` (`orderLookupUrl`).
- **Customer access** — success page shows a "Factura ta" box (PDF + XML
  links, fresh 15-min tokens per load) and the email links back to it.
- **Admin** — order detail: PDF/XML download links per document, re-send
  action (idempotency key = invoice id + hidden page nonce ⇒ double-click
  sends once, fresh page = deliberate resend), wired next to the NEXT-6
  storno/issue action. Orders list: month picker →
  `/admin/orders/export?month=YYYY-MM` = zip of `facturi.csv`
  (semicolon-separated, comma decimals — RO Excel/accounting import) + all
  PDFs/XMLs; admin-only, month filtered on the Bucharest calendar.
- **Serverless constraint enforced** — a grep spec (documents.spec.ts)
  fails if anything under modules/invoice, modules/email, api/invoices,
  api/stripe or admin/orders imports `fs`; `DEPLOY_TARGET=vercel pnpm
  build` verified.
- `util/money.ts` additions: `centsToDecimal` (dot/comma) and
  `centsPerUnitToDecimal` (4-decimal unit net) — amounts still meet strings
  only there.
- Tests — `pdf.spec.ts` (determinism, text-layer completeness, diacritics,
  storno, neplătitor); `efactura.spec.ts` (validity+snapshot agreement,
  property over carts×rates, category O, storno shape, validator bites on
  tampering, submitter seam honesty); `access.spec.ts` (token matrix);
  `documents.spec.ts` (write-once with counting storage double, seam fired
  once, dry-run email carries attachment meta+number+link, broken doc layer
  never blocks email, idempotent resend, fs-grep); route specs for download
  authz (real MinIO) and the monthly export (zip contents, CSV shape,
  guards). e2e: purchase → invoice download (owner token + tamper/anon 403)
  → admin download/resend/export, in `settings.e2e.ts` (it owns
  site_settings; issuer config completed via the real settings UI).
  Verified: gate green (lint/check/`test:unit` 618), full e2e green both
  sites (77 passed / 3 skipped), migrate clean on fresh AND populated DBs,
  `DEPLOY_TARGET=vercel pnpm build` green.

## Invoices part 1 — the fiscal record: numbering, snapshot, VAT, storno (2026-08-07, NEXT-6)

`modules/invoice` owns the DATA of Romanian invoicing; NEXT-7 renders/delivers
the document and must need nothing beyond what is stored here. Migration
`0016_special_ken_ellis` (tables `invoices`, `invoice_lines`, `invoice_series`;
`orders.billing_company` jsonb; append-only triggers). No new env vars. One new
setting key: `invoice.vatUnregisteredMention` (default „Neplătitor de TVA”).

- **Append-only record** — `invoices` + `invoice_lines` store a COMPLETE
  snapshot at issue time: issuer identification copied from settings (a later
  settings edit cannot rewrite history — proven by test), buyer (name, email,
  flattened shipping address, optional B2B company fields), series/number/
  display number (`BSL-0042`), issue = due date (orders are prepaid), per-line
  qty/unit-price/VAT-rate-bp/net/vat/gross and summed totals, `mentions`
  (neplătitor mention + payment-terms note). Immutability is enforced at the
  DB level — `BEFORE UPDATE OR DELETE` triggers on both tables raise (in
  migration 0016; TRUNCATE deliberately stays possible for the test harness)
  — and at the service level (no update/delete API). The `orders` FK has no
  cascade, so an invoiced order cannot be deleted. GDPR erase (`modules/gdpr`)
  now also nulls `orders.billing_company` but leaves invoices intact
  (Legea 82/1991 art. 25 retention, GDPR art. 17(3)(b); the erase summary/CLI
  reports `invoicesRetained`) — decision + basis in `modules/invoice/README.md`.
- **Gapless race-free numbering** — `invoice_series` (series PK, next_number);
  allocation is `UPDATE … SET next_number = next_number + 1 … RETURNING` so
  concurrent issuances serialize on the row lock INSIDE the issuing
  transaction: rollback returns the number (no gap), unique `(series, number)`
  backstops duplicates. The series row is created on first use from
  `invoice.seriesPrefix`/`invoice.nextNumber` settings (so a series can
  continue off-app numbering); afterwards the ROW is the authority — proven by
  a test that edits the setting and issues again. Race test: 8 truly
  concurrent issuances → consecutive numbers, then continuation; green on
  `pg` AND `neon` drivers.
- **VAT in integer bani** — `modules/invoice/vat.ts` (pure): catalog prices
  are gross (what Stripe charged), VAT is EXTRACTED per line —
  `vat = gross·r/(10000+r)` rounded HALF-UP per line, totals = sums of lines
  (per-line is what RO practice/Ordinul 2634/2015 expects; rationale + the
  pinned case where total-rounding disagrees are in the README and
  `vat.spec.ts`). `company.vatRegistered=false` ⇒ 0% lines + the
  `invoice.vatUnregisteredMention` setting snapshotted into `mentions`.
- **Automatic idempotent issuance** — the webhook issues the invoice INSIDE
  the same `runOnce` ledger transaction that creates the order (paid orders
  only), so a redelivery/resend cannot double-issue (partial unique index
  `(order_id) WHERE kind='invoice'` backstops). `charge.refunded` issues the
  storno the same way: a NEW document, own number in the same series,
  `storno_of_invoice_id` → original, lines NEGATE the original's stored
  amounts (never recomputed — exact reversal; one storno per invoice by
  unique index). Issuance failure (issuer settings unset/placeholder —
  `REQUIRED_ISSUER_SETTINGS`) never fails the order: recorded as
  `invoice-failed`/`storno-failed` on `order_events`, naming the missing keys.
- **B2B capture** — optional company fields (name/CUI/Reg. Com.) on the cart
  checkout form (`parseBuyerCompanyForm`: all-empty ⇒ consumer sale, CUI shape
  validated via the new `$lib/util/cui.ts` CUI_PATTERN, name required if any
  field set), carried in session metadata key `company` (compact `{n,c,r}`),
  stored on `orders.billing_company`, snapshotted into the invoice buyer
  fields. Erased on GDPR anonymization; retained on the invoice.
- **Admin surface** — orders list: new filter `invoice-missing` (paid or
  refunded without invoice, or refunded without storno) + amber „fără
  factură” badge; `listOrders` now left-joins the fiscal documents and
  returns `invoiceNumber`/`stornoNumber` per row (`OrderListRow`). Order
  detail: fiscal-documents box (number, kind, date, gross) and the one-click
  `?/issueInvoice` action → `ensureInvoicesForOrder` (locks the order row
  FOR UPDATE — safe against a racing webhook redelivery — issues whatever is
  missing: invoice, plus storno for refunded orders; admin-role re-checked in
  the handler). New order-event kinds rendered: `invoice-issued`,
  `invoice-failed`, `storno-issued`, `storno-failed`.
- **Module boundaries kept honest** — invoice/service writes `order_events`
  via schema (documented: importing the shop service barrel would cycle);
  webhook imports `$lib/modules/invoice/server` + `$lib/modules/settings/server`;
  CUI_PATTERN moved from the settings registry to `$lib/util/cui.ts` because
  e2e helpers import `shop/checkout.ts` outside Vite (no `$lib` there).
- Tests — `vat.spec.ts` (rate table incl. the exact-.5 tie at 3 bani/20%, the
  per-line vs per-total divergence case, integer guards); `invoice.spec.ts`
  (race; snapshot incl. later-settings-edit immunity; neplătitor; webhook
  exactly-one-invoice under redelivery AND dashboard resend; storno negation
  with original bit-for-bit unchanged; DB-level UPDATE/DELETE rejection incl.
  drizzle-level and order-delete FK; failure → `invoice-failed` note →
  work-queue filter → retry-after-fix → idempotent second click; refund
  without invoice → `storno-failed` → retry issues both; erase leaves the
  snapshot readable and reports the retained count); `orders-page.spec.ts`
  (the REAL `?/issueInvoice` action: editor 403 writes nothing, no-settings
  400 with trail entry, success + detail load shows the document);
  `shop.spec.ts` updated: order-creation trail is now `created` +
  `invoice-failed` (that spec runs settings-less on purpose — the failure
  path is exercised by every legacy webhook test). e2e `global-setup` resets
  order+fiscal tables AND `processed_events` via TRUNCATE (row DELETE is
  trigger-blocked on invoices; the ledger row for the fixed per-site webhook
  event id would make a rerun's first delivery a duplicate). `shop.e2e.ts`
  had a STALE pre-NEXT-5 expectation (never rerun since — NEXT-5 had no e2e
  deliverable): same-event-id redelivery now correctly expects
  `duplicate-event`, and a new-event-id resend covers `duplicate-session`.
  Verified: gate green (`lint`/`check`/`test:unit` 582), `test:neon` green
  (582/582), migrate clean on fresh AND populated (2 pre-existing orders) DBs,
  FULL e2e green on both sites (75 passed / 3 skipped).

## Order lifecycle: event ledger, fulfillment states, admin work queue (2026-08-07, NEXT-5)

The two foundations invoicing (NEXT-6/7) and shipping (NEXT-8) sit on:
exactly-once webhook processing for EVERY event type, and a fulfillment
dimension on orders with an audit trail. Migration `0015_furry_eternity`
(new tables `processed_events`, `order_events`; `orders.fulfillment_status`
+ index). No new env vars.

- **`processed_events` ledger** — `lib/server/event-ledger/` (`schema.ts` +
  framework-free `core.ts`). `runOnce(db, {provider, eventId, eventType},
  effect)` claims the (provider, event id) PK by insert INSIDE the same
  transaction the effect writes through: redelivery of ANY handled type skips
  the effect and reports the recorded `outcome` (so admin/debugging can see
  why an event did nothing); concurrent deliveries serialize on the claim; a
  throwing effect rolls back claim + partial writes together, so a poisoned
  event stays retryable. **Retention: 90 days** (`PROCESSED_EVENTS_RETENTION_DAYS`
  in core.ts) — Stripe retries ≤3 days and allows manual dashboard resends for
  30; 90 is comfortably past both while keeping the table a bounded working
  set (the durable history is `order_events`). Wired into the existing
  `runRetentionSweep` (`server/retention.ts`), so both the VPS cron script and
  the Vercel cron route sweep it — no new deploy step.
- **Webhook idempotency is now two-layered** (`modules/shop/webhook.ts`):
  the ledger keys on the provider EVENT id (new outcome `duplicate-event`,
  carrying the first delivery's outcome); the unique `stripe_session_id`
  claim still collapses the same SESSION arriving under a NEW event id
  (`duplicate-session` — Stripe dashboard resends do this). `charge.refunded`
  is idempotent for the first time (before: a redelivery re-ran the handler);
  unknown event types are acknowledged WITHOUT a ledger row (no effect to
  guard; would grow with every category Stripe adds). Order confirmation email
  stays post-commit + idempotency-keyed on the order id.
- **`orders.fulfillment_status`** — separate dimension from payment `status`:
  `unfulfilled → packed → shipped → delivered`, plus `returned` (from
  shipped/delivered) and `cancelled` (only BEFORE shipping); `packed →
  unfulfilled` is a deliberate unpack correction; `returned`/`cancelled` are
  terminal. Pure state machine in `modules/shop/fulfillment.ts` (client-safe —
  the admin UI renders legal moves from it, typed `IllegalTransitionError`);
  THE single writer is `transitionFulfillment` (`fulfillment-service.ts`),
  which locks the row (`FOR UPDATE`), validates, and appends the matching
  `order_events` row in the same transaction — status and history cannot
  drift. A unit spec greps all of src and fails if anything else writes the
  column. Migration backfill: pre-existing `refunded` orders →
  `cancelled` (never going to be fulfilled; must not look like pending work),
  everything else `unfulfilled` via the column default — verified against a DB
  seeded with pre-migration orders.
- **`order_events` audit trail** — append-only per-order history (kind,
  actor = staff email or `stripe-webhook`, from/to status, note). Writers:
  webhook (`created`, `refund-marked`), fulfillment service
  (`fulfillment-transition`). Invoices/AWBs hook into the same trail next.
- **Admin work queue** — `/admin/orders?f=…`: default (and unknown-filter
  fallback) is `action` = paid orders still `unfulfilled`/`packed` — the daily
  to-do, oversold included and badged; `oversold` = flagged orders still
  pre-shipping (the ones where restock/partial-refund/apology is undecided —
  the flag existed since FIX-5 but nothing consumed it); `all`; or any single
  fulfillment status. `/admin/orders/[id]`: fulfillment badge, history
  timeline, and the LEGAL transitions as form-action buttons with a note
  field — action re-checks `role === 'admin'` in the handler (defense in
  depth), 400s an illegal/unknown target without writing.
- Tests — integration (`shop.spec.ts`): duplicate `charge.refunded` marks
  refunded ONCE and the redelivery reports the ledger hit (fails pre-ledger);
  ledger row + effect roll back atomically on a poisoned event, retry then
  succeeds; same session under a new event id still yields one order/decrement
  with both event ids on the ledger. `event-ledger.spec.ts`: first/duplicate/
  cross-provider delivery, rollback, 3-way concurrent race → exactly one
  effect. `retention.spec.ts`: 91-day-old ledger row swept, 31-day-old
  SURVIVES the 30-day counter sweep. `fulfillment.spec.ts`: full legal-
  transition table, everything else rejected, single-writer grep.
  `orders-page.spec.ts` (real route modules against TEST_DATABASE_URL):
  service transition + event atomicity, illegal transition writes nothing,
  work-queue filters incl. oversold entering/leaving the queue, editor 403
  before any write. Verified: gate green, `test:neon` green (553/553),
  migrate clean on fresh AND populated DB.

## RO legal surface + consent-gated analytics (2026-08-07, NEXT-4)

The NEXT-3 settings now RENDER, and analytics exist behind the consent gate
that was left for them. No schema changes; three new OPTIONAL env vars
(`PUBLIC_ANALYTICS_*`, documented in `.env.example` + DEPLOYMENT.md §2).

- **Trader identification renders from settings** — `modules/settings/legal.ts`
  (`legalIdentity()`: pure display model; unset/blank/`PLACEHOLDER — …` values
  become `null`, `displayCui()` RO-prefixes exactly when
  `company.vatRegistered`) + `LegalIdentity.svelte`, rendered by the (public)
  layout footer on EVERY public page and, boxed as `legal-page-identity`, on
  the legal pages by `/pagini/[slug]` (slugs in `LEGAL_PAGE_SLUGS`). ANPC
  SAL/SOL links come from `legal.anpc*Url` settings with
  `target=_blank rel=noopener`. `legal.spec.ts` SSR-renders the component
  (this repo's first `svelte/server` render specs — the pattern works in the
  node vitest project) and scans components/routes/site-configs asserting no
  hardcoded Reg. Com./CUI/anpc.ro/ec.europa.eu literal ever appears.
- **Cookie policy is derived from code** — `modules/gdpr/cookies.ts` is THE
  inventory (auth session, `cart`, `cookie_consent`, `chat_session`,
  `PARAGLIDE_LOCALE`); `CookieTable.svelte` renders the policy table from it.
  `cookies.spec.ts` closes the loop: it greps src for `cookies.set/delete`
  and `document.cookie` writes — a NEW cookie fails the suite until it gets
  an inventory entry (server-only names are literals in the inventory, pinned
  to the real constants by the spec). New seeded page
  `/pagini/politica-de-cookie-uri` (`COOKIE_PAGE_SLUG`, `ensurePage` — the
  lawyer-editable prose must NOT duplicate the table). Linked from the
  consent banner ("Află mai multe" now points here, not at privacy) and both
  sites' `footerLinks`.
- **Analytics seam** — `modules/analytics/`: `selectAnalyticsProvider(env)`
  returns `null` (no-op, the default — nothing ships) or a serializable
  script config for `plausible`/`umami` when the full
  `PUBLIC_ANALYTICS_{PROVIDER,HOST,SITE_ID}` trio is present; half-set or
  unknown throws (chat-provider pattern), and `launch:check` reports it
  (a half-set trio would 500 every public page). `server.ts` is the node-safe
  barrel (no `.svelte`) for scripts/`$lib/server`. Both providers run
  cookieless — `cookieNames` exists for revocation + the inventory spec, so a
  future cookie-setting provider fails tests until the policy knows it.
- **Consent gating end-to-end** — the (public) layout load ships
  `data.analytics`; `AnalyticsLoader.svelte` (mounted ONLY there — admin/api
  are structurally untracked, plus `isTrackablePath()` as defense) injects
  the script in an `$effect` gated on `shouldLoadAnalytics(config, decision,
  path)` and removes it on cleanup. The live decision is
  `localDecision ?? data.cookieConsent`, fed by the banner's new `onchange`
  prop — accepting tracks immediately, no reload. `track()` (`events.ts`)
  sanitizes custom-event props (PII-named keys, email/phone-shaped values
  dropped); nothing sends custom events yet.
- **Revocation** — `ConsentManager.svelte` on the cookie-policy page:
  re-reads `document.cookie` on mount (`consentFromCookieHeader`), buttons
  accept/revoke; revoke rewrites the consent cookie, drops provider-declared
  analytics cookies and `location.reload()`s (removing the tag would leave an
  executed script's listeners alive — reload is the honest stop).
- **e2e** — `analytics-consent.e2e.ts`: playwright config points
  `PUBLIC_ANALYTICS_HOST` at each preview server's OWN origin (nothing leaves
  localhost; other specs just 404 the script URL harmlessly), the spec
  intercepts the script route with a stub that phones a same-origin endpoint:
  refuse ⇒ zero requests, accept ⇒ exactly one tag + one request (and
  persists across reload), revoke on the policy page ⇒ tag gone, counters
  frozen, cookie `denied`; admin never loads it even when granted.
  `settings.e2e.ts` gained the legal-surface test (in that file ON PURPOSE —
  it depends on the company data saved by its first test, and parallel spec
  files would race the shared `site_settings`): footer identity + ANPC hrefs
  + `rel=noopener`, identity block on both legal pages, cookie table lists
  the real cookie names.
- Docs: LAUNCH-CHECKLIST Legal section (identification/ANPC boxes are now
  "fill in `/admin/settings`, renders automatically"; lawyer review of the
  three seeded pages incl. the new cookie policy stays human; analytics
  decision box added), final-smoke boxes for revocation + footer;
  DEPLOYMENT.md §2 env row. Verified: gate green, full e2e green both sites.

## Site settings: the operator-editable data layer (2026-08-07, NEXT-3)

Everything the launch checklist asks a human to "add to the site" — company
identification, ANPC/SOL links, invoice series/VAT rate, shop shipping knobs —
now has a home: `modules/settings`, edited at `/admin/settings` (the last admin
stub is gone; `StubPage.svelte` deleted). One new migration
(`0014_equal_hardball.sql`), no new env vars.

- **Storage** — `site_settings` (key text PK, value jsonb primitive,
  `updated_at`, `updated_by` → users.id on-delete-set-null). One row per
  setting so later phases add keys WITHOUT a migration. No `site_id` (one db
  per site stays binding).
- **`modules/settings/registry.ts` is THE declaration** of every known key:
  kind (`text`/`multiline`/`url`/`email`/`boolean`/`int`/`bani`/`percentBp` —
  drives the form control, the parser and the validator), default,
  `launchRequired`, `clientSafe`, and the seeded placeholder text. Groups:
  `company.*` (legal name, CUI, VAT-registered flag, Reg. Com., address,
  contact email/phone, optional IBAN/bank), `legal.*` (ANPC SAL/SOL URLs,
  extra notices), `invoice.*` (series prefix, next number, issuer place, VAT
  rate in **basis points**, payment-terms note — consumed by NEXT-6), `shop.*`
  (free-shipping threshold in **bani**, shipping note — consumed by NEXT-8).
  Reading an unknown key is a type error (`SettingKey`); an unset key returns
  the declared default. Validators are hand-rolled (no Zod in this repo) and
  return error CODES mapped to `admin_settings_err_*` paraglide messages.
  Money/VAT input converts via `parseLeiToCents` ("21" → 2100 bp, "49,90" →
  4990 bani) — integer math only. Adding a setting = registry entry + ro/en
  label messages + (if visible) a field label in the admin page's
  `fieldLabels` map; the form/action/seed/launch-rule all derive from the
  registry.
- **Read path** — `event.locals.settings` (typed in `app.d.ts`) is a lazy
  request-scoped loader set by the new `handleSettings` hook: any number of
  loads share ONE query per request (memoized promise), nothing outlives the
  request (serverless-correct — a save is visible on the next request).
  Proven by a query-counting fake-db spec. Admin settings page uses
  `loadSettingsForAdmin` instead (same single query, left-joins users for the
  audit line).
- **Client exposure is explicit** — the `(public)` layout exposes
  `data.publicSettings = clientSafeSettings(await locals.settings())`; ONLY
  registry keys marked `clientSafe` reach PageData. A spec serializes the
  layout payload and asserts IBAN/invoice-series values never appear. Nothing
  RENDERS the settings publicly yet — the footer legal block is NEXT-4's
  deliverable and should read `page.data.publicSettings`.
- **`/admin/settings`** — per-group forms (company/legal/invoice/shop)
  generated from the registry, one `?/save` action per group (hidden `group`
  field) so a half-configured site can still save company data. Server-side
  validation, per-field error codes + echoed values on `fail(400, { group,
  errors, values })`, `saved`/audit testids (`settings-field-<key>`,
  `settings-save-<group>`, `settings-error-<key>`, `settings-saved`,
  `settings-audit`). Plain no-JS POST forms (pages-editor pattern). Settings
  was already in `ADMIN_ONLY_SECTIONS` — editor gets 403 (covered in
  admin.e2e.ts).
- **Seed + preflight** — `pnpm db:seed` inserts `PLACEHOLDER — …` rows for the
  10 launch-required text keys (`seedPlaceholderSettings`, onConflictDoNothing
  — operator edits never overwritten). `pnpm launch:check` now also reads the
  target db (`settingsLaunchProblems`): every launch-required key must be
  saved, not a placeholder, and valid; `invoice.vatRateBp` has no placeholder
  on purpose — it stays "not set" until the operator consciously saves the
  rate. `--dev` acknowledges placeholders; `--no-probe` skips the db read
  (CI). Verified: `--dev` OK on the seeded local env; without `--dev` the same
  env fails with 11 site-setting problems (10 placeholders + the VAT rate).
- e2e `settings.e2e.ts`: admin saves company identification, values persist
  after reload; invalid CUI shows the field error and persists nothing.
  `global-setup.ts` now clears `site_settings` between runs.
- Gate + e2e green on both sites; migration applied cleanly on fresh AND
  populated dbs.

## Deploy pipeline: CI migrations, launch preflight, imgproxy host (2026-08-07, NEXT-2)

Everything between the Vercel/Neon branch and an executable deploy: migrations
got a home in CI, the untickable "grep for dev secrets" checklist box became a
script, and the imgproxy hosting question is decided and committed. No schema
changes, no new required env vars (`CRON_SECRET`/`DIRECT_DATABASE_URL` were
already §12 variables — they are now *enforced* on the vercel target instead
of just documented).

- **Single-source env matrix** — `apps/web/src/lib/server/env-matrix.ts` is
  the ONE declaration of required env vars (boot + Vercel extras) and of every
  committed dev-default value (.env.example secrets, compose `better:better`
  credentials, MinIO keys, the dev Stripe webhook secret). `boot.ts` now
  derives `REQUIRED_BOOT_ENV` from it; `launch-check.ts` derives everything
  else. `launch-check.spec.ts` § "env matrix single-sourcing" asserts both
  consumers see any var added to the matrix — do not grow a second list.
- **`pnpm launch:check [--dev] [--no-probe] [--target=node|vercel]`** — deploy
  preflight (rules: `src/lib/server/launch-check.ts`, CLI:
  `scripts/launch-check.ts`). Numbered report, exit 1 on any problem, exit 2
  on usage errors. Checks: missing vars per target, dev defaults, https +
  `SITE_ID`-domain agreement for `PUBLIC_SITE_URL`, `EMAIL_DRYRUN=false` ⇒
  `RESEND_API_KEY`, `CHAT_PROVIDER=anthropic` ⇒ `ANTHROPIC_API_KEY`,
  test-Stripe-key-in-live-env, imgproxy key/salt shape (hex ≥32, key≠salt),
  and a live probe: uploads `launch-check/probe.png` (1×1 PNG) with the app's
  S3 credentials, requires signed imgproxy URL → 200 and unsigned → 403,
  deletes the object after. `--dev` skips only the prod-only rules (dev
  defaults/https/domain/shape); missing vars and conditionals stay enforced.
  Verified: `--dev` passes on the local env, without it the same env fails
  with 8 numbered problems.
- **`.github/workflows/migrate.yml`** — migrations' home: `pnpm db:migrate`
  against the `DIRECT_DATABASE_URL` **repository secret** on push to `main`
  (before Vercel promotes) and on manual dispatch. Fails closed as its first
  step when the secret is unset, `concurrency: migrate-production` serializes
  runs, never seeds, and ends with **`pnpm db:status`**
  (`scripts/migrate-status.ts`, new): prints applied/PENDING per committed
  journal entry (drizzle stores the journal `when` as `created_at` — that is
  the join key), exits non-zero while any are pending, treats a missing
  migrations table (fresh db, error 42P01 on the *cause* of the wrapped
  drizzle error) as "nothing applied". The workflow YAML is under test —
  `src/lib/server/migrate-workflow.spec.ts` parses it (new devDep `yaml`) and
  asserts triggers, secret, fail-closed guard, migrate→status order, no
  seeding, concurrency.
- **imgproxy runs on Fly.io** — decided; config committed under
  `deploy/imgproxy/` (`fly.toml`: upstream v3 image, `otp`/Bucharest,
  always-on shared-cpu-1x/512MB, `/health` check, same hardening as compose;
  README: exact `fly launch`/`fly secrets set`/`fly deploy` lines, read-only
  R2 token, Cloudflare Cache Everything, rotation). Decision + cost (a few
  $/month) + rejected alternatives (Railway, VPS, Vercel Image Optimization)
  recorded in DEPLOYMENT.md §12.
- Docs: DEPLOYMENT.md §2 (preflight), §6 (pointer to `deploy/imgproxy/`), §12
  (imgproxy decision, CI migrations, first-deploy-only deploy order);
  LAUNCH-CHECKLIST.md accounts/DNS/secrets boxes updated and the Ops section
  rewritten target-conditionally (machine cron vs `vercel.json` +
  `CRON_SECRET`).
- Verified at the phase boundary: gate green, `pnpm test:neon` green, both
  `pnpm build` and `DEPLOY_TARGET=vercel pnpm build` green.

## Neon driver proven over a real WebSocket connection (2026-08-07, NEXT-1)

The `DB_DRIVER=neon` branch had shipped without ever opening a connection
(every test ran over `pg`). It is now exercised for real: the full suite runs
over the WebSocket transport against a local Neon-protocol stack, and the three
unknowns recorded below ("Verification" of the 2026-08-06 section) are answered
by passing assertions. No schema changes, no migrations; `DB_DRIVER` unset is
byte-identical to before (the only client.ts change on that path is dead code
behind `NEON_WS_PROXY`).

- **Local Neon-protocol stack**: compose service `neon-proxy` behind
  `--profile neon` (a plain `docker compose up -d` is unchanged — no new
  container, no new required env). It is Neon's own `wsproxy` — the exact
  WebSocket↔TCP proxy the serverless driver speaks against real Neon — built
  from source at a pinned commit in `docker/wsproxy/Dockerfile`, because the
  prebuilt images (`ghcr.io/neondatabase/wsproxy`, `…/neon_local`) are not
  anonymously pullable (verified: `denied` on every tag tried). Target locked
  to `db:5432` via `ALLOW_ADDR_REGEX`; host port `NEON_WS_PROXY_PORT`
  (default 5488).
- **Driver seam** (`db/client.ts`): when `NEON_WS_PROXY` (`host:port`) is set,
  the neon path dials that proxy — `wsProxy` + `useSecureWebSocket=false`
  (local proxy is plain ws://) + `pipelineConnect=false` (pipelining needs
  cleartext password auth; compose Postgres uses SCRAM). Optional
  `NEON_WS_PROXY_TARGET` (default `db:5432`) is the Postgres address as seen
  from the proxy. Unset (i.e. against real Neon, and in every prod deploy)
  none of this executes. `NEON_WS_PROXY` is host-normalized like the other
  service vars (`config/hosts.ts` now also handles its scheme-less
  `host:port` form).
- **`pnpm test:neon`** (root + web): the FULL unit+integration suite with
  `DB_DRIVER=neon` through the proxy. If the proxy is unreachable it fails
  loudly in `tests/vitest-setup.ts` with the fix in the message
  (`docker compose --profile neon up -d --build`) — it never skips, so a neon
  run can't silently degrade into a pg run. Verified both ways: green with the
  proxy up, a clear per-file error with it stopped.
- **The three unknowns, answered in code** (`src/lib/db/driver-parity.spec.ts`
  + compile-time assertions in `client.ts`):
  1. **`SET statement_timeout` on connect is honored** on a neon-driver
     connection: `SHOW statement_timeout` reports the configured value and a
     query exceeding it is cancelled server-side ("statement timeout"),
     identical under both drivers. The un-awaited `SET` in the pool's
     `connect` hook is safe because the pg protocol is strictly ordered per
     connection. (Verified against the real wsproxy + vanilla Postgres; Neon's
     own PgBouncer parameter handling remains a named residual risk — see
     DEPLOYMENT.md §12 "Known limits" for the one-off command against a free
     Neon project.)
  2. **The WebSocket transport survives the whole integration suite**: 434/434
     tests green under `pnpm test:neon`, zero skips — including the
     blog/shop/gdpr `db.transaction()` services, the drizzle migrator (every
     integration spec re-migrates over the neon connection) and the parity
     spec's explicit commit + rollback cases (a throwing transaction leaves no
     rows, byte-identical results across drivers).
  3. **The `Db` cast hides no runtime difference**: compile-time assertions
     next to the cast prove the neon drizzle type still carries every member
     `keyof Db` promises plus `$client.end()`/`transaction` (a drizzle or
     driver bump that drops one stops compiling); the parity spec's runtime
     surface check walks the pg client's prototype chain and asserts every
     member exists on the neon client. Nothing surfaced — the seam needed no
     behavioral change.
- **Pooled-connection reality check**: with the neon default of 1 connection
  per instance, 8 parallel inserts and 2 parallel interactive transactions
  through one client all complete — concurrent work QUEUES on the single
  connection (second checkout waits for the first release), it does not
  deadlock. The wait is bounded by `DB_POOL_CONNECTION_TIMEOUT_MS` (5s
  default), so a pathological pile-up sheds load instead of hanging.
- **pg-only pool internals pinned**: the three `pool.spec.ts` tests that
  assert node-postgres internals (pg.Pool options object, raw-TCP handshake
  timeout) now pass driver `'pg'` explicitly so `pnpm test:neon` doesn't swap
  the driver out from under them; their neon counterparts live in the parity
  spec.
- **Verification**: `pnpm test:neon` 434 passed / 0 skipped (57 files);
  default gate `pnpm lint && pnpm check && pnpm test:unit` green with
  `DB_DRIVER` unset (430 passed + 4 visible skips: the parity spec's neon
  half, which needs the opt-in profile); `docker compose config --services`
  without the profile lists exactly the old three services. New env vars (all
  optional, dev/test only): `NEON_WS_PROXY`, `NEON_WS_PROXY_TARGET`,
  `NEON_WS_PROXY_PORT`. New files: `docker/wsproxy/Dockerfile`,
  `src/lib/db/driver-parity.spec.ts`. Still needing a human + real accounts:
  the free-Neon-project run recorded in DEPLOYMENT.md §12 Known limits, and
  everything in "Next steps" of `docs/NEXT-VERCEL-NEON.md` from imgproxy
  hosting onward.

## Vercel + Neon as a second deployment target (2026-08-06)

On branch `feat/vercel-neon`, not merged. No schema changes, no migrations. The
target is chosen by env vars; with them unset every byte of behaviour is what
§1–§11 of DEPLOYMENT.md already described, which is why the existing suite is
the regression proof.

- **Adapter** (`vite.config.ts`): `adapter-vercel` when `VERCEL=1` (Vercel sets
  it) or `DEPLOY_TARGET=vercel`; `adapter-node` otherwise, unchanged. Vercel
  runtime is pinned to `nodejs22.x` — the Neon driver needs a global
  `WebSocket`, and everything server-side here is Node-only anyway (node:crypto,
  pg), so the edge runtime was never an option. `/api/chat` declares
  `maxDuration = 60` because the assistant streams.
- **DB driver seam** (`db/client.ts`): `DB_DRIVER` picks `pg` (default, today's
  pool, untouched) or `neon` (`@neondatabase/serverless` + `drizzle-orm/neon-serverless`).
  WebSockets, not Neon's HTTP driver: `db.transaction()` is used by
  blog/shop/gdpr services and HTTP cannot hold an interactive transaction. Two
  deliberate differences on the neon path — `statement_timeout` is applied with
  a `SET` on connect (PgBouncer rejects non-allowlisted startup parameters) and
  the pool defaults to 1 connection per function instance. An unknown
  `DB_DRIVER` throws rather than silently falling back to a real pool.
  `type Db` stays anchored to the node-postgres type; the neon branch casts,
  since both are `PgDatabase` over the same schema with `$client.end()`.
- **Retention job** (`server/retention.ts`, new): `runRetentionSweep()` extracted
  from `scripts/chat-prune.ts`, now called by both the script and
  `GET /api/cron/chat-prune` (scheduled in `apps/web/vercel.json`) — Vercel has
  no machine to run scripts on. The route is guarded by `authorizeCron()`
  (`server/cron.ts`): constant-time bearer compare, and **503 when `CRON_SECRET`
  is unset** so an unconfigured deploy cannot fall open on an empty secret.
- **Migrations**: `drizzle.config.ts` prefers `DIRECT_DATABASE_URL` (Neon's
  unpooled endpoint) over `DATABASE_URL`. Migrations run from a checkout or CI,
  never during the Vercel build.
- **Build-machine guard**: `inContainer()` returns false when `VERCEL`/`CI` is
  set, so the service-host normalization below can never fire in a build.
- **imgproxy stays external** (Fly/Railway/VPS). Teaching the media layer a
  second transform provider would touch `imageSources()` — the function every
  page renders through — and that risk was explicitly not worth taking for this
  step. `src/lib/modules/media/*` and every page are untouched.
- **Verification**: 427 tests green (411 existing + 16 new: driver selection,
  cron auth incl. the fall-open case, retention sweep against the real schema);
  `pnpm check` and lint clean; both `pnpm build` and `DEPLOY_TARGET=vercel pnpm build`
  succeed, the latter emitting `nodejs22.x` functions with streaming enabled and
  `maxDuration: 60` on `/api/chat`. Not deployed live — needs the accounts.

## Initial content directory + service-host normalization (2026-08-06)

Two additions after FIX-8: no schema changes, no migrations. One new optional
env var (`CONTENT_DIR`) and one new script (`pnpm content:init`).

- **`content/` is where a site's starting content lives** (`content/README.md`).
  Files are ordinary export bundles, imported by `pnpm db:seed` after the pillars
  (an import needs them) and by `pnpm content:init` on demand: `content/common/`
  for every site, then `content/<SITE_ID>/`, each in filename order (`010-`,
  `020-` prefixes), so a site-local file can update a common slug. Loader is
  `modules/content/init.ts` — it uses `node:fs`, so it is deliberately NOT in the
  module barrel and stays out of the app bundle. Missing directories are skipped;
  a broken bundle is reported per file and skipped rather than aborting the run,
  and `db:seed` exits non-zero if any failed. Idempotent via `importContent`
  (upsert by slug, media matched by storage key). `content/examples/` holds a
  copyable reference bundle and is never imported. Details under CLI scripts.
- **Service hostnames now adapt to where the process runs** instead of being
  pinned in `.env` — rule and rationale in Env & environment quirks. This
  unblocked the integration suite, `db:migrate` and the seed scripts on the HOST
  with the committed `.env`, which previously died with `ENOTFOUND
  host.docker.internal` and needed a manual override per command.
- **Verification**: full unit+integration suite (411 tests) green on the host
  against the committed `.env`; a `dev-run.sh` launch driven through home → blog
  → article → shop → add-to-cart → cart → quiz → chat → admin login in chromium
  with no 4xx/5xx and no JS errors; a bundle dropped into `content/common/`
  confirmed rendering as a live blog article.

## Remediation FIX-8 (audit Frontend #1–#15 — after FIX-7)

Frontend-only phase: no schema changes, no migrations, no new env vars, no
new scripts. Deliberate rendering/behavior changes are listed below.

- **Chat a11y + UX** (`ChatPanel.svelte`, `ChatWidget.svelte`):
  - The message list is now `role="log" aria-live="polite" aria-atomic="false"`
    (+ `aria-busy` while streaming) so streamed replies are announced.
  - The input has an sr-only `<label>` (message `chat_input_label`, unique id
    via `$props.id()` — the widget and /asistent can coexist on one page).
  - Opening the widget moves focus into the input (`focusInput()` instance
    export on ChatPanel); `Escape` (svelte:window) closes it and returns focus
    to the toggle; the panel container is `role="dialog"`.
  - Auto-scroll only pins to the bottom while the reader is already within
    ~48px of it (scroll listener sets a plain `pinned` flag) — scrolling up to
    re-read is no longer hijacked per token.
  - **Mid-stream errors**: a partial assistant bubble is marked
    `data-failed="true"` (red border + `chat_reply_failed` note) with a
    `chat-retry` button that re-asks the last user question; an EMPTY broken
    bubble is dropped. Retry re-POSTs the same text, so the server records the
    user message twice — accurate (it was asked twice), documented in-code.
- **Cookie banner vs chat widget** (frontend #13): `CookieConsent` publishes
  its measured height as `--cookie-banner-h` on `<html>` (ResizeObserver,
  removed on decision/unmount); the chat widget's `bottom` is
  `calc(1rem + var(--cookie-banner-h, 0px))`. Any future fixed-bottom UI
  should reuse the variable instead of racing z-indexes.
- **SEO**:
  - Home page uses `<Seo>` (title `SITE — tagline`, new `home_seo_description`
    message, canonical, OG) instead of a bare `<title>`.
  - Quiz result pages emit `<meta name="robots" content="noindex">` (PII).
  - `sitemap.xml` now also lists `/magazin`, active site-visible products
    (`listVisibleProducts`) and all CMS pages (`listPages`), each with
    `lastmod`.
  - **hreflang**: the public layout emits `<link rel="alternate"
    hreflang="ro|en|x-default">` per page (de-localized pathname re-localized
    per locale via paraglide, absolute via `canonicalUrl`); the root layout's
    display:none locale-anchor hack is GONE. NOTE: `localizeHref` does NOT
    de-localize its input — always feed it `deLocalizeUrl(url).pathname`.
- **Width-descriptor srcsets** (frontend #5): `buildSrcset` now emits
  `320w…2×w` candidates (ladder 320/480/640/768/960/1200/1600 clamped to
  [w/2, 2w] plus w and 2w; exported `srcsetWidths`); a fixed `h` scales
  proportionally per candidate so fill crops keep their aspect. `<Img>` (and
  markdown `pictureHtml`) emit `sizes` — default `${width}px` (matches the old
  1x/2x behavior), and the public cover/gallery/cart call sites pass real
  viewport-dependent `sizes`, so retina stops over-fetching. `buildSrcset` now
  REQUIRES `w` (compile-time) and ignores `dpr`.
- **CLS placeholder** (frontend #14): `imageSources` falls back to a 4:3
  height for dimensionless media (SVG without width/viewBox) instead of
  emitting no height; Tailwind preflight's `img { height: auto }` means the
  real ratio takes over on load.
- **Double-submit guards** (frontend #11): new
  `$lib/components/single-submit.ts` Svelte action (`use:singleSubmit`) —
  disables all submit buttons inside a plain POST form once a submit is
  accepted; `pageshow` re-enables (bfcache back-nav). Applied to newsletter
  signup, quiz-result email, cart setQty/remove/checkout and product add.
  Admin login (a `use:enhance` form) uses an enhance-callback `submitting`
  state instead. Reuse one of these two patterns for any NEW public form.
- **i18n**: footer legal-nav `aria-label` is now the `footer_legal_aria`
  message (was hardcoded RO). New keys (en+ro, parity 283/283):
  `chat_input_label`, `chat_retry`, `chat_reply_failed`, `footer_legal_aria`,
  `home_seo_description`.
- **formatDate** (frontend #10) needed no code change — the Europe/Bucharest
  pin + TZ-stability spec landed in FIX-7 (`$lib/util/date`); verified no
  stray `Intl.DateTimeFormat`/`toLocale*` remain outside it.
- **Tests** (new ones verified to FAIL against the pre-fix code via targeted
  stash runs): unit — width-descriptor + proportional-height srcset and the
  4:3 fallback (`imgproxy.spec.ts`; the old `1x/2x` and `height: undefined`
  assertions asserted the audited bugs and were updated), `sizes` in rendered
  article images (`markdown.spec.ts`), sitemap lists an active product + CMS
  page and skips drafts (`src/routes/sitemap.xml/sitemap.spec.ts`, real route
  handler against TEST_DATABASE_URL with `$lib/db`/`$lib/server/site`
  mocked). e2e — chat behavioral a11y (focused labelled input, role=log
  live region, Escape), mid-stream SSE error → failed bubble → retry
  (route-injected broken stream), quiz-result `noindex`, and NEW
  `e2e/frontend.e2e.ts` (home SEO metas + hreflang links, newsletter submit
  disabled while POST in flight via delayed route, mobile-viewport
  banner/chat-widget non-occlusion). Full gate + e2e green on BOTH sites.

## Remediation FIX-7 (audit Theme G, architecture #1, simplification #1–#10 — after FIX-6)

Quality phase — refactor only. No schema changes, no migrations, no new env
vars, no new scripts. The one deliberate rendering change is the pinned
timezone in `formatDate` (below).

- **Module-boundary policy is now real and enforced** (Theme G). ESLint
  (`eslint.config.js`, `@typescript-eslint/no-restricted-imports` scoped to
  `src/lib/modules/**`) forbids `../<sibling-module>/…` imports EXCEPT:
  - `../<module>/schema.ts` at **runtime** — FK relations/joins in one shared
    db legitimately need sibling table objects;
  - `import type` of anything — erased at runtime, rename-safe via tsc;
  - `*.spec.ts` files — integration specs deliberately wire modules together.
  Everything else must go through `$lib/util`, `$lib/db`, `$lib/server` or a
  module barrel (`$lib/modules/<name>[/server]`). Enforcement was proven with
  a probe fixture (runtime `../crm/service.ts` errors; schema + type-only
  pass). **Plain-node entry points** (`scripts/*`, `db/seed.ts`) still import
  module files relatively — node cannot resolve `$lib` — but they live
  outside `src/lib/modules` and are deliberately not governed by the rule.
  The three runtime violations flushed out were FIXED, not exempted:
  blog/render → `$lib/modules/media/server` (barrel now re-exports
  `imageSources`), quiz/funnel → `$lib/modules/crm/server`,
  extractMediaRefs → `$lib/util/media-refs.ts`. Consequence: `blog/render.ts`
  and `quiz/funnel.ts` are now Vite-only (they import barrels) — do NOT
  import them from plain-node scripts.
- **NEW shared layer `$lib/util`** (universal, framework-free, node-safe):
  `slug.ts` + `money.ts` (moved verbatim from blog/shop — the blog/shop
  barrels no longer re-export them, routes import `$lib/util/{slug,money}`),
  `result.ts` (generic `Result<T,E>` — the 7 per-module envelopes and gdpr's
  EraseResult are now aliases keeping only their error unions), `email.ts`
  (`EMAIL_RE` + `normalizeEmail`, also used by auth/staff), `object.ts`
  (`isRecord`, was triplicated), `date.ts` (below), `media-refs.ts`
  (`MEDIA_REF_PREFIX` + `extractMediaRefs` — the `media:` convention shared
  by blog markdown, shop description scan and the content CLI).
- **NEW shared db helpers `$lib/db`** (node-safe, imported relatively by
  modules): `unique-slug.ts` — generic `slugTaken`/`ensureUniqueSlug(db,
  {table,id,slug}, base, fallback, excludeId)` replacing the triplicated
  per-table copies (blog/shop/quiz) and pages' collect-all variant;
  `pillar-tags.ts` — `resolvePillarRows`/`setPillars`/`pillarSlugsFor` over a
  `PillarJoin` descriptor replacing the duplicated validate+replace+read in
  blog and shop. Quiz keeps its single `pillar_id` column logic. Any NEW
  sluggable/pillar-tagged entity must use these. Covered by
  `db/pillar-tags.spec.ts`.
- **NEW route helpers**: `$lib/server/forms.ts` — `formStr`/`formStrAll`
  (~40 `String(form.get())` reads), `failResult` (not-found→404-else-400 +
  detail echo; replaces 3 `failOf` copies + pages' inline map),
  `parseListFilter(url, statuses)` (admin list ?status/?q parsing + filter
  echo), `createEntityAction` (the identical create→303-to-editor action on
  all 4 admin list pages; hooks for createdBy + products' post-create Stripe
  sync). `$lib/server/site.ts` gained `resolveSitePillars()` (the
  {slug,name} mapping previously ×4). Public routes (newsletter, cos, login,
  quiz result) still read forms inline — they were not part of the repeated
  admin boilerplate.
- **`formatDate(d, style)`** (`$lib/util/date.ts`): styles
  medium/long/medium-time/long-time, always ro-RO, **timezone pinned to
  Europe/Bucharest** — replaces 11 per-page `Intl.DateTimeFormat`
  declarations and closes the SSR/client hydration mismatch near midnight
  (server UTC vs visitors UTC+2/+3). Dates can render one day different from
  a UTC server's old output — that is the fix, not a regression.
- **Shared editor components**: `$lib/components/CoverField.svelte` and
  `PillarChecklist.svelte` replace the duplicated cover card + pillar
  checkbox list in the article and product editors (labels/testids/aspect
  come in as props — message keys are per-editor). The quiz editor's pillar
  control is a single-select `<select name="pillar">` with a none-option — a
  different control, deliberately left alone.
- **Media delete protection is explicit, not an import side effect**
  (simplification #10): `registerMediaReferenceCheck` and its hidden global
  array are GONE. `deleteMedia(deps, id)` takes `MediaDeleteDeps` whose
  REQUIRED `referenceChecks` field carries the list; the app's one wiring is
  `MEDIA_REFERENCE_CHECKS` in `$lib/server/media-library.ts` (articles +
  products). **Any NEW module that stores media ids/keys must add its check
  there** — `media-library.spec.ts` pins the wired names so a silent drop
  fails CI. hooks.server.ts no longer imports blog/shop server barrels for
  side effects (chat's fail-fast import stays — that one is env validation).
- **Dead code removed** (each verified reference-free across
  src/tests/e2e/scripts): `isPurchasable`, `createImgUrl`, media/server.ts's
  raw imgproxy re-export block, the public unguarded `/dev/form` page (+ its
  `dev_form_heading` message key, en+ro), and ~24 never-imported const
  barrel re-exports (ADMIN_ONLY_SECTIONS, LOGIN_RATE_LIMIT,
  DEFAULT_PAGE_SIZE, HISTORY_LIMIT, MAX_MESSAGE_CHARS, CHAT_MAX_TOKENS,
  CHAT_RETENTION_DAYS, ANTHROPIC_*, BUNDLE_EXCLUDED_COLUMNS,
  CONTENT_BUNDLE_VERSION, CONTENT_TYPES, CONSENT_KEYS,
  CONFIRM_TOKEN_TTL_SECONDS, NEWSLETTER_CONFIRM_PURPOSE,
  CONSENT_MAX_AGE_SECONDS, PRESIGN_EXPIRES_SECONDS,
  UPLOAD_TICKET_TTL_SECONDS, CART_MAX_LINES/QTY, CART_METADATA_KEY,
  MOCK_CHECKOUT_URL_BASE, STRIPE_MAX_NETWORK_RETRIES/TIMEOUT_MS_DEFAULT).
  The underlying consts remain where internally used; only the barrel lines
  went. If a later phase needs one publicly, re-export it again deliberately.
- **Tests**: new `db/pillar-tags.spec.ts`, `util/date.spec.ts`,
  `server/media-library.spec.ts`; `util/slug.spec.ts` + `util/money.spec.ts`
  moved with their modules' files; media.spec now injects its fake reference
  check. Full gate green (lint incl. the new boundary rule, check, 389 unit
  tests), e2e green on both sites, both SITE_IDs boot.
- **Runner gotcha discovered this phase**: this host has NO chromium system
  libraries (`libnspr4` etc.) and no root — a bare `pnpm test:e2e` fails all
  tests in ms with `browserType.launch … error while loading shared
  libraries`. Workaround that produced this phase's green run: `apt-get
  download` the ~16 debs with user-writable state dirs (`-o
  Dir::State::Lists=… -o Dir::Cache=…`), `dpkg-deb -x` into a scratch root,
  and run `LD_LIBRARY_PATH=<scratch>/usr/lib/x86_64-linux-gnu:… pnpm
  test:e2e`. If /tmp was wiped, redo it (or `playwright install-deps` where
  root exists). Both sites verified booting from the adapter-node build
  (home 200, /api/health ok) with the same env as DEPLOYMENT.md.

## Remediation FIX-6 (audit resilience #9/#10, security H3/M1/M2/L1–L7 — after FIX-5)

- **Fail-fast boot env validation** (resilience #10): `$lib/server/boot.ts`
  `assertBootEnv()` runs at `hooks.server.ts` module init — a deploy missing
  any of `SITE_ID`, `DATABASE_URL`, `PUBLIC_SITE_URL`, `BETTER_AUTH_SECRET`,
  `TOKEN_SECRET`, `S3_*` (4), `IMGPROXY_URL/KEY/SALT` refuses to start with
  ONE message listing every problem. Conditionals: `RESEND_API_KEY` required
  when `EMAIL_DRYRUN=false`; `STRIPE_WEBHOOK_SECRET` required when a real
  `STRIPE_SECRET_KEY` is set; `TOKEN_SECRET === BETTER_AUTH_SECRET` refused.
  Verified against the adapter-node build (process dies at import with the
  message). Any NEW required env var must be added to `REQUIRED_BOOT_ENV`
  (or as a conditional) in boot.ts + .env.example + DEPLOYMENT.md §2.
- **`/api/health` never 500s on missing env** (resilience #9): the route
  wraps `getDb()`/`getStorage()` construction (`tryConstruct`) and
  `checkHealth` now takes nullable deps — an unconstructable dependency is an
  immediate `'error'` check, answered 503 `{status:'degraded', checks}`.
- **NEW ENV VAR `TOKEN_SECRET`** (L5): dedicated HMAC secret for newsletter
  confirm tokens (`crm getTokenSecret`), chat session cookies
  (`chat getChatSecret`), quiz funnel confirm links (`getQuizFunnelDeps`)
  and the new upload tickets — all via shared `$lib/server/secrets.ts`
  `tokenSecretFrom(env)` which throws if unset OR equal to
  `BETTER_AUTH_SECRET`. **Rotating/introducing it invalidates outstanding
  confirm links and chat cookies** (chat: verify fails → 403 until the widget
  is reset or DELETE /api/chat — documented, accepted). BETTER_AUTH_SECRET
  now signs staff sessions ONLY.
- **imgproxy secret hygiene** (H3): docker-compose `IMGPROXY_KEY/SALT` use
  `${VAR:?}` — NO committed fallback pair anywhere (an empty pair would
  disable signing entirely; the old committed pair is burned in git history —
  never reuse it). `.env.example` ships empty placeholders + `openssl rand
  -hex 32` instructions; local dev `.env` values were rotated this phase.
  Rotation procedure documented in DEPLOYMENT.md §6.
- **SVG uploads stay allowed but defanged** (M1 — option B; dropping svg
  would have broken the seeded product covers): compose/prod imgproxy get
  `IMGPROXY_SANITIZE_SVG=true` (scripts/handlers stripped — integration-
  tested against the live container with a malicious SVG) and `imageSources`
  signs `att:1` into every SVG URL (`ImgOptions.attachment`) so direct
  navigation downloads instead of rendering in the imgproxy origin. Also
  added source caps `IMGPROXY_MAX_SRC_FILE_SIZE=15 MiB` /
  `IMGPROXY_MAX_SRC_RESOLUTION=50` (L7). The imgproxy container must be
  RECREATED (`docker compose up -d imgproxy`) after pulling this phase.
- **Proxy IP trust documented** (M2): DEPLOYMENT.md §3 "Client IPs behind
  the proxy" — `ADDRESS_HEADER`/`XFF_DEPTH` per topology (1 proxy → xff/1;
  Cloudflare → cf-connecting-ip; direct → neither; never a header the edge
  doesn't strip). Commented stubs in .env.example. No code change needed —
  adapter-node reads these at runtime.
- **Bounded request bodies** (L1): `$lib/server/body.ts` `readJsonBounded`
  reads the stream and bails the moment the cap is crossed (content-length
  is treated as a hint only — it's client-forgeable and absent on chunked).
  Chat: 32 KiB → 413; quiz submit: 256 KiB → 413 (was a header-only check).
  Reuse this helper for any new JSON endpoint. adapter-node's default 512 KiB
  `BODY_SIZE_LIMIT` remains the global backstop (form actions rely on it).
- **Log redaction** (L2): `formatServerError` passes the path through
  `redactLogPath` — `/newsletter/confirm/…` and `/unsubscribe/…` log as
  `…/[redacted]`. Any NEW token-in-path route must be added to
  `TOKEN_PATH_PREFIXES` in `$lib/server/log.ts`.
- **Upload confirm bound to presign** (L3): presign now returns a signed
  `ticket` (`media/upload-ticket.ts`, HMAC over key+exp, 1h TTL, secret =
  TOKEN_SECRET) which confirm requires for that exact key (403 `ticket`
  otherwise) — a staff session can no longer register arbitrary bucket
  objects (seed assets, others' pending uploads) as its media rows. Ticket
  check lives in the ROUTE; the framework-free media service API is
  unchanged (scripts/specs/content-import unaffected).
- **Deliberately deferred — L6** (Stripe `processed_events` ledger): both
  handled event types are already idempotent by domain keys (orders' unique
  `stripe_session_id` claim-by-insert; `charge.refunded` is an idempotent
  status flip); a persistent event-id table would add retention burden
  without closing a real hole. Revisit only if a NON-idempotent event
  handler is ever added.
- **Tests** (fail-against-old verified via targeted stash runs where
  non-obvious): `boot.spec.ts` (parameterized missing-var, dryrun/stripe
  conditionals, secret-equality), `secrets.spec.ts` (pure + wiring: getters
  return TOKEN_SECRET; tokens signed by the app do NOT verify under
  BETTER_AUTH_SECRET), `health-route.spec.ts` (503 not 500 — mocks `$lib/db`
  + media server barrel to throw), `body.spec.ts` (endless chunked stream
  abandoned within ~cap bytes; header-only rejection), `chat-route.spec.ts`
  (413 before any dependency is touched), `upload-ticket.spec.ts`,
  log redaction cases, imgproxy `att:1` unit + live sanitize/attachment
  integration test in `media.spec.ts`.
- No schema changes, no new migrations. New env var: `TOKEN_SECRET`
  (REQUIRED everywhere; e2e/preview inherit it from root `.env`). New
  exports: `assertBootEnv`/`bootEnvProblems`/`REQUIRED_BOOT_ENV`
  (`$lib/server/boot`), `tokenSecretFrom` (`$lib/server/secrets`),
  `readJsonBounded` (`$lib/server/body`), `redactLogPath` (log.ts),
  `signUploadTicket`/`verifyUploadTicket`/`UPLOAD_TICKET_TTL_SECONDS`
  (media server barrel), `ImgOptions.attachment` (imgproxy). Gate green;
  both sites boot from the adapter-node build (home 200 + health ok);
  media+chat e2e re-run green on both sites.

## Remediation FIX-5 (audit Theme E + data HIGH-3/LOW-2, resilience #6/#7/#8 — after FIX-4)

- **Migration 0011 — covering indexes** on every previously-unindexed FK/lookup
  column: `quizzes.pillar_id`/`created_by`, `quiz_results.subscriber_id`,
  `orders.email`/`stripe_payment_intent`, `order_items.product_id`,
  `articles.cover_media_id`/`created_by`, `products.cover_media_id`,
  `media.created_by` — plus **unique `lower(email)` indexes** on `subscribers`
  and `users` (case-variant duplicates now fail at the DB even from writers
  that bypass `normalizeEmail`; keep normalizing — the citext route was not
  taken, no extension needed). Verified on fresh AND populated dbs.
- **Media reference integrity** (data HIGH-3): the delete-blocking reference
  checks already covered article cover/body and product cover/gallery; the
  actual dangling path was `products.description_md` `media:` refs — the
  products check now scans it (id and storage-key forms). Any NEW table that
  references media must still register a `MediaReferenceCheck` (see media
  service docs).
- **Quiz submit is idempotent** (resilience #8, migration 0012): nullable
  `quiz_results.client_token` + unique `(quiz_id, client_token)`. The quiz
  page sends a per-mount uuid header `x-quiz-attempt`; the server stores
  `token.sha256(answers)` and resolves duplicates via onConflictDoNothing +
  re-select, so refresh/replay returns the ORIGINAL result row. Same token
  with EDITED answers is deliberately a new attempt (digest differs).
  Token-less writers (curl, other callers of `submitQuiz`) keep non-idempotent
  behavior — nulls never collide.
- **Rate-limit counters are pruned** (resilience #6): new shared
  `pruneStaleRateLimits(db, table, cutoff)` in `$lib/server/rate-limit`.
  `pruneChatSessions` now returns `{ sessions, rateLimitRows }` (callers
  updated) and sweeps `chat_rate_limits`; `pnpm chat:prune` also sweeps the
  generic `rate_limits` and `login_attempts` (same counter shape / growth
  cause, introduced with FIX-1 after the audit). Cron wiring note in
  DEPLOYMENT.md still applies — one daily `chat:prune` covers all retention.
- **Overselling detected + flagged, not auto-refunded** (resilience #7,
  migration 0013): the webhook's stock decrement is an un-floored
  `UPDATE … RETURNING` inside the order transaction; a negative result clamps
  stock back to 0 and sets the new `orders.oversold` flag (red badge in
  /admin/orders list + detail, message key `admin_order_oversold`). Reasoning
  recorded in webhook.ts: auto-refund would put an external Stripe call back
  inside the transaction (undoing FIX-2/FIX-3 discipline) and a human should
  decide between restock/partial refund for a possibly multi-line order; a
  checkout-time reservation system was judged too heavy (expiry sweeps,
  abandoned sessions) for current traffic. `decrementedStock` (pure helper)
  was deleted with its spec — the floor lives in the detect-and-clamp path.
- **Tests** (each demonstrably FAILED pre-fix via targeted `git stash` runs):
  `db/integrity.spec.ts` (index presence for all 12, forced-plan
  `enable_seqscan=off` EXPLAIN for the refund-webhook + quiz-pillar lookups,
  case-variant subscriber/user inserts rejected with 23505); shop spec
  (description_md media refs claimed; oversell flag + floor; last-unit race
  flags only the second order; exact sell-out unflagged); quiz spec (5 RACED
  duplicate submits collapse to one row; edited-answers/token-less paths
  still insert); chat spec (stale `ip:`/`session:` counter rows deleted, live
  ones survive).
- Migrations 0011/0012/0013 applied to sleep/life/test dbs and verified on a
  scratch fresh db. No new env vars or scripts. Both sites boot (home 200,
  /api/health ok). New exports: `pruneStaleRateLimits` (rate-limit barrel),
  `submissionKey` (quiz service); removed export: `decrementedStock` (shop).

## Remediation FIX-4 (audit Theme D / architecture #2, data HIGH-1, MED-2, MED-3 — after FIX-3)

- **Bundle types are schema-derived** (`content/bundle.ts`): the
  `*Content`/`MediaDescriptor` types are now `BundleFields<Row, Excluded>` over
  `typeof table.$inferSelect` — every persisted column travels in the bundle
  unless listed in the exported `BUNDLE_EXCLUDED_COLUMNS` map (ids, pillar ids
  — slugs travel instead, Stripe catalog ids, createdBy, timestamps; the
  rationale for each is a doc comment on the const). Dates serialize to ISO
  strings via a non-distributive `Serialized<T>` conditional. **Adding a column
  now fails to compile** in the `articleToContent`/`quizToContent`/
  `productToContent`/`mediaToDescriptor` mappers (bundle.ts) until it is mapped
  — and the import side spreads the bundle payload into insert/update values,
  so once mapped it round-trips with no further edits (a new timestamp column
  would still need a `new Date(...)` override in import.ts; the compiler flags
  that too).
- **`media.blurhash` round-trips** (was silently dropped — every imported image
  lost its placeholder). `CONTENT_BUNDLE_VERSION` bumped **1 → 2** and
  `parseBundle` requires the field: v1 bundle files are refused with a version
  error — re-export from the source site (bundles are transfer artifacts, not
  archives).
- **Missing-pillar imports are a hard failure** (data MED-2): when a bundle HAS
  pillars but NONE resolve in the target db, `importContent` returns the new
  `'missing-pillars'` error BEFORE writing anything (no rows, no bucket
  objects) and the CLI exits nonzero — previously it created an untagged,
  invisible item with a warning and exit 0. Opt back in with
  `pnpm content import f.json --allow-untagged` /
  `importContent(deps, bundle, { allowUntagged: true })`; the skipped-pillar
  warning now says loudly when the item ends up untagged. Partially-matching
  bundles still import with the resolvable subset tagged (unchanged).
- **MED-3 resolved by documentation** (on `ensureMedia` in import.ts): storage
  keys embed a per-upload uuid fragment (`mediaKeyFor`), so the bytes behind a
  key never change — match-by-key reuse on re-import is sound and never needs
  a byte refresh. Media orphaned when a re-imported item drops a reference is
  an ACCEPTED leak: rows stay in the target's media library (deletable there,
  guarded by reference checks); sweeping on import could delete media the
  target site reuses elsewhere.
- **Tests** (all demonstrably FAILED against the pre-fix code, verified by
  temporarily restoring the lossy mapper / disabling the refusal): parity tests
  in `bundle.spec.ts` compare `getTableColumns()` minus `BUNDLE_EXCLUDED_COLUMNS`
  against the mapper output keys per content type (also compile-verified: a
  temporary `products.sku` column produced TS2741 in bundle.ts); blurhash
  round-trip assertions and the missing-pillars refusal (nothing written,
  `--allow-untagged` path) in `content.spec.ts`. Note for that spec: test DBs
  reset every run but the `better-base-content-a/-b` MinIO buckets persist —
  a test asserting an object is ABSENT must delete it in its own `beforeAll`.
- No schema changes, no new env vars. CLI change: `pnpm content import` gained
  `--allow-untagged`. New exports from `$lib/modules/content`:
  `BUNDLE_EXCLUDED_COLUMNS`, the four row→bundle mappers, `ImportOptions`.

## Remediation FIX-3 (audit Theme C / resilience #2/#3/#4 — after FIX-2)

- **DB pool bounded** (`db/client.ts`): `createDb(url, config?)` now takes a
  `DbPoolConfig` defaulting to `poolConfigFromEnv(process.env)` (the app's
  `getDb()` passes `$env/dynamic/private` explicitly). Defaults: `max` 10,
  `connectionTimeoutMillis` 5s (a checkout that can't get a connection FAILS
  instead of queueing forever), `idleTimeoutMillis` 30s, and a server-side
  `statement_timeout` 30s sent in the startup packet — Postgres itself cancels
  runaway queries. Consequences: every consumer of `createDb` (scripts, e2e,
  specs) now has a 30s statement ceiling — a future long-running migration/
  backfill script must pass its own config or set `DB_STATEMENT_TIMEOUT_MS`.
  New shared helper `src/lib/server/env.ts` `positiveIntEnv(value, fallback)`
  (framework-free) parses all the env knobs below.
- **Every outbound call is time-bounded**; all factories keep a test seam for
  fetch injection, all knobs live in `.env.example` (commented defaults):
  - Resend (`email/resend.ts`): `AbortSignal.timeout` on the fetch,
    `RESEND_TIMEOUT_MS` default 10s. A hang now surfaces through the existing
    sender catch as a retryable `error` email_log row (webhook redelivery is
    the retry signal, per FIX-2).
  - Stripe (`shop/stripe-gateway.ts`): client constructed with `timeout`
    (`STRIPE_TIMEOUT_MS`, default 20s) + `maxNetworkRetries: 2` (stripe-node
    adds idempotency keys to retries). `createStripeGateway(key, options?)`.
  - Anthropic (`chat/anthropic-provider.ts`): `timeout`
    (`ANTHROPIC_TIMEOUT_MS`, default 60s) + `maxRetries: 2`. The SDK arms the
    timer around reaching the API (headers), NOT the stream body — healthy
    long replies are never cut off.
- **Chat SSE aborts upstream on client disconnect**: the route builds its
  response via `chatSseStream(chunks, abort)` (`chat/sse.ts`, exported from
  the server barrel) whose `cancel()` fires an `AbortController`; the signal
  travels `ChatInput.signal` → `ChatStreamOptions.signal` → the Anthropic
  request (mock provider honors it too). On abort: the provider stream stops
  (no tokens billed to a dead request), the assistant message is NOT
  persisted (user message stays — accurate record), and nothing touches the
  cancelled controller (`close()` on it would throw). Any NEW provider must
  respect `ChatStreamOptions.signal`.
- **Tests** (all demonstrably FAILED against the pre-fix code, verified by
  temporarily reverting the fixes): `db/pool.spec.ts` (env parsing; pool
  constructed with limits via `db.$client.options`; a silent TCP server that
  accepts but never handshakes fails within the connection timeout — hung
  before; `pg_sleep` cancelled by statement timeout — note drizzle wraps pg
  errors, assert on the `cause` chain); resend + sender timeout specs in
  `email.spec.ts`; `stripe-gateway.spec.ts` and Anthropic timeout/abort specs
  in `provider.spec.ts` (hanging fetch honoring its abort signal, injected
  via the factories' fetch seams); `sse.spec.ts` (framing, mid-stream error
  frame, cancel aborts + stops); `chat.spec.ts` (integration: cancel mid-
  stream → provider stops early, NO assistant row).
- No schema changes, no new scripts. New env vars (all optional, documented):
  `DB_POOL_MAX`, `DB_POOL_CONNECTION_TIMEOUT_MS`, `DB_POOL_IDLE_TIMEOUT_MS`,
  `DB_STATEMENT_TIMEOUT_MS`, `RESEND_TIMEOUT_MS`, `STRIPE_TIMEOUT_MS`,
  `ANTHROPIC_TIMEOUT_MS`.

## Remediation FIX-2 (audit Theme B / resilience #1 — after FIX-1)

- **Order creation is all-or-nothing** (`modules/shop/webhook.ts`): the order
  insert (the `stripeSessionId` idempotency claim), the order_items snapshot
  and the stock decrement now run in ONE `db.transaction()`. A mid-flight
  failure rolls back the claim too, so a Stripe redelivery retries the whole
  unit — the old "customer charged, order has zero items, unrecoverable"
  state can no longer exist.
- **Confirmation email is post-commit**: a mail failure can never roll back a
  paid order. The duplicate-delivery path now RE-ATTEMPTS the idempotent send
  (`order-confirmation:<orderId>`) — the email module skips it unless the
  previous attempt errored or never happened, so a redelivery is exactly the
  retry signal for a failed send. An email sender that throws makes the
  webhook 500 (order already committed) → Stripe redelivers → duplicate path
  retries the email; a transport-level error (sender returns status `error`)
  still yields 200 `order-created` and is retried only on a later redelivery.
- **Pillar retagging is atomic** (`blog/service.ts updateArticle`,
  `shop/service.ts updateProduct`): the join-table delete + re-insert + row
  update commit together — a failure can no longer strip an article/product
  of all tags (which silently hid it from every site).
- **GDPR erasure is all-or-nothing** (`gdpr/erase.ts`): quiz unlink +
  subscriber delete + order/email-log anonymization in one transaction; a
  mid-way failure leaves everything untouched and the CLI exits nonzero.
- **Deliberately NOT transactional** (audited, documented in code comments):
  - `quiz/funnel.ts claimQuizResult` — interleaves external email sends;
    every step is individually idempotent, a retry of the whole action heals.
  - `media/service.ts confirmUpload`/`deleteMedia` — storage is external and
    can't join a DB tx; failure modes are an orphan bucket object (harmless)
    or a 404-ing thumbnail healed by retrying the delete.
  - `chat/service.ts` — assistant reply persisted only after the external
    stream finishes; a mid-stream failure records a user message with no
    reply, which is accurate, not corrupt.
  - `crm/service.ts upsertSubscriber` consent merge is a read-modify-write
    (concurrent upserts with DIFFERENT grants could last-write-win); reviewed
    and left — the funnel/newsletter actions are single-user flows and a
    retry re-applies the grant. Revisit only if consents ever get bulk
    writers.
- **Tests**: `tests/helpers/db-fault.ts` — a Proxy wrapper around a Drizzle
  client that makes `insert`/`update`/`delete` on ONE chosen table throw
  while armed, transparently across `db.transaction()`. Used by 7 new
  regression tests (all FAILED pre-fix): webhook items-insert / stock-update
  faults commit NOTHING and the same event redelivers into exactly one
  complete order; concurrent duplicate deliveries; email transport error /
  throwing sender never roll back or duplicate an order and a redelivery
  retries the send (`shop.spec.ts`); article + product retag faults keep the
  old tags (`blog.spec.ts`, `shop.spec.ts`); erase fault leaves the
  subscriber untouched (`erase.spec.ts`).
- No schema changes, no new env vars, no new scripts.

## Remediation FIX-1 (audit Themes A & F — after Phase 7)

- **Shared rate-limit core** at `src/lib/server/rate-limit/` (framework-free;
  import the files relatively from modules/scripts like other shared code):
  `consumeRateLimit(db, table, key, { max, windowMs }, now?)` runs ONE atomic
  `INSERT … ON CONFLICT DO UPDATE … RETURNING` — window rollover is decided in
  SQL and the cap decision comes from the post-increment RETURNING values,
  never a separate read. Counters are **sliding-window** (aligned fixed
  windows; the previous window's count decays linearly across the next one),
  which closes the fixed-window boundary burst. Consequences to remember:
  refused requests still consume slots, and a maxed-out key regains full
  budget only after TWO aligned windows, not one. Works against any table
  with columns (key unique/PK, count, prev_count, window_started_at).
- **Migration 0010**: generic `rate_limits` table (for throttles without
  their own table) + `prev_count` column on `login_attempts` and
  `chat_rate_limits`. Applied to sleep/life/test dbs.
- **Login limiter** (`modules/auth/rate-limit.ts`): `registerLoginAttempt(db,
  key)` atomically counts the attempt BEFORE the password check; success
  still `clearAttempts`. 5 attempts per sliding 15 min per IP+email. The old
  pure helpers (getAttemptState/recordFailure/saveAttemptState/isRateLimited)
  are deleted.
- **Chat limiter**: `chat/rate-limit.ts` is now only `CHAT_RATE_LIMIT`
  (`{ max: 20, windowMs: 1h }` — shared `RateLimitConfig` shape, the old
  `maxMessages` field is gone) + key helpers; `service.ts` consumes the
  session and IP counters atomically via the core.
- **Public email throttling** (audit H2): the newsletter action and the quiz
  result `?/email` action call `consumePublicEmailBudget(db, scope, ip)`
  BEFORE any other work and fail 429 (form errors `rate_limited` /
  `rate-limited`, ro copy `newsletter_rate_limited` /
  `quiz_email_rate_limited`). Caps per scope (`newsletter`, `quiz-email`):
  **10/hour per IP, 200/hour global**, keys in `rate_limits`. A CAPTCHA/
  proof-of-work check would slot in right before that call — documented hook
  point in `public-email.ts`, deliberately not wired. Trade-off: a spent
  global budget refuses ALL signups for up to an hour (deliberate — worse is
  mailbombing victims and burning Resend reputation). Any NEW public endpoint
  that emails a visitor-supplied address must reuse this helper with a new
  scope.
- **Tests**: `server/rate-limit/core.spec.ts` (pure decision math) and
  `rate-limit.spec.ts` (integration: 30 parallel consumes return counts
  exactly 1..30); racing regressions in `auth.spec.ts` (20 parallel login
  attempts, exactly 5 admitted) and `chat.spec.ts` (25 parallel messages,
  exactly 20 streams) — both demonstrably FAILED against the pre-fix
  read-modify-write code; `routes/(public)/public-email-throttle.spec.ts`
  invokes the REAL route actions. **Vitest gotcha discovered there:** `$env`
  values are a build-time snapshot — overriding `process.env` in a spec does
  NOT redirect `getDb()`; mock `$lib/db` (vi.mock + vi.hoisted holder) to
  point route code at TEST_DATABASE_URL.
- e2e `global-setup.ts` now also clears `rate_limits` each run (counters
  outlive a run; the funnel/quiz specs send real signups).

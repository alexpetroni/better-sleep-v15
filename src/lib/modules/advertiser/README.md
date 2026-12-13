# modules/advertiser

The site's ad slots are filled by an **advertiser**: each article sends its
topic tags and gets back 1–2 matching products, each with a tracked link
to the advertiser's own product page. This module holds the wire protocol,
a simulated advertiser, and the client for a real one.

```
article page ──match({tags, exclude, limit: 2, placement, publisher})──▶ AdvertiserProvider
                                                                          ├─ mock  (in process, default)
                                                                          └─ http  → {ADVERTISER_API_URL}/v1/ads
/api/advertiser/v1/ads  ◀── the simulated advertiser, over HTTP (always the mock)
/admin/advertiser       ◀── the simulator page: every article, its tags and its offers
```

## Protocol v1 (`protocol.ts`)

```
GET {base}/v1/ads?tags=magneziu,stres&exclude=sarcina,copii&limit=2
                 &placement=blog/<slug>&publisher=somnulconteaza.ro
```

| param       | meaning                                                                                         |
| ----------- | ----------------------------------------------------------------------------------------------- |
| `tags`      | the page's topic tags, comma-separated (normalised like `util/tags`)                            |
| `exclude`   | brand-safety tags: a request carrying one gets nothing; a product carrying one is never offered |
| `limit`     | 1 or 2 (clamped; default 2)                                                                     |
| `placement` | where the ad shows (`blog/<slug>`), echoed as `utm_content`                                     |
| `publisher` | the site's domain, echoed as `utm_source` (`utm_medium=affiliate`)                              |

```json
{
	"version": "v1",
	"requestId": "mock-12",
	"advertiser": { "id": "zenyth", "name": "zenyth.ro" },
	"offers": [
		{
			"id": "melatonin-3-mg",
			"name": "Melatonină 3 mg, 30 capsule",
			"url": "https://zenyth.ro/produse/melatonin-3-mg/?utm_source=…&utm_medium=affiliate&utm_content=blog%2F…",
			"imageUrl": "https://zenyth.ro/wp-content/uploads/…webp",
			"blurb": "…",
			"matchedTags": ["melatonina", "adormire"],
			"score": 3.868
		}
	]
}
```

The client treats the body as untrusted (`parseAdResponse`): a wrong
version or envelope is rejected, offers without an http(s) link are
dropped, a non-http(s) `imageUrl` becomes `null`, and never more than
`limit` offers survive.

## Matching (`match.ts`)

Pure and deterministic:

1. **Brand safety.** An `exclude` tag in the request means no offers. A
   product carrying an excluded tag is never a candidate. Out-of-stock
   products are skipped.
2. **Relevance.** Sum the shared tags' inverse catalogue frequency,
   `ln(1 + N/df)`, then divide by the product's tag count to the power ¼.
   Specific tags (`melatonina`) outweigh broad ones (`energie`). A focused
   product beats a do-everything one listing the same problems among 20
   others.
3. **Ties.** Broken by the shop's own listing order, then id.
4. **Variety.** Never two products of one line (`family`). The second
   offer must score at least half the first, because a weak filler is worse
   than a single good ad.

## The catalogue (`mock-catalog.json`, generated)

`pnpm advertiser:catalog` builds it from two inputs:

- `.initialData/advertiser/<shop>-<date>.json`: the advertiser's shop
  listing, captured once. It holds name, link, promo blurb, packshot, and
  the shop's own taxonomy classes (health problems, categories,
  ingredients). Nothing at runtime ever contacts the live shop.
- `scripts/advertiser-tag-map.json`: the editorial mapping from the shop's
  taxonomy to the site's topic tags (the slugs articles carry in
  `scripts/article-meta.ro.json`). It also holds per-product overrides:
  `add`, `remove`, `family`, `exclude`.

Products whose classes map to no site tag are left out (e.g. liver or eye
products), because no article could ask for them. To refresh, drop a newer
snapshot next to the old one, rerun, and check `/admin/advertiser`.

## Providers and configuration

| variable                  | effect                                                                                                                                                                 |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ADVERTISER_PROVIDER`     | `mock` (default) or `http`; anything else is a boot error                                                                                                              |
| `ADVERTISER_API_URL`      | required for `http`; the client appends `/v1/ads`. `<site>/api/advertiser` points the HTTP client at the simulator                                                     |
| `ADVERTISER_API_KEY`      | optional bearer token (server-side only)                                                                                                                               |
| `ADVERTISER_TIMEOUT_MS`   | default 1500                                                                                                                                                           |
| `ADVERTISER_IMAGE_ORIGIN` | the one origin packshots load from (CSP `img-src`). Unset means the mock catalogue's origin while the mock is live, otherwise none. `none` switches pictures off (e2e) |

`match` never throws. A timeout, HTTP error or malformed body is logged
once and yields no offers: the article renders without ads.

The site's brand-safety list is `adBlockedTags` in the site config
(`sarcina`, `copii`, `adhd`, `canabis`).

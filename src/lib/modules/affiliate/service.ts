import {
	and,
	arrayContains,
	arrayOverlaps,
	desc,
	eq,
	exists,
	ilike,
	inArray,
	isNotNull,
	or,
	sql
} from 'drizzle-orm';
import type { PgUpdateSetSource } from 'drizzle-orm/pg-core';
import type { Db } from '../../db/client.ts';
import {
	pillarSlugsFor,
	resolvePillarRows,
	setPillars,
	type PillarJoin
} from '../../db/pillar-tags.ts';
import { pillars, type Pillar } from '../../db/schema/core.ts';
import { ensureUniqueSlug, slugTaken } from '../../db/unique-slug.ts';
import type { Result } from '../../util/result.ts';
import { slugify } from '../../util/slug.ts';
import { normalizeTags } from '../../util/tags.ts';
import { media, type MediaRow } from '../media/schema.ts';
import { isAffiliateUrl, rankAds } from './ads.ts';
import {
	filterNightMapSkus,
	NIGHT_MAP_SKUS,
	type NightMapLink,
	type NightSegmentKey
} from './night-map.ts';
import { productPillars, products, type ProductRow, type ProductStatus } from './schema.ts';

/**
 * Affiliate product service. Framework-free ({ db } passed in) like blog/quiz.
 * A product is PLACEABLE — shown as an ad or a night-map chip — when it is
 * `active`, tagged to at least one pillar of the active site, and has an
 * absolute http(s) affiliate URL. Everything public goes through that rule.
 */

export interface AffiliateDeps {
	db: Db;
}

export type AffiliateError =
	| 'not-found'
	| 'invalid-name'
	| 'invalid-slug'
	| 'invalid-price'
	| 'invalid-url'
	| 'unknown-pillar';

export type AffiliateResult<T> = Result<T, AffiliateError>;

export interface ProductWithPillars {
	product: ProductRow;
	pillarSlugs: string[];
	cover: MediaRow | null;
	galleryMedia: MediaRow[];
}

const PRODUCT_SLUGS = { table: products, id: products.id, slug: products.slug };

const PRODUCT_PILLARS: PillarJoin<typeof productPillars> = {
	table: productPillars,
	parentId: productPillars.productId,
	pillarId: productPillars.pillarId,
	link: (productId, pillarId) => ({ productId, pillarId })
};

function uniqueProductSlug(db: Db, base: string, excludeId?: string): Promise<string> {
	return ensureUniqueSlug(db, PRODUCT_SLUGS, base, 'produs', excludeId);
}

export async function createProduct(
	deps: AffiliateDeps,
	input: { name: string }
): Promise<AffiliateResult<ProductRow>> {
	const name = input.name.trim();
	if (!name) return { ok: false, error: 'invalid-name' };
	const slug = await uniqueProductSlug(deps.db, name);
	const [row] = await deps.db
		.insert(products)
		.values({ id: crypto.randomUUID(), slug, name })
		.returning();
	return { ok: true, value: row };
}

export interface ProductPatch {
	name?: string;
	slug?: string;
	descriptionMd?: string;
	/** Reference price in integer bani (display only); 0 = not shown. */
	priceCents?: number;
	/** Absolute http(s) URL; null or '' = no link (the product is not placeable). */
	affiliateUrl?: string | null;
	merchant?: string;
	/** Normalized on write (`normalizeTags`). */
	tags?: string[];
	status?: ProductStatus;
	coverMediaId?: string | null;
	gallery?: string[];
	pillarSlugs?: string[];
}

export async function updateProduct(
	deps: AffiliateDeps,
	id: string,
	patch: ProductPatch
): Promise<AffiliateResult<ProductRow>> {
	const existing = await deps.db.select().from(products).where(eq(products.id, id));
	if (existing.length === 0) return { ok: false, error: 'not-found' };

	const set: PgUpdateSetSource<typeof products> = { updatedAt: new Date() };
	if (patch.name !== undefined) {
		const name = patch.name.trim();
		if (!name) return { ok: false, error: 'invalid-name' };
		set.name = name;
	}
	if (patch.slug !== undefined) {
		const normalized = slugify(patch.slug);
		if (!normalized) return { ok: false, error: 'invalid-slug' };
		set.slug = (await slugTaken(deps.db, PRODUCT_SLUGS, normalized, id))
			? await uniqueProductSlug(deps.db, normalized, id)
			: normalized;
	}
	if (patch.priceCents !== undefined) {
		if (!Number.isInteger(patch.priceCents) || patch.priceCents < 0) {
			return { ok: false, error: 'invalid-price' };
		}
		set.priceCents = patch.priceCents;
	}
	if (patch.affiliateUrl !== undefined) {
		const url = patch.affiliateUrl?.trim() ?? '';
		if (url && !isAffiliateUrl(url)) return { ok: false, error: 'invalid-url', detail: url };
		set.affiliateUrl = url || null;
	}
	if (patch.merchant !== undefined) set.merchant = patch.merchant.trim();
	if (patch.tags !== undefined) set.tags = normalizeTags(patch.tags);
	if (patch.descriptionMd !== undefined) set.descriptionMd = patch.descriptionMd;
	if (patch.status !== undefined) set.status = patch.status;
	if (patch.coverMediaId !== undefined) set.coverMediaId = patch.coverMediaId;
	if (patch.gallery !== undefined) set.gallery = patch.gallery;

	let pillarRows: Pillar[] | null = null;
	if (patch.pillarSlugs !== undefined) {
		const resolved = await resolvePillarRows(deps.db, patch.pillarSlugs);
		if (!resolved.ok) {
			return { ok: false, error: 'unknown-pillar', detail: resolved.missing.join(', ') };
		}
		pillarRows = resolved.rows;
	}

	// Retag + row update commit together: a failure between the join-table
	// delete and re-insert must not strip the product's pillars — that would
	// silently hide it from every site.
	const row = await deps.db.transaction(async (tx) => {
		if (pillarRows !== null) await setPillars(tx, PRODUCT_PILLARS, id, pillarRows);
		const [updated] = await tx.update(products).set(set).where(eq(products.id, id)).returning();
		return updated;
	});
	return { ok: true, value: row };
}

async function mediaFor(
	db: Db,
	product: ProductRow
): Promise<Pick<ProductWithPillars, 'cover' | 'galleryMedia'>> {
	const ids = [
		...new Set([product.coverMediaId, ...product.gallery].filter((v): v is string => !!v))
	];
	const rows = ids.length ? await db.select().from(media).where(inArray(media.id, ids)) : [];
	const byId = new Map(rows.map((r) => [r.id, r]));
	return {
		cover: product.coverMediaId ? (byId.get(product.coverMediaId) ?? null) : null,
		galleryMedia: product.gallery.flatMap((id) => byId.get(id) ?? [])
	};
}

export async function getProduct(
	deps: AffiliateDeps,
	id: string
): Promise<ProductWithPillars | null> {
	const [product] = await deps.db.select().from(products).where(eq(products.id, id));
	if (!product) return null;
	return {
		product,
		pillarSlugs: await pillarSlugsFor(deps.db, PRODUCT_PILLARS, id),
		...(await mediaFor(deps.db, product))
	};
}

/** Admin listing: optional status filter and case-insensitive name/slug/tag search. */
export async function listProducts(
	deps: AffiliateDeps,
	opts: { status?: ProductStatus; search?: string } = {}
): Promise<ProductRow[]> {
	const conditions = [];
	if (opts.status) conditions.push(eq(products.status, opts.status));
	if (opts.search?.trim()) {
		const term = `%${opts.search.trim()}%`;
		const tag = normalizeTags([opts.search])[0];
		conditions.push(
			or(
				ilike(products.name, term),
				ilike(products.slug, term),
				...(tag ? [arrayContains(products.tags, [tag])] : [])
			)
		);
	}
	return deps.db
		.select()
		.from(products)
		.where(conditions.length ? and(...conditions) : undefined)
		.orderBy(desc(products.updatedAt), desc(products.id));
}

/** active + site pillar + an affiliate URL — the one public visibility rule. */
function placeable(db: Db, sitePillarSlugs: string[]) {
	return and(
		eq(products.status, 'active'),
		isNotNull(products.affiliateUrl),
		exists(
			db
				.select({ one: sql`1` })
				.from(productPillars)
				.innerJoin(pillars, eq(productPillars.pillarId, pillars.id))
				.where(
					and(eq(productPillars.productId, products.id), inArray(pillars.slug, sitePillarSlugs))
				)
		)
	);
}

/** What an ad card renders — never the whole row (no legacy columns leak out). */
export interface AdProduct {
	slug: string;
	name: string;
	descriptionMd: string;
	merchant: string;
	url: string;
	tags: string[];
	cover: MediaRow | null;
}

/**
 * The ads for an article: placeable products whose tags overlap `tags`
 * (Postgres `&&`, GIN-indexed), ranked by overlap (`rankAds`). An untagged
 * article gets none — placement is by topic, never a random fill.
 */
export async function listAdsForTags(
	deps: AffiliateDeps,
	opts: { tags: string[]; sitePillarSlugs: string[]; limit: number }
): Promise<AdProduct[]> {
	const tags = normalizeTags(opts.tags);
	if (tags.length === 0 || opts.sitePillarSlugs.length === 0 || opts.limit <= 0) return [];
	const rows = await deps.db
		.select({ product: products, cover: media })
		.from(products)
		.leftJoin(media, eq(products.coverMediaId, media.id))
		.where(and(placeable(deps.db, opts.sitePillarSlugs), arrayOverlaps(products.tags, tags)));
	const candidates = rows.flatMap(({ product, cover }) =>
		product.affiliateUrl && isAffiliateUrl(product.affiliateUrl)
			? [
					{
						slug: product.slug,
						name: product.name,
						descriptionMd: product.descriptionMd,
						merchant: product.merchant,
						url: product.affiliateUrl,
						tags: product.tags,
						cover
					}
				]
			: []
	);
	return rankAds(candidates, tags, opts.limit);
}

/**
 * The night-map chips checked against the live catalogue (review M-5): one
 * query keeps `NIGHT_MAP_SKUS` entries that are currently placeable and
 * attaches their affiliate URL, so an admin rename, archive or removed link
 * degrades the landing to fewer chips instead of a dead link.
 */
export async function activeNightMapLinks(
	deps: AffiliateDeps,
	sitePillarSlugs: string[]
): Promise<Record<NightSegmentKey, NightMapLink[]>> {
	const slugs = Object.values(NIGHT_MAP_SKUS)
		.flat()
		.map((sku) => sku.slug);
	if (sitePillarSlugs.length === 0) return filterNightMapSkus(new Map());
	const rows = await deps.db
		.select({ slug: products.slug, url: products.affiliateUrl })
		.from(products)
		.where(and(inArray(products.slug, slugs), placeable(deps.db, sitePillarSlugs)));
	return filterNightMapSkus(
		new Map(rows.flatMap((r) => (r.url && isAffiliateUrl(r.url) ? [[r.slug, r.url]] : [])))
	);
}

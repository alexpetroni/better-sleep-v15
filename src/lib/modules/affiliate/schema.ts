import { sql } from 'drizzle-orm';
import {
	index,
	integer,
	jsonb,
	pgTable,
	primaryKey,
	text,
	timestamp,
	uniqueIndex
} from 'drizzle-orm/pg-core';
import { pillars } from '../../db/schema/core.ts';
import { media } from '../media/schema.ts';

/**
 * Affiliate products: betterSleep sells nothing itself — a product is a card
 * that links OUT to a merchant (`affiliate_url`) and is placed into article
 * pages as an ad when its `tags` overlap the article's `tags`
 * (`ads.ts` ranks, `service.ts` queries). Visibility follows the platform's
 * pillar rule like articles and quizzes: only `active` products tagged to a
 * pillar in the site config, and only with an affiliate URL, are ever shown.
 *
 * The table is the former shop's `products` table (same name, same rows —
 * migrations are additive). `price_cents`/`currency` survive as an optional
 * REFERENCE price shown on the card ("de la …"); 0 = not shown. The
 * shop-only columns (`vat_rate_bp`, `stripe_*`, `stock`) are kept in the
 * database but no code reads them; they are excluded from content bundles.
 */
export const products = pgTable(
	'products',
	{
		id: text('id').primaryKey(),
		slug: text('slug').notNull().unique(),
		name: text('name').notNull(),
		descriptionMd: text('description_md').notNull().default(''),
		/** Reference price in bani (RON cents) for display only; 0 = not shown. */
		priceCents: integer('price_cents').notNull().default(0),
		currency: text('currency').notNull().default('ron'),
		/** LEGACY (shop): VAT rate in basis points. Unused. */
		vatRateBp: integer('vat_rate_bp'),
		/** LEGACY (shop): mirrored Stripe catalog ids. Unused. */
		stripeProductId: text('stripe_product_id'),
		stripePriceId: text('stripe_price_id'),
		status: text('status', { enum: ['draft', 'active', 'archived'] })
			.notNull()
			.default('draft'),
		coverMediaId: text('cover_media_id').references(() => media.id, { onDelete: 'set null' }),
		/** Ordered media ids (kept for the admin editor; ads show the cover only). */
		gallery: jsonb('gallery').$type<string[]>().notNull().default([]),
		/** LEGACY (shop): units in stock. Unused. */
		stock: integer('stock'),
		/**
		 * Stable external identity for the content-import upsert (review M-7):
		 * generated bundles carry `zenyth-<url-segment>` from the captured
		 * product URL, so a slug rename updates the SAME row instead of
		 * orphaning the old one. Null for admin-authored rows.
		 */
		importKey: text('import_key'),
		/**
		 * The outbound merchant link (with the affiliate tracking parameters).
		 * Absolute http(s) URL; null = not placeable — a product without a link
		 * is never shown as an ad, whatever its status.
		 */
		affiliateUrl: text('affiliate_url'),
		/** Merchant display name on the ad card ("la zenyth.ro"); '' = hidden. */
		merchant: text('merchant').notNull().default(''),
		/**
		 * Normalized topic tags (`tags.ts`: lowercase, hyphenated, deduped)
		 * matched against `articles.tags` — the overlap decides placement.
		 */
		tags: text('tags')
			.array()
			.notNull()
			.default(sql`'{}'::text[]`),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		uniqueIndex('products_import_key_uq').on(table.importKey),
		index('products_status_idx').on(table.status),
		index('products_cover_media_id_idx').on(table.coverMediaId),
		index('products_tags_gin_idx').using('gin', table.tags)
	]
);

export const productPillars = pgTable(
	'product_pillars',
	{
		productId: text('product_id')
			.notNull()
			.references(() => products.id, { onDelete: 'cascade' }),
		pillarId: integer('pillar_id')
			.notNull()
			.references(() => pillars.id, { onDelete: 'cascade' })
	},
	(table) => [
		primaryKey({ columns: [table.productId, table.pillarId] }),
		index('product_pillars_pillar_id_idx').on(table.pillarId)
	]
);

export type ProductRow = typeof products.$inferSelect;
export type ProductStatus = ProductRow['status'];

import type { NurtureSequenceDefinition } from '$lib/modules/nurture';

export interface NavItem {
	label: string;
	href: string;
}

export interface SiteConfig {
	id: string;
	name: string;
	domain: string;
	/**
	 * Locales the site really serves (data, not paraglide's compiled list).
	 * Single source for the subscriber locale and for hreflang alternates —
	 * which are emitted only for more than one locale AND a URL-based
	 * paraglide strategy (FIX-15, `hreflangAlternates`).
	 */
	locales: string[];
	/** Slugs of the active pillars; must exist in `CANONICAL_PILLARS`. */
	pillars: string[];
	/** CSS custom property name (without `--`) -> value. Applied on <html> by the root layout. */
	theme: Record<string, string>;
	nav: NavItem[];
	/** Footer links (legal pages etc.) — rendered on every public page. */
	footerLinks: NavItem[];
	chatPersonaKey: string;
	/** Whether the floating chat widget is rendered on public pages. */
	chatWidget: boolean;
	/**
	 * Brand-safety tags sent to the advertiser as `exclude`: an article
	 * carrying one shows no ad, and no product carrying one is offered
	 * (pregnancy, children, ADHD, cannabis — topics where a supplement ad
	 * next to the text would read as medical advice).
	 */
	adBlockedTags: string[];
	/**
	 * Root-relative path (or absolute URL) of the branded fallback social
	 * card (M-6): pages that supply no og:image of their own emit this one
	 * via Seo.svelte.
	 */
	ogImage: string;
	email: {
		from: string;
		replyTo: string;
	};
	/**
	 * Nurture sequence definitions seeded into `nurture_sequences` rows by
	 * `pnpm db:seed` (upsert by key; the operator's active flag survives).
	 * Sequences are DATA — the two sites differ here, not in code.
	 */
	nurture: NurtureSequenceDefinition[];
}

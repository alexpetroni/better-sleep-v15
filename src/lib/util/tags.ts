import { slugify } from './slug.ts';

/**
 * Topic tags shared by articles and affiliate products: the overlap between
 * the two lists decides which products are placed into an article page as
 * ads. Both sides go through `normalizeTags` before they are stored, so the
 * match is a plain string comparison — `Melatonină`, `melatonina` and
 * `MELATONINĂ` are one tag.
 */

export const MAX_TAGS = 20;
export const MAX_TAG_LENGTH = 40;

/** Slug-shaped (lowercase ASCII, hyphenated), deduped, first-seen order, capped. */
export function normalizeTags(input: readonly string[]): string[] {
	const out: string[] = [];
	for (const raw of input) {
		const tag = slugify(raw).slice(0, MAX_TAG_LENGTH).replace(/-+$/, '');
		if (tag && !out.includes(tag)) out.push(tag);
		if (out.length === MAX_TAGS) break;
	}
	return out;
}

/** The admin editors' free-text field: comma- or newline-separated. */
export function parseTagList(text: string): string[] {
	return normalizeTags(text.split(/[,\n]/));
}

/**
 * Ad-card copy derived from a product's `descriptionMd` (formerly the shop's
 * product-page meta description, review M-6). Pure and universal.
 */

/**
 * The price-source citation appended by `products-from-initialdata.ts`
 * ("Sursă preț: [zenyth.ro](…), date") — supplier bookkeeping, never search
 * copy.
 */
const PRICE_SOURCE_PREFIX = 'Sursă preț:';

export const AD_BLURB_MAX = 160;

/**
 * First sentences of the product description as the ad card's plain-text
 * blurb: the Sursă-preț line is dropped, markdown syntax stripped, and the
 * text cut at a sentence boundary under the limit (word boundary + '…' when
 * the first sentence alone is too long). Empty description → '' (no blurb).
 */
export function adBlurb(descriptionMd: string): string {
	const text = descriptionMd
		.split('\n')
		.filter((line) => !line.trimStart().startsWith(PRICE_SOURCE_PREFIX))
		.join(' ')
		// Images before links, so the link rule cannot half-match `![…](…)`.
		.replace(/!\[[^\]]*\]\([^)]*\)/g, '')
		.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/[*_`#>]/g, '')
		.replace(/\s+/g, ' ')
		.trim();
	// Code points, not UTF-16 units — diacritics count as one character.
	const chars = [...text];
	if (chars.length <= AD_BLURB_MAX) return text;
	const head = chars.slice(0, AD_BLURB_MAX).join('');
	const sentenceEnd = Math.max(
		head.lastIndexOf('. '),
		head.lastIndexOf('! '),
		head.lastIndexOf('? ')
	);
	// A boundary unreasonably early would gut the description — prefer a clean
	// word cut then.
	if (sentenceEnd >= 60) return head.slice(0, sentenceEnd + 1);
	const wordEnd = head.lastIndexOf(' ');
	return (wordEnd > 0 ? head.slice(0, wordEnd) : head).trimEnd() + '…';
}

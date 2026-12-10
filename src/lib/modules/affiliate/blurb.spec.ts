import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { AD_BLURB_MAX, adBlurb } from './blurb.ts';

// Ad cards derive their blurb from `descriptionMd` (Sursă-preț line excluded).

describe('adBlurb', () => {
	it('drops the Sursă-preț line and markdown syntax', () => {
		const md =
			'**Magneziu** cu absorbție bună, [studiat](https://example.org) pentru somn.\n\n' +
			'Sursă preț: [zenyth.ro](https://zenyth.ro/produse/x/), 2026-08-20\n';
		const out = adBlurb(md);
		expect(out).toBe('Magneziu cu absorbție bună, studiat pentru somn.');
		expect(out).not.toContain('Sursă');
		expect(out).not.toContain('zenyth');
		expect(out).not.toContain('[');
	});

	it('cuts long descriptions at a sentence boundary under the limit', () => {
		const first = 'Prima propoziție are exact conținutul care contează pentru căutare.';
		const md = `${first} ${'A doua propoziție continuă mult prea departe ca să încapă în snippetul de căutare afișat de Google.'}`;
		const out = adBlurb(md);
		expect(out).toBe(first);
		expect([...out].length).toBeLessThanOrEqual(AD_BLURB_MAX);
	});

	it('falls back to a word cut with ellipsis when the first sentence is too long', () => {
		const md = 'cuvânt '.repeat(60).trim() + '.';
		const out = adBlurb(md);
		expect(out.endsWith('…')).toBe(true);
		expect([...out].length).toBeLessThanOrEqual(AD_BLURB_MAX);
		expect(out).not.toContain('  ');
	});

	it('empty description → empty string (no blurb)', () => {
		expect(adBlurb('')).toBe('');
		expect(adBlurb('Sursă preț: [zenyth.ro](https://x/), 2026-08-20\n')).toBe('');
	});

	it('a real committed bundle yields Romanian text without the price-source line', async () => {
		const file = path.resolve(
			import.meta.dirname,
			'../../../../content/sleep/1030-magtein-magneziu-treonat-90-capsule.json'
		);
		const bundle = JSON.parse(await readFile(file, 'utf8')) as {
			product: { descriptionMd: string };
		};
		const out = adBlurb(bundle.product.descriptionMd);
		expect(out.length).toBeGreaterThan(40);
		expect([...out].length).toBeLessThanOrEqual(AD_BLURB_MAX);
		expect(out).toMatch(/[ăâîșț]/);
		expect(out).not.toContain('Sursă preț');
		expect(out).not.toContain('zenyth');
	});
});

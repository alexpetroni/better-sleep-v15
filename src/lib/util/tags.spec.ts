import { describe, expect, it } from 'vitest';
import { MAX_TAG_LENGTH, MAX_TAGS, normalizeTags, parseTagList } from './tags.ts';

describe('normalizeTags', () => {
	it('lowercases, strips Romanian diacritics and hyphenates', () => {
		expect(normalizeTags(['Melatonină', 'Somn Profund', 'ȘTRES'])).toEqual([
			'melatonina',
			'somn-profund',
			'stres'
		]);
	});

	it('drops empties and duplicates, keeping first-seen order', () => {
		expect(normalizeTags(['magneziu', '', '  ', 'Magneziu', 'glicina', 'magneziu'])).toEqual([
			'magneziu',
			'glicina'
		]);
	});

	it('caps the tag length and the tag count', () => {
		const long = 'a'.repeat(MAX_TAG_LENGTH + 10);
		expect(normalizeTags([long])[0]).toHaveLength(MAX_TAG_LENGTH);
		const many = Array.from({ length: MAX_TAGS + 5 }, (_, i) => `t${i}`);
		expect(normalizeTags(many)).toHaveLength(MAX_TAGS);
	});
});

describe('parseTagList', () => {
	it('splits the admin text field on commas and newlines', () => {
		expect(parseTagList('magneziu, glicină\nstres ,, ')).toEqual(['magneziu', 'glicina', 'stres']);
	});

	it('is empty for a blank field', () => {
		expect(parseTagList('   ')).toEqual([]);
	});
});

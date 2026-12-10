import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import path from 'node:path';
import { sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { createDb, type Db } from '../../db/client.ts';
import { seedPlaceholderSettings } from '../../db/seed.ts';
import { users } from '../auth/schema.ts';
import {
	clientSafeSettings,
	isSettingKey,
	LAUNCH_REQUIRED_SETTING_KEYS,
	mergeSettings,
	parseSettingInput,
	settingsDefaults,
	validateSettingValue,
	type SettingKey,
	type SiteSettings
} from './registry.ts';
import { siteSettings } from './schema.ts';
import {
	createSettingsLoader,
	loadSettings,
	loadSettingsForAdmin,
	saveSettings,
	settingsLaunchProblems
} from './service.ts';

// ---------------------------------------------------------------------------
// Registry (pure, offline)
// ---------------------------------------------------------------------------

describe('settings registry validation', () => {
	it('accepts the valid shape of each kind', () => {
		expect(validateSettingValue('company.legalName', 'Exemplu SRL')).toBeNull();
		expect(validateSettingValue('company.cui', 'RO12345676')).toBeNull();
		expect(validateSettingValue('company.cui', '12345676')).toBeNull();
		expect(validateSettingValue('company.vatRegistered', true)).toBeNull();
		expect(validateSettingValue('company.contactEmail', 'contact@exemplu.ro')).toBeNull();
		expect(validateSettingValue('legal.anpcSalUrl', 'https://anpc.ro/ce-este-sal/')).toBeNull();
		expect(validateSettingValue('company.county', 'RO-CJ')).toBeNull();
		expect(validateSettingValue('company.postalCode', '400001')).toBeNull();
		expect(validateSettingValue('company.shareCapital', '200 lei')).toBeNull();
		// Optional text may stay empty.
		expect(validateSettingValue('company.iban', '')).toBeNull();
	});

	it('rejects the obvious wrong ones', () => {
		// Empty CUI (launch-required text must be non-empty on save).
		expect(validateSettingValue('company.cui', '')).toBe('required');
		expect(validateSettingValue('company.cui', 'not-a-cui')).toBe('invalid-cui');
		// Shape alone is not enough: the mod-11 control digit must check out
		// (audit 2026-09-03 P1 "CUI is shape-only").
		expect(validateSettingValue('company.cui', 'RO12345678')).toBe('invalid-cui');
		expect(validateSettingValue('company.cui', '12345678')).toBe('invalid-cui');
		// Non-URL ANPC link.
		expect(validateSettingValue('legal.anpcSalUrl', 'anpc punct ro')).toBe('invalid-url');
		expect(validateSettingValue('legal.anpcSolUrl', 'ftp://example.com')).toBe('invalid-url');
		// The county is an ISO 3166-2:RO code — CIUS-RO wants exactly that.
		expect(validateSettingValue('company.county', 'Cluj')).toBe('invalid-county');
		expect(validateSettingValue('company.county', 'CJ')).toBe('invalid-county');
		expect(validateSettingValue('company.postalCode', 'a')).toBe('invalid-value');
		// Wrong primitive types never validate.
		expect(validateSettingValue('company.contactEmail', 'not-an-email')).toBe('invalid-email');
		expect(validateSettingValue('company.vatRegistered', 'da')).toBe('invalid-value');
		expect(validateSettingValue('company.legalName', 42)).toBe('invalid-value');
	});

	it('parses admin input: trimmed text, checkbox booleans', () => {
		expect(parseSettingInput('company.legalName', ' Exemplu SRL ')).toEqual({
			ok: true,
			value: 'Exemplu SRL'
		});
	});

	it('rejects unknown keys at runtime (and by type at compile time)', async () => {
		expect(isSettingKey('company.unknown')).toBe(false);
		expect(isSettingKey('company.legalName')).toBe(true);
		// An unregistered key is a type error at compile time; the runtime guard
		// in saveSettings is what protects against forged input.
		const result = await saveSettings(
			{ db: undefined as unknown as Db },
			{ 'company.unknown': 'x' } as unknown as Record<SettingKey, string>,
			'staff-1'
		);
		expect(result).toEqual({ ok: false, error: 'unknown-key', detail: 'company.unknown' });
	});

	it('returns the declared default for a never-set key', () => {
		const settings = mergeSettings([]);
		expect(settings['company.vatRegistered']).toBe(false);
		expect(settings['company.legalName']).toBe('');
		expect(settings).toEqual(settingsDefaults());
	});

	it('merges stored rows over defaults, ignoring unknown keys and wrong types', () => {
		const settings = mergeSettings([
			{ key: 'company.legalName', value: 'Exemplu SRL' },
			{ key: 'future.notYetKnown', value: 'from a newer deploy' },
			{ key: 'company.vatRegistered', value: 'not-a-boolean' },
			// A legacy shop/invoice row left in the table is ignored, not an error.
			{ key: 'invoice.nextNumber', value: 42 }
		]);
		expect(settings['company.legalName']).toBe('Exemplu SRL');
		expect(settings['company.vatRegistered']).toBe(false);
		expect('invoice.nextNumber' in settings).toBe(false);
		expect('future.notYetKnown' in settings).toBe(false);
	});

	it('exposes exactly the client-safe keys, nothing more', () => {
		const settings = settingsDefaults();
		const exposed = clientSafeSettings(settings);
		expect(Object.keys(exposed)).toContain('company.legalName');
		expect(Object.keys(exposed)).toContain('legal.anpcSalUrl');
		// Bank details must never reach the client.
		expect(Object.keys(exposed)).not.toContain('company.iban');
		expect(Object.keys(exposed)).not.toContain('company.bank');
	});
});

describe('request-scoped settings loader', () => {
	function countingDb(rows: Array<{ key: string; value: unknown }>) {
		let queries = 0;
		const db = {
			select: () => {
				queries += 1;
				return { from: () => Promise.resolve(rows) };
			}
		} as unknown as Db;
		return { db, queries: () => queries };
	}

	it('costs at most ONE query per request, however many loads ask', async () => {
		const { db, queries } = countingDb([{ key: 'company.legalName', value: 'Exemplu SRL' }]);
		const settings = createSettingsLoader(() => db);
		// Concurrent loads (layout + page) share the in-flight promise…
		const [a, b] = await Promise.all([settings(), settings()]);
		// …and later sequential reads reuse the resolved one.
		const c = await settings();
		expect(a['company.legalName']).toBe('Exemplu SRL');
		expect(b).toBe(a);
		expect(c).toBe(a);
		expect(queries()).toBe(1);
	});

	it('does not leak across requests: a new loader queries again', async () => {
		const { db, queries } = countingDb([]);
		await createSettingsLoader(() => db)();
		await createSettingsLoader(() => db)();
		expect(queries()).toBe(2);
	});
});

describe('company.iban validation (FIX-18)', () => {
	it('refuses an IBAN that fails the mod-97 checksum with its own error code', () => {
		expect(validateSettingValue('company.iban', 'RO49AAAA1B31007593480000')).toBe('invalid-iban');
		expect(validateSettingValue('company.iban', 'not an iban')).toBe('invalid-iban');
	});

	it('accepts a valid IBAN in any casing/spacing, and the empty value (not launch-required)', () => {
		expect(validateSettingValue('company.iban', 'RO49AAAA1B31007593840000')).toBeNull();
		expect(validateSettingValue('company.iban', 'ro49 aaaa 1b31 0075 9384 0000')).toBeNull();
		expect(validateSettingValue('company.iban', '')).toBeNull();
	});
});

// ---------------------------------------------------------------------------
// Service + launch rule (integration, TEST_DATABASE_URL)
// ---------------------------------------------------------------------------

let db: Db;

const STAFF = { id: 'settings-staff-1', email: 'settings-admin@example.com' };

/** Valid values for every launch-required key (used to green launch:check). */
const VALID_LAUNCH_VALUES: Partial<SiteSettings> = {
	'company.legalName': 'Exemplu SRL',
	'company.cui': 'RO12345676',
	// The RO prefix must agree with the registration flag (FIX-12).
	'company.vatRegistered': true,
	'company.regCom': 'J40/1234/2024',
	'company.address': 'Str. Exemplu 1, București',
	// A București seat, so the SECTORn city rule is exercised. Test data.
	'company.street': 'Str. Somnului 10',
	'company.city': 'Sector 3',
	'company.county': 'RO-B',
	'company.postalCode': '030167',
	'company.shareCapital': '200 lei',
	'company.contactEmail': 'contact@exemplu.ro',
	'company.contactPhone': '+40 700 000 000',
	'legal.anpcSalUrl': 'https://anpc.ro/ce-este-sal/',
	'legal.anpcSolUrl': 'https://ec.europa.eu/consumers/odr'
};

beforeAll(async () => {
	const url = process.env.TEST_DATABASE_URL;
	if (!url) {
		throw new Error(
			'TEST_DATABASE_URL is not set — start the database with `docker compose up -d db` and configure .env'
		);
	}
	db = createDb(url);
	await db.execute(sql`drop schema if exists public cascade`);
	await db.execute(sql`drop schema if exists drizzle cascade`);
	await db.execute(sql`create schema public`);
	await migrate(db, { migrationsFolder: path.resolve(import.meta.dirname, '../../../../drizzle') });
	await db.insert(users).values({ id: STAFF.id, name: 'Settings Admin', email: STAFF.email });
});

afterAll(async () => {
	await db?.$client.end();
});

describe('settings service (integration)', () => {
	beforeEach(async () => {
		await db.delete(siteSettings);
	});

	it('reads defaults from an empty table, then what was saved', async () => {
		expect(await loadSettings({ db })).toEqual(settingsDefaults());

		const saved = await saveSettings({ db }, { 'company.legalName': 'Exemplu SRL' }, STAFF.id);
		expect(saved.ok).toBe(true);
		const settings = await loadSettings({ db });
		expect(settings['company.legalName']).toBe('Exemplu SRL');
	});

	it('a numeric-looking text value (a bare CUI) round-trips through jsonb as TEXT', async () => {
		// node-postgres hands drizzle the jsonb string already parsed and the
		// jsonb column re-parses it, so "12345676" would come back as the
		// number 12345676 and a text key would silently fall back to its
		// default (an unregistered issuer's bare CUI vanished). The read path
		// coerces by the registry kind.
		await saveSettings({ db }, { 'company.cui': '12345676' }, STAFF.id);
		expect((await loadSettings({ db }))['company.cui']).toBe('12345676');
		expect((await loadSettingsForAdmin({ db })).settings['company.cui']).toBe('12345676');
	});

	it('upserts with audit fields and reports who saved last', async () => {
		await saveSettings({ db }, { 'company.legalName': 'Prima SRL' }, STAFF.id);
		await saveSettings({ db }, { 'company.legalName': 'A Doua SRL' }, STAFF.id);

		const rows = await db.select().from(siteSettings);
		expect(rows).toHaveLength(1);
		expect(rows[0].value).toBe('A Doua SRL');
		expect(rows[0].updatedBy).toBe(STAFF.id);
		expect(rows[0].updatedAt).toBeInstanceOf(Date);

		const { settings, audit } = await loadSettingsForAdmin({ db });
		expect(settings['company.legalName']).toBe('A Doua SRL');
		expect(audit?.byEmail).toBe(STAFF.email);
	});

	it('writes nothing when any entry is invalid', async () => {
		const result = await saveSettings(
			{ db },
			{ 'company.legalName': 'Exemplu SRL', 'company.contactEmail': 'not-an-email' },
			STAFF.id
		);
		expect(result).toEqual({
			ok: false,
			error: 'invalid-value',
			detail: 'company.contactEmail: invalid-email'
		});
		expect(await db.select().from(siteSettings)).toHaveLength(0);
	});

	it('seeds placeholders only where missing — never over operator edits', async () => {
		const first = await seedPlaceholderSettings(db);
		expect(first).toBeGreaterThan(0);

		await saveSettings({ db }, { 'company.legalName': 'Exemplu SRL' }, STAFF.id);
		const again = await seedPlaceholderSettings(db);
		expect(again).toBe(0);
		expect((await loadSettings({ db }))['company.legalName']).toBe('Exemplu SRL');
	});
});

describe('settings launch rule (integration)', () => {
	beforeEach(async () => {
		await db.delete(siteSettings);
	});

	it('fails while launch-required settings are unset or still the seeded placeholder', async () => {
		// Nothing seeded: every launch-required key is reported as not set.
		const unset = await settingsLaunchProblems({ db });
		expect(unset.length).toBe(LAUNCH_REQUIRED_SETTING_KEYS.length);
		expect(unset.join('\n')).toMatch(/"company\.cui" is not set/);

		// Seeded placeholders are refused too.
		await seedPlaceholderSettings(db);
		const placeholders = await settingsLaunchProblems({ db });
		expect(placeholders.length).toBe(LAUNCH_REQUIRED_SETTING_KEYS.length);
		expect(placeholders.join('\n')).toMatch(/"company\.cui" still holds the seeded placeholder/);
	});

	it('flags an invalid stored value, and passes once every key is really set', async () => {
		await seedPlaceholderSettings(db);
		await saveSettings({ db }, VALID_LAUNCH_VALUES, STAFF.id);
		expect(await settingsLaunchProblems({ db })).toEqual([]);

		// A value that dodged validation (written by hand) is still refused.
		await db
			.update(siteSettings)
			.set({ value: 'not-a-url' })
			.where(sql`${siteSettings.key} = 'legal.anpcSalUrl'`);
		const problems = await settingsLaunchProblems({ db });
		expect(problems).toEqual([
			'site setting "legal.anpcSalUrl" has an invalid value (invalid-url) — fix it at /admin/settings'
		]);
	});

	it('flags a CUI whose RO prefix contradicts the VAT-registration flag (FIX-12)', async () => {
		await seedPlaceholderSettings(db);
		await saveSettings({ db }, VALID_LAUNCH_VALUES, STAFF.id);
		expect(await settingsLaunchProblems({ db })).toEqual([]);

		await saveSettings({ db }, { 'company.vatRegistered': false }, STAFF.id);
		const prefixed = await settingsLaunchProblems({ db });
		expect(prefixed).toHaveLength(1);
		expect(prefixed[0]).toMatch(/"company\.cui".*RO prefix.*"company\.vatRegistered"/);

		await saveSettings({ db }, { 'company.cui': '12345676' }, STAFF.id);
		expect(await settingsLaunchProblems({ db })).toEqual([]);

		await saveSettings({ db }, { 'company.vatRegistered': true }, STAFF.id);
		expect(await settingsLaunchProblems({ db })).toHaveLength(1);
	});

	it('flags a București seat whose city names no sector (CIUS-RO wants SECTORn)', async () => {
		await seedPlaceholderSettings(db);
		await saveSettings({ db }, { ...VALID_LAUNCH_VALUES, 'company.city': 'București' }, STAFF.id);
		const problems = await settingsLaunchProblems({ db });
		expect(problems).toHaveLength(1);
		expect(problems[0]).toMatch(/"company\.city".*sector/i);
		await saveSettings({ db }, { 'company.city': 'Sector 2' }, STAFF.id);
		expect(await settingsLaunchProblems({ db })).toEqual([]);
	});
});

import { expect, test, type Page } from '@playwright/test';
import { eq } from 'drizzle-orm';
import { resolveSiteConfig } from '../src/lib/config/index.ts';
import { createDb } from '../src/lib/db/client.ts';
import { chatRateLimits } from '../src/lib/modules/chat/schema.ts';
import { subscribers } from '../src/lib/modules/crm/schema.ts';
import { emailLog } from '../src/lib/modules/email/schema.ts';
import { SITE_DB_NAMES, siteDatabaseUrl } from './env.ts';

/**
 * THE launch-readiness walk: one visitor goes home → pillar page → article →
 * affiliate ads (outbound, never followed) → quiz → subscribe (dry-run
 * emails) → chat, plus consent banner, legal pages and the
 * health endpoint. The site's spec file (funnel-sleep) instantiates this
 * against the preview server + database.
 *
 * Everything external is mocked/dry-run by the preview servers' env: email
 * EMAIL_DRYRUN, mock chat provider. There is no shop: products are affiliate
 * links, so nothing is bought on this site.
 */

const QUIZ_SLUG = 'evaluare-somn';

async function pick(page: Page, questionId: string, value: string) {
	// formComp 0.4.0 prefixes radio names with the form instance id: match the suffix.
	await page.locator(`input[name$="-${questionId}"][value="${value}"]`).check();
}

async function pickLikert(page: Page, questionId: string, value: string) {
	await page.locator(`label:has(input[name$="-${questionId}"][value="${value}"])`).click();
}

export function defineFunnelSpec(siteId: keyof typeof SITE_DB_NAMES) {
	const site = resolveSiteConfig(siteId);

	test.describe(`full funnel — ${siteId}`, () => {
		test('visitor walks the whole funnel: content → ads → quiz → subscribe → chat', async ({
			page
		}) => {
			test.skip(
				test.info().project.name !== siteId,
				'this funnel spec belongs to the other site project'
			);
			const visitorEmail = `e2e-full-funnel@example.com`;
			const db = createDb(siteDatabaseUrl(siteId));

			try {
				// --- Ops (FIX-16): liveness answers 200 with no I/O and names the
				// site + build; readiness answers 200 with both checks green.
				const live = await page.request.get('/api/health');
				expect(live.status()).toBe(200);
				expect(await live.json()).toMatchObject({
					status: 'ok',
					site: siteId,
					chatProvider: 'mock'
				});
				const ready = await page.request.get('/api/health/ready');
				expect(ready.status()).toBe(200);
				// FIX-14: the payload names the chat provider — the e2e stack is on the mock.
				expect(await ready.json()).toEqual({
					status: 'ok',
					checks: { db: 'ok', storage: 'ok' },
					chatProvider: 'mock'
				});

				// --- Home: brand, the BS-5 landing hero, cookie-consent banner.
				await page.context().clearCookies(); // drop the pre-dismissed consent state
				await page.goto('/');
				await expect(page.locator('html')).toHaveAttribute('data-hydrated', 'true');
				await expect(page.locator('header')).toContainText(site.name);
				await expect(page.getByTestId('landing-hero')).toBeVisible();

				await expect(page.getByTestId('cookie-consent')).toBeVisible();
				await page.getByTestId('consent-accept').click();
				await expect(page.getByTestId('cookie-consent')).toHaveCount(0);
				const consent = (await page.context().cookies()).find((c) => c.name === 'cookie_consent');
				expect(consent?.value).toBe('granted');
				await page.reload(); // the decision persists across navigations
				await expect(page.getByTestId('cookie-consent')).toHaveCount(0);

				// --- Legal surface: footer links reach the DB-backed pages.
				const legalLink = page
					.locator('footer a', { hasText: 'Politica de confidențialitate' })
					.first();
				await legalLink.click();
				await expect(page).toHaveURL(/\/pagini\/politica-de-confidentialitate$/);
				await expect(page.getByTestId('simple-page-body')).toContainText('Drepturile tale');

				// --- Pillar page (somn is active on both sites) → seeded article.
				await page.goto('/sanatate/somn');
				await expect(page.getByTestId('pillar-title')).toBeVisible();
				const articleCard = page.locator('[data-testid="pillar-article-card"]').first();
				await expect(articleCard).toBeVisible();
				await articleCard.click();
				await expect(page).toHaveURL(/\/blog\/[a-z0-9-]+$/);
				await expect(page.getByTestId('article-title')).toBeVisible();
				await expect(page.getByTestId('article-body')).not.toBeEmpty();
				// Ads, when the article's tags match products, link out — sponsored.
				for (const link of await page.getByTestId('affiliate-ad-link').all()) {
					await expect(link).toHaveAttribute('rel', /\bsponsored\b/);
				}

				// --- Quiz: deterministic answers → 20/32, top band.
				await page.goto(`/quiz/${QUIZ_SLUG}`);
				await pick(page, 'adormire_durata', '30-60');
				await pick(page, 'treziri', 'des');
				await pick(page, 'trezire_devreme', 'uneori');
				await pick(page, 'ore_somn', '5-6');
				await page.getByRole('button', { name: 'Înainte' }).click();
				await pickLikert(page, 'oboseala_zi', '2');
				await pickLikert(page, 'concentrare', '2');
				await pickLikert(page, 'atipiri', '2');
				await pick(page, 'impact', 'moderat');
				await page.getByRole('button', { name: 'Înainte' }).click();
				await pick(page, 'cafeina', 'uneori');
				await pick(page, 'ecrane', 'seara-de-seara');
				await pick(page, 'factori', 'program-neregulat');
				await page.getByRole('button', { name: 'Trimite răspunsurile' }).click();
				await expect(page).toHaveURL(new RegExp(`/quiz/${QUIZ_SLUG}/rezultat/[a-f0-9-]+$`));
				await expect(page.getByTestId('result-score')).toContainText('20 din 32');

				// --- Subscribe from the result page (newsletter consent ticked).
				const captureForm = page.getByTestId('capture-form');
				await captureForm.locator('input[name="email"]').fill(visitorEmail);
				await captureForm.locator('input[name="newsletter_consent_box"]').check();
				await page.getByTestId('result-email-submit').click();
				await expect(page.getByTestId('result-email-sent')).toBeVisible();

				const quizLogs = await db.select().from(emailLog).where(eq(emailLog.toEmail, visitorEmail));
				expect(quizLogs.map((l) => l.template).sort()).toEqual([
					'newsletter-confirm',
					'quiz-result'
				]);
				expect(quizLogs.every((l) => l.status === 'dryrun')).toBe(true);
				const [subscriber] = await db
					.select()
					.from(subscribers)
					.where(eq(subscribers.email, visitorEmail));
				expect(subscriber.consents.newsletter?.granted).toBe(true);

				// --- Chat: the widget streams the canned (mock-provider) answer.
				// The chat spec's rate-limit test exhausts this hour's per-IP budget
				// (both specs share the preview server's view of the client IP) and
				// may do so again concurrently — clear the counters and retry until
				// the message lands.
				await page.getByTestId('chat-toggle').click();
				await expect(page.getByTestId('chat-disclaimer')).toBeVisible();
				await expect(async () => {
					await db.delete(chatRateLimits);
					await page.locator('input[name="chat-message"]').fill('Cum pot dormi mai bine?');
					await page.locator('form button[type="submit"]', { hasText: 'Trimite' }).click();
					await expect(
						page.locator('[data-testid="chat-message"][data-role="assistant"]').last()
					).toContainText('Pentru un somn mai bun', { timeout: 4000 });
				}).toPass({ timeout: 30_000 });
			} finally {
				await db.$client.end();
			}
		});
	});
}

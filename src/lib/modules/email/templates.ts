/**
 * Email templates as typed functions: each key has its own data shape and
 * returns subject + html + text (ro copy). Pure — unit-testable offline.
 */

export interface RenderedEmail {
	subject: string;
	html: string;
	text: string;
	/**
	 * Extra message headers. Marketing templates set the RFC 8058 pair
	 * (`List-Unsubscribe`, `List-Unsubscribe-Post`) so mail clients offer a
	 * one-click unsubscribe that POSTs to the same URL as the footer link.
	 */
	headers?: Record<string, string>;
}

/** RFC 8058 one-click headers for a marketing message. */
export function listUnsubscribeHeaders(unsubscribeUrl: string): Record<string, string> {
	return {
		'List-Unsubscribe': `<${unsubscribeUrl}>`,
		'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click'
	};
}

export interface TemplateData {
	'quiz-result': {
		siteName: string;
		quizTitle: string;
		score: number;
		maxScore: number | null;
		bandLabel: string;
		advice: string;
		resultUrl: string;
	};
	'newsletter-confirm': {
		siteName: string;
		confirmUrl: string;
	};
	/**
	 * Nurture sequence step (modules/nurture): subject and copy come from the
	 * sequence DATA, so sites differ without new templates. Marketing mail —
	 * the unsubscribe link is required and always rendered.
	 */
	nurture: {
		siteName: string;
		subject: string;
		paragraphs: string[];
		cta?: { label: string; url: string };
		unsubscribeUrl: string;
	};
}

export type TemplateKey = keyof TemplateData;

export const EMAIL_TEMPLATE_KEYS = [
	'quiz-result',
	'newsletter-confirm',
	'nurture'
] as const satisfies readonly TemplateKey[];

export function escapeHtml(value: string): string {
	return value
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&#39;');
}

/** Shared shell so both templates render consistently in email clients. */
function htmlShell(siteName: string, bodyHtml: string): string {
	return `<!doctype html>
<html lang="ro">
<body style="margin:0;padding:24px;background:#f6f6f8;font-family:Arial,Helvetica,sans-serif;color:#1a1a2e;">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:10px;padding:32px;">
${bodyHtml}
<p style="margin-top:32px;font-size:12px;color:#6b7280;">${escapeHtml(siteName)}</p>
</div>
</body>
</html>`;
}

function renderQuizResult(data: TemplateData['quiz-result']): RenderedEmail {
	const scoreLine = data.maxScore === null ? `${data.score}` : `${data.score} din ${data.maxScore}`;
	const subject = `Rezultatul tău: ${data.quizTitle}`;
	const html = htmlShell(
		data.siteName,
		`<h1 style="font-size:20px;margin:0 0 16px;">Rezultatul tău la „${escapeHtml(data.quizTitle)}”</h1>
<p style="margin:0 0 8px;">Scor: <strong>${escapeHtml(scoreLine)}</strong></p>
<p style="margin:0 0 16px;">Încadrare: <strong>${escapeHtml(data.bandLabel)}</strong></p>
<p style="margin:0 0 24px;">${escapeHtml(data.advice)}</p>
<p><a href="${escapeHtml(data.resultUrl)}" style="display:inline-block;background:#4c4b9e;color:#ffffff;text-decoration:none;padding:10px 20px;border-radius:8px;">Vezi rezultatul complet</a></p>`
	);
	const text = [
		`Rezultatul tău la „${data.quizTitle}”`,
		'',
		`Scor: ${scoreLine}`,
		`Încadrare: ${data.bandLabel}`,
		'',
		data.advice,
		'',
		`Vezi rezultatul complet: ${data.resultUrl}`,
		'',
		data.siteName
	].join('\n');
	return { subject, html, text };
}

function renderNewsletterConfirm(data: TemplateData['newsletter-confirm']): RenderedEmail {
	const subject = `Confirmă abonarea la ${data.siteName}`;
	const html = htmlShell(
		data.siteName,
		`<h1 style="font-size:20px;margin:0 0 16px;">Mai e un pas</h1>
<p style="margin:0 0 24px;">Apasă butonul de mai jos pentru a confirma abonarea la newsletterul ${escapeHtml(data.siteName)}. Dacă nu ai cerut tu această abonare, ignoră acest email.</p>
<p><a href="${escapeHtml(data.confirmUrl)}" style="display:inline-block;background:#4c4b9e;color:#ffffff;text-decoration:none;padding:10px 20px;border-radius:8px;">Confirmă abonarea</a></p>`
	);
	const text = [
		'Mai e un pas',
		'',
		`Confirmă abonarea la newsletterul ${data.siteName} deschizând linkul:`,
		data.confirmUrl,
		'',
		'Dacă nu ai cerut tu această abonare, ignoră acest email.',
		'',
		data.siteName
	].join('\n');
	return { subject, html, text };
}

function renderNurture(data: TemplateData['nurture']): RenderedEmail {
	const paragraphsHtml = data.paragraphs
		.map((p) => `<p style="margin:0 0 16px;">${escapeHtml(p)}</p>`)
		.join('\n');
	const ctaHtml = data.cta
		? `<p style="margin:8px 0 0;"><a href="${escapeHtml(data.cta.url)}" style="display:inline-block;background:#4c4b9e;color:#ffffff;text-decoration:none;padding:10px 20px;border-radius:8px;">${escapeHtml(data.cta.label)}</a></p>`
		: '';
	const html = htmlShell(
		data.siteName,
		`<h1 style="font-size:20px;margin:0 0 16px;">${escapeHtml(data.subject)}</h1>
${paragraphsHtml}
${ctaHtml}
<p style="margin:24px 0 0;font-size:12px;color:#6b7280;">Primești acest email pentru că te-ai abonat la ${escapeHtml(data.siteName)}. <a href="${escapeHtml(data.unsubscribeUrl)}" style="color:#6b7280;">Dezabonează-te</a> oricând, cu un clic.</p>`
	);
	const text = [
		data.subject,
		'',
		...data.paragraphs.flatMap((p) => [p, '']),
		...(data.cta ? [`${data.cta.label}: ${data.cta.url}`, ''] : []),
		`Primești acest email pentru că te-ai abonat la ${data.siteName}.`,
		`Dezabonează-te oricând: ${data.unsubscribeUrl}`,
		'',
		data.siteName
	].join('\n');
	return {
		subject: data.subject,
		html,
		text,
		headers: listUnsubscribeHeaders(data.unsubscribeUrl)
	};
}

export function renderEmailTemplate<K extends TemplateKey>(
	template: K,
	data: TemplateData[K]
): RenderedEmail {
	switch (template) {
		case 'quiz-result':
			return renderQuizResult(data as TemplateData['quiz-result']);
		case 'newsletter-confirm':
			return renderNewsletterConfirm(data as TemplateData['newsletter-confirm']);
		case 'nurture':
			return renderNurture(data as TemplateData['nurture']);
		default:
			throw new Error(`Unknown email template "${template}"`);
	}
}

/**
 * Fail-fast boot validation (audit resilience #10): every env var the app
 * needs to serve its first request is checked ONCE at startup, so a
 * misconfigured deploy refuses to boot with one clear message instead of
 * booting "healthy" and 500ing on first use. Framework-free: the env record
 * is passed in (hooks.server.ts passes $env/dynamic/private + PUBLIC_SITE_URL).
 *
 * The variable list itself lives in `env-matrix.ts`, shared with the
 * `pnpm launch:check` preflight — add a variable there and both see it.
 */
import { selectAdvertiser } from '../modules/advertiser/select.ts';
import { imageProviderFromEnv } from '../modules/media/env.ts';
import { ENV_MATRIX } from './env-matrix.ts';

export const REQUIRED_BOOT_ENV = ENV_MATRIX.filter((spec) => spec.boot).map((spec) => spec.name);

/** Every problem found, or an empty list when the env is boot-worthy. */
export function bootEnvProblems(env: Record<string, string | undefined>): string[] {
	const problems = REQUIRED_BOOT_ENV.filter((name) => !env[name]).map(
		(name) => `${name} is not set`
	);

	// Image delivery: which variables are required depends on IMAGE_PROVIDER,
	// so the check is "can the selected provider actually be built?" rather
	// than a fixed list. Every page renders images, so a provider that cannot
	// be built is a dead site — fail here, not on the first request.
	try {
		imageProviderFromEnv(env);
	} catch (cause) {
		problems.push(cause instanceof Error ? cause.message : String(cause));
	}

	// Real email delivery must fail at boot, not at the first send.
	if (env.EMAIL_DRYRUN === 'false' && !env.RESEND_API_KEY) {
		problems.push('RESEND_API_KEY is required when EMAIL_DRYRUN=false');
	}
	if (env.TOKEN_SECRET && env.TOKEN_SECRET === env.BETTER_AUTH_SECRET) {
		problems.push('TOKEN_SECRET must differ from BETTER_AUTH_SECRET');
	}
	// ADVERTISER_PROVIDER=http needs a base URL; an unknown provider is a typo.
	try {
		selectAdvertiser(env);
	} catch (cause) {
		problems.push(cause instanceof Error ? cause.message : String(cause));
	}
	// CHAT_PROVIDER=anthropic without a key is already rejected by the chat
	// provider's own boot check (modules/chat/server.ts) — not duplicated here.

	return problems;
}

/** Throw with every problem listed, so a broken deploy is fixed in one pass. */
export function assertBootEnv(env: Record<string, string | undefined>): void {
	const problems = bootEnvProblems(env);
	if (problems.length) {
		throw new Error(
			`Refusing to start — invalid environment:\n  - ${problems.join('\n  - ')}\nSee .env.example / DEPLOYMENT.md for every variable.`
		);
	}
}

/**
 * An outbound link we are willing to render or store: an absolute http(s)
 * URL. Relative paths, `javascript:`, `data:` and friends are refused.
 */
export function isHttpUrl(value: string): boolean {
	if (!value) return false;
	try {
		const url = new URL(value);
		return url.protocol === 'https:' || url.protocol === 'http:';
	} catch {
		return false;
	}
}

/** The origin of an absolute http(s) URL, or null for anything else. */
export function originOfUrl(value: string): string | null {
	return isHttpUrl(value) ? new URL(value).origin : null;
}

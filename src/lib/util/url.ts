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

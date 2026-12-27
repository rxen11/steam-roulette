import type { RouletteSettings } from './types.ts';

export const CURRENT_VERSION = '2.2.0';
export const LATEST_RELEASE_API_URL =
	'https://api.github.com/repos/rxen11/steam-roulette/releases/latest';
export const LATEST_RELEASE_PAGE_URL =
	'https://github.com/rxen11/steam-roulette/releases/latest';

const ALLOWED_RELEASE_URL_PREFIX = 'https://github.com/rxen11/steam-roulette/releases/';
const UPDATE_CHECK_TIMEOUT_MS = 8000;

export interface AvailableUpdate {
	version: string; // normalized X.Y.Z without leading "v"
	url: string;
}

/**
 * Strictly parses a stable semver triple `X.Y.Z` (with optional leading `v`/`V`).
 * Returns null for invalid strings or prerelease/build tags (`-alpha`, `-beta`, etc.).
 */
export function parseStableSemver(raw: unknown): [number, number, number] | null {
	if (typeof raw !== 'string') return null;
	const trimmed = raw.trim().replace(/^[vV]/, '');
	const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(trimmed);
	if (!match) return null;
	const major = Number(match[1]);
	const minor = Number(match[2]);
	const patch = Number(match[3]);
	if (![major, minor, patch].every((n) => Number.isSafeInteger(n) && n >= 0)) {
		return null;
	}
	return [major, minor, patch];
}

export function normalizeVersionString(raw: unknown): string {
	const parsed = parseStableSemver(raw);
	if (!parsed) return '';
	return `${parsed[0]}.${parsed[1]}.${parsed[2]}`;
}

export function isNewerVersion(latestRaw: string, currentRaw: string): boolean {
	const latest = parseStableSemver(latestRaw);
	const current = parseStableSemver(currentRaw);
	if (!latest || !current) return false;
	for (let i = 0; i < 3; i++) {
		if (latest[i] > current[i]) return true;
		if (latest[i] < current[i]) return false;
	}
	return false;
}

export function parseLatestReleasePayload(
	payload: unknown,
	currentVersion: string = CURRENT_VERSION,
): AvailableUpdate | null {
	if (!payload || typeof payload !== 'object') return null;
	const rec = payload as Record<string, unknown>;
	if (rec.draft === true || rec.prerelease === true) return null;

	const version = normalizeVersionString(rec.tag_name);
	if (!version || !isNewerVersion(version, currentVersion)) return null;

	const rawUrl = typeof rec.html_url === 'string' ? rec.html_url.trim() : '';
	const url = rawUrl.startsWith(ALLOWED_RELEASE_URL_PREFIX)
		? rawUrl
		: LATEST_RELEASE_PAGE_URL;

	return { version, url };
}

export function shouldShowUpdatePrompt(
	update: AvailableUpdate | null,
	settings: Pick<RouletteSettings, 'checkUpdates' | 'dismissedUpdateVersion'>,
): boolean {
	if (!update || !settings.checkUpdates) return false;
	return settings.dismissedUpdateVersion !== update.version;
}

export interface FetchLikeResponse {
	ok: boolean;
	json: () => Promise<unknown>;
}

export type FetchLike = (
	url: string,
	init?: {
		method?: string;
		credentials?: RequestCredentials;
		headers?: Record<string, string>;
		signal?: AbortSignal;
	},
) => Promise<FetchLikeResponse>;

/**
 * Performs a single anonymous read-only check against GitHub's public releases API.
 * Sends no user data, cookies, tokens, or API keys; returns null on any error or offline state.
 */
export async function checkForAvailableUpdate(
	currentVersion: string = CURRENT_VERSION,
	fetchFn: FetchLike | undefined = globalThis.fetch,
): Promise<AvailableUpdate | null> {
	if (typeof fetchFn !== 'function') return null;
	const controller = typeof AbortController === 'function' ? new AbortController() : null;
	const timer = controller
		? setTimeout(() => {
				try {
					controller.abort();
				} catch {
					// Ignore abort errors
				}
			}, UPDATE_CHECK_TIMEOUT_MS)
		: null;

	try {
		const res = await fetchFn(LATEST_RELEASE_API_URL, {
			method: 'GET',
			credentials: 'omit',
			headers: { Accept: 'application/vnd.github+json' },
			signal: controller?.signal,
		});
		if (!res?.ok) return null;
		const json = await res.json();
		return parseLatestReleasePayload(json, currentVersion);
	} catch {
		return null;
	} finally {
		if (timer !== null) clearTimeout(timer);
	}
}

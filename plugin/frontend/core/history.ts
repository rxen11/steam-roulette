import type { GameEntry, ResolvedLanguage, RollHistoryEntry } from './types.ts';

export const MAX_ROLL_HISTORY = 50;

/**
 * Parses and sanitizes roll history from either an array or a JSON string.
 * Drops malformed entries, keeps newest first, and caps length at `maxEntries`.
 */
export function parseRollHistory(raw: unknown, maxEntries = MAX_ROLL_HISTORY): RollHistoryEntry[] {
	let list: unknown = raw;
	if (typeof raw === 'string') {
		const trimmed = raw.trim();
		if (!trimmed) return [];
		try {
			list = JSON.parse(trimmed);
		} catch {
			return [];
		}
	}
	if (!Array.isArray(list)) return [];

	const limit = Math.max(0, Math.floor(maxEntries));
	const out: RollHistoryEntry[] = [];
	for (const item of list) {
		if (!item || typeof item !== 'object') continue;
		const rec = item as Record<string, unknown>;
		const appid = Number(rec.appid);
		const rolledAt = Number(rec.rolledAt);
		if (!Number.isInteger(appid) || appid <= 0) continue;
		if (!Number.isFinite(rolledAt) || rolledAt <= 0) continue;
		out.push({ appid, rolledAt: Math.floor(rolledAt) });
	}

	out.sort((a, b) => b.rolledAt - a.rolledAt);
	return out.slice(0, limit);
}

/**
 * Prepends a new roll entry (newest first) and trims to `maxEntries`.
 */
export function appendRollHistory(
	history: readonly RollHistoryEntry[],
	appid: number,
	rolledAtSec: number = Math.floor(Date.now() / 1000),
	maxEntries = MAX_ROLL_HISTORY,
): RollHistoryEntry[] {
	if (!Number.isInteger(appid) || appid <= 0) return parseRollHistory(history, maxEntries);
	if (!Number.isFinite(rolledAtSec) || rolledAtSec <= 0) return parseRollHistory(history, maxEntries);
	const cleanExisting = parseRollHistory(history, maxEntries);
	const next: RollHistoryEntry[] = [{ appid, rolledAt: Math.floor(rolledAtSec) }, ...cleanExisting];
	next.sort((a, b) => b.rolledAt - a.rolledAt);
	return next.slice(0, Math.max(0, Math.floor(maxEntries)));
}

/**
 * Returns true if the game has a recorded launch at or after the moment it was rolled.
 */
export function wasLaunchedAfterRoll(
	game: Pick<GameEntry, 'lastPlayed'> | undefined,
	entry: Pick<RollHistoryEntry, 'rolledAt'>,
): boolean {
	if (!game) return false;
	if (!Number.isFinite(game.lastPlayed) || game.lastPlayed <= 0) return false;
	if (!Number.isFinite(entry.rolledAt) || entry.rolledAt <= 0) return false;
	return game.lastPlayed >= entry.rolledAt;
}

export function formatRollDate(rolledAtSec: number, lang: ResolvedLanguage): string {
	if (!Number.isFinite(rolledAtSec) || rolledAtSec <= 0) return '—';
	try {
		return new Intl.DateTimeFormat(lang === 'ru' ? 'ru-RU' : 'en-US', {
			day: '2-digit',
			month: 'short',
			year: 'numeric',
			hour: '2-digit',
			minute: '2-digit',
		}).format(new Date(rolledAtSec * 1000));
	} catch {
		return new Date(rolledAtSec * 1000).toISOString().slice(0, 16).replace('T', ' ');
	}
}

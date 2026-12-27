import { parseRollHistory } from './history.ts';
import { sanitizeHotkey } from './hotkey.ts';
import { GENRE_IDS } from './library.ts';
import { normalizeVersionString } from './updates.ts';
import {
	DEFAULT_SETTINGS,
	type DrawCount,
	type FilterMode,
	type GenreId,
	type LanguagePref,
	type ReviewTier,
	type RouletteSettings,
	type StaleThreshold,
} from './types.ts';

const VALID_FILTERS = new Set<FilterMode>(['unplayed', 'under2h', 'stale', 'all']);
const VALID_STALE_THRESHOLDS = new Set<StaleThreshold>(['6m', '1y']);
const VALID_REVIEWS = new Set<ReviewTier>(['any', 'positive', 'very_positive']);
const VALID_GENRES = new Set<GenreId>(GENRE_IDS);
const VALID_LANGS = new Set<LanguagePref>(['auto', 'ru', 'en']);

export function parseExcludedAppIds(raw: unknown): number[] {
	const out: number[] = [];
	const seen = new Set<number>();
	const push = (val: unknown) => {
		const n = Number(val);
		if (Number.isInteger(n) && n > 0 && !seen.has(n)) {
			seen.add(n);
			out.push(n);
		}
	};

	if (Array.isArray(raw)) {
		for (const item of raw) push(item);
	} else if (typeof raw === 'string' && raw.trim().length > 0) {
		for (const part of raw.split(',')) {
			const trimmed = part.trim();
			if (trimmed.length > 0) push(trimmed);
		}
	}
	return out;
}

export function serializeExcludedAppIds(ids: readonly number[]): string {
	return ids.filter((n) => Number.isInteger(n) && n > 0).join(',');
}

export function parseGenres(raw: unknown, legacySingle?: unknown): GenreId[] {
	const out: GenreId[] = [];
	const seen = new Set<GenreId>();
	const push = (val: unknown) => {
		if (typeof val !== 'string') return;
		const trimmed = val.trim() as GenreId;
		if (VALID_GENRES.has(trimmed) && !seen.has(trimmed)) {
			seen.add(trimmed);
			out.push(trimmed);
		}
	};

	if (Array.isArray(raw)) {
		for (const item of raw) push(item);
	} else if (typeof raw === 'string') {
		for (const part of raw.split(',')) push(part);
	} else if (raw === undefined && typeof legacySingle === 'string' && legacySingle !== 'any') {
		// Smoothly migrate v1.1.x single-genre setting on first load
		push(legacySingle);
	}
	return out;
}

export function serializeGenres(genres: readonly GenreId[]): string {
	return genres.filter((g) => VALID_GENRES.has(g)).join(',');
}

export function cloneDefaultSettings(): RouletteSettings {
	return {
		...DEFAULT_SETTINGS,
		genres: [],
		excludedAppIds: [],
		rollHistory: [],
	};
}

export function parseDrawCount(raw: unknown): DrawCount {
	return raw === 3 || raw === '3' ? 3 : 1;
}

export function sanitizeSettings(raw: Partial<Record<string, unknown>> | null | undefined): RouletteSettings {
	if (!raw || typeof raw !== 'object') {
		return cloneDefaultSettings();
	}
	const lastWinnerRaw = Number(raw.lastWinnerAppId);
	return {
		filter: VALID_FILTERS.has(raw.filter as FilterMode) ? (raw.filter as FilterMode) : DEFAULT_SETTINGS.filter,
		staleThreshold: VALID_STALE_THRESHOLDS.has(raw.staleThreshold as StaleThreshold)
			? (raw.staleThreshold as StaleThreshold)
			: DEFAULT_SETTINGS.staleThreshold,
		drawCount: parseDrawCount(raw.drawCount),
		minReviewTier: VALID_REVIEWS.has(raw.minReviewTier as ReviewTier)
			? (raw.minReviewTier as ReviewTier)
			: DEFAULT_SETTINGS.minReviewTier,
		genres: parseGenres(raw.genres, raw.genre),
		installedOnly:
			typeof raw.installedOnly === 'boolean' ? raw.installedOnly : DEFAULT_SETTINGS.installedOnly,
		hotkeyEnabled:
			typeof raw.hotkeyEnabled === 'boolean' ? raw.hotkeyEnabled : DEFAULT_SETTINGS.hotkeyEnabled,
		hotkey: sanitizeHotkey(raw.hotkey),
		lastWinnerAppId: Number.isInteger(lastWinnerRaw) && lastWinnerRaw > 0 ? lastWinnerRaw : DEFAULT_SETTINGS.lastWinnerAppId,
		rollHistory: parseRollHistory(raw.rollHistory),
		collectionId: typeof raw.collectionId === 'string' ? raw.collectionId : DEFAULT_SETTINGS.collectionId,
		excludedAppIds: parseExcludedAppIds(raw.excludedAppIds),
		hideLibraryButton:
			typeof raw.hideLibraryButton === 'boolean'
				? raw.hideLibraryButton
				: DEFAULT_SETTINGS.hideLibraryButton,
		soundEnabled: typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : DEFAULT_SETTINGS.soundEnabled,
		language: VALID_LANGS.has(raw.language as LanguagePref) ? (raw.language as LanguagePref) : DEFAULT_SETTINGS.language,
		includeFamilySharing:
			typeof raw.includeFamilySharing === 'boolean'
				? raw.includeFamilySharing
				: DEFAULT_SETTINGS.includeFamilySharing,
		includeHidden: typeof raw.includeHidden === 'boolean' ? raw.includeHidden : DEFAULT_SETTINGS.includeHidden,
		hideFreeToPlay:
			typeof raw.hideFreeToPlay === 'boolean' ? raw.hideFreeToPlay : DEFAULT_SETTINGS.hideFreeToPlay,
		checkUpdates:
			typeof raw.checkUpdates === 'boolean' ? raw.checkUpdates : DEFAULT_SETTINGS.checkUpdates,
		dismissedUpdateVersion: normalizeVersionString(raw.dismissedUpdateVersion),
	};
}

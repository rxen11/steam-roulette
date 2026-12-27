import { pluginConfig, subscribePluginConfig } from 'millennium';
import {
	DEFAULT_SETTINGS,
	type FilterMode,
	type GenreId,
	type LanguagePref,
	type ReviewTier,
	type RouletteSettings,
} from './types.ts';
import { GENRE_IDS } from './library.ts';
import { sanitizeHotkey } from './hotkey.ts';

const VALID_FILTERS = new Set<FilterMode>(['unplayed', 'under2h', 'all']);
const VALID_REVIEWS = new Set<ReviewTier>(['any', 'positive', 'very_positive']);
const VALID_GENRES = new Set<GenreId>(GENRE_IDS);
const VALID_LANGS = new Set<LanguagePref>(['auto', 'ru', 'en']);

type Listener = (settings: RouletteSettings) => void;

let current: RouletteSettings = { ...DEFAULT_SETTINGS, genres: [], excludedAppIds: [] };
const listeners = new Set<Listener>();
let initialized = false;
let unsubscribeMillennium: (() => void) | null = null;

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

function sanitize(raw: Partial<Record<string, unknown>> | null | undefined): RouletteSettings {
	if (!raw || typeof raw !== 'object') {
		return { ...DEFAULT_SETTINGS, genres: [], excludedAppIds: [] };
	}
	return {
		filter: VALID_FILTERS.has(raw.filter as FilterMode) ? (raw.filter as FilterMode) : DEFAULT_SETTINGS.filter,
		minReviewTier: VALID_REVIEWS.has(raw.minReviewTier as ReviewTier)
			? (raw.minReviewTier as ReviewTier)
			: DEFAULT_SETTINGS.minReviewTier,
		genres: parseGenres(raw.genres, raw.genre),
		installedOnly:
			typeof raw.installedOnly === 'boolean' ? raw.installedOnly : DEFAULT_SETTINGS.installedOnly,
		hotkeyEnabled:
			typeof raw.hotkeyEnabled === 'boolean' ? raw.hotkeyEnabled : DEFAULT_SETTINGS.hotkeyEnabled,
		hotkey: sanitizeHotkey(raw.hotkey),
		lastWinnerAppId:
			Number.isInteger(Number(raw.lastWinnerAppId)) && Number(raw.lastWinnerAppId) > 0
				? Number(raw.lastWinnerAppId)
				: DEFAULT_SETTINGS.lastWinnerAppId,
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
	};
}

function emit(): void {
	const snapshot: RouletteSettings = {
		...current,
		genres: [...current.genres],
		excludedAppIds: [...current.excludedAppIds],
	};
	for (const listener of listeners) {
		try {
			listener(snapshot);
		} catch {
			// Isolate UI subscriber errors
		}
	}
}

export function getSettings(): RouletteSettings {
	return {
		...current,
		genres: [...current.genres],
		excludedAppIds: [...current.excludedAppIds],
	};
}

export function subscribeSettings(listener: Listener): () => void {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}

export async function initSettings(): Promise<RouletteSettings> {
	if (initialized) return getSettings();
	initialized = true;

	try {
		const all = await pluginConfig.getAll<Record<string, unknown>>();
		current = sanitize(all);
		emit();
	} catch {
		// Fall back to defaults if config store is not yet ready
	}

	try {
		unsubscribeMillennium = subscribePluginConfig((key, value) => {
			current = sanitize({ ...current, [key]: value });
			emit();
		});
	} catch {
		// Non-fatal
	}

	return getSettings();
}

export function updateSetting<K extends keyof RouletteSettings>(key: K, value: RouletteSettings[K]): void {
	if (key === 'excludedAppIds') {
		const nextIds = parseExcludedAppIds(value);
		const serialized = serializeExcludedAppIds(nextIds);
		if (serializeExcludedAppIds(current.excludedAppIds) === serialized) return;
		current = { ...current, excludedAppIds: nextIds };
		emit();
		// Starlight's compiler injects pluginId as arg 1 at build time.
		void pluginConfig.set('excludedAppIds', serialized).catch(() => {});
		return;
	}

	if (key === 'genres') {
		const nextGenres = parseGenres(value);
		const serialized = serializeGenres(nextGenres);
		if (serializeGenres(current.genres) === serialized) return;
		current = { ...current, genres: nextGenres };
		emit();
		void pluginConfig.set('genres', serialized).catch(() => {});
		return;
	}

	if (key === 'hotkey') {
		const nextHotkey = sanitizeHotkey(value);
		if (current.hotkey === nextHotkey) return;
		current = { ...current, hotkey: nextHotkey };
		emit();
		void pluginConfig.set('hotkey', nextHotkey).catch(() => {});
		return;
	}

	if (current[key] === value) return;
	current = { ...current, [key]: value };
	emit();
	// Starlight's compiler injects the plugin ID as arg 1 at build time, turning (key, value) into (pluginId, key, value).
	void pluginConfig.set(key, value as unknown as string).catch(() => {});
}

export function toggleGenre(genre: GenreId): void {
	const exists = current.genres.includes(genre);
	const next = exists ? current.genres.filter((g) => g !== genre) : [...current.genres, genre];
	updateSetting('genres', next);
}

export function excludeAppId(appid: number): void {
	if (!Number.isInteger(appid) || appid <= 0) return;
	if (current.excludedAppIds.includes(appid)) return;
	updateSetting('excludedAppIds', [...current.excludedAppIds, appid]);
}

export function clearExcludedAppIds(): void {
	if (current.excludedAppIds.length === 0) return;
	updateSetting('excludedAppIds', []);
}

export function resetActiveFilters(): void {
	updateSetting('filter', DEFAULT_SETTINGS.filter);
	updateSetting('genres', []);
	updateSetting('minReviewTier', DEFAULT_SETTINGS.minReviewTier);
	updateSetting('installedOnly', DEFAULT_SETTINGS.installedOnly);
	updateSetting('collectionId', DEFAULT_SETTINGS.collectionId);
	updateSetting('hideFreeToPlay', DEFAULT_SETTINGS.hideFreeToPlay);
	updateSetting('includeFamilySharing', DEFAULT_SETTINGS.includeFamilySharing);
	updateSetting('includeHidden', DEFAULT_SETTINGS.includeHidden);
}

export function disposeSettings(): void {
	unsubscribeMillennium?.();
	unsubscribeMillennium = null;
	initialized = false;
}

import { pluginConfig, subscribePluginConfig } from 'millennium';
import {
	DEFAULT_SETTINGS,
	type FilterMode,
	type GenreFilter,
	type LanguagePref,
	type ReviewTier,
	type RouletteSettings,
} from './types.ts';
import { GENRE_FILTERS } from './library.ts';

const VALID_FILTERS = new Set<FilterMode>(['unplayed', 'under2h', 'all']);
const VALID_REVIEWS = new Set<ReviewTier>(['any', 'positive', 'very_positive']);
const VALID_GENRES = new Set<GenreFilter>(GENRE_FILTERS);
const VALID_LANGS = new Set<LanguagePref>(['auto', 'ru', 'en']);

type Listener = (settings: RouletteSettings) => void;

let current: RouletteSettings = { ...DEFAULT_SETTINGS };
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

function sanitize(raw: Partial<Record<string, unknown>> | null | undefined): RouletteSettings {
	if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS, excludedAppIds: [] };
	return {
		filter: VALID_FILTERS.has(raw.filter as FilterMode) ? (raw.filter as FilterMode) : DEFAULT_SETTINGS.filter,
		minReviewTier: VALID_REVIEWS.has(raw.minReviewTier as ReviewTier)
			? (raw.minReviewTier as ReviewTier)
			: DEFAULT_SETTINGS.minReviewTier,
		genre: VALID_GENRES.has(raw.genre as GenreFilter) ? (raw.genre as GenreFilter) : DEFAULT_SETTINGS.genre,
		installedOnly:
			typeof raw.installedOnly === 'boolean' ? raw.installedOnly : DEFAULT_SETTINGS.installedOnly,
		hotkeyEnabled:
			typeof raw.hotkeyEnabled === 'boolean' ? raw.hotkeyEnabled : DEFAULT_SETTINGS.hotkeyEnabled,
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
	const snapshot: RouletteSettings = { ...current, excludedAppIds: [...current.excludedAppIds] };
	for (const listener of listeners) {
		try {
			listener(snapshot);
		} catch {
			// Isolate UI subscriber errors
		}
	}
}

export function getSettings(): RouletteSettings {
	return { ...current, excludedAppIds: [...current.excludedAppIds] };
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

	if (current[key] === value) return;
	current = { ...current, [key]: value };
	emit();
	// Starlight's compiler injects the plugin ID as arg 1 at build time, turning (key, value) into (pluginId, key, value).
	void pluginConfig.set(key, value as unknown as string).catch(() => {});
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
	updateSetting('genre', DEFAULT_SETTINGS.genre);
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

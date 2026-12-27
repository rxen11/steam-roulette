import { pluginConfig, subscribePluginConfig } from 'millennium';
import { appendRollHistory, parseRollHistory } from './history.ts';
import { sanitizeHotkey } from './hotkey.ts';
import {
	cloneDefaultSettings,
	parseExcludedAppIds,
	parseGenres,
	sanitizeSettings,
	serializeExcludedAppIds,
	serializeGenres,
} from './sanitize.ts';
import { DEFAULT_SETTINGS, type GenreId, type RouletteSettings } from './types.ts';

export { parseExcludedAppIds, parseGenres, sanitizeSettings, serializeExcludedAppIds, serializeGenres };

type Listener = (settings: RouletteSettings) => void;

let current: RouletteSettings = cloneDefaultSettings();
const listeners = new Set<Listener>();
let initialized = false;
let unsubscribeMillennium: (() => void) | null = null;

function emit(): void {
	const snapshot: RouletteSettings = {
		...current,
		genres: [...current.genres],
		excludedAppIds: [...current.excludedAppIds],
		rollHistory: [...current.rollHistory],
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
		rollHistory: [...current.rollHistory],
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
		current = sanitizeSettings(all);
		emit();
	} catch {
		// Fall back to defaults if config store is not yet ready
	}

	try {
		unsubscribeMillennium = subscribePluginConfig((key, value) => {
			current = sanitizeSettings({ ...current, [key]: value });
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

	if (key === 'rollHistory') {
		const nextHistory = parseRollHistory(value);
		current = { ...current, rollHistory: nextHistory };
		emit();
		void pluginConfig.set('rollHistory', nextHistory).catch(() => {});
		return;
	}

	if (current[key] === value) return;
	current = { ...current, [key]: value };
	emit();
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

export function recordRollHistory(appid: number, rolledAtSec: number = Math.floor(Date.now() / 1000)): void {
	const next = appendRollHistory(current.rollHistory, appid, rolledAtSec);
	updateSetting('rollHistory', next);
}

export function clearRollHistory(): void {
	if (current.rollHistory.length === 0) return;
	updateSetting('rollHistory', []);
}

export function resetActiveFilters(): void {
	updateSetting('filter', DEFAULT_SETTINGS.filter);
	updateSetting('staleThreshold', DEFAULT_SETTINGS.staleThreshold);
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

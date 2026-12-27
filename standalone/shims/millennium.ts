/**
 * Minimal standalone shim replacing the `millennium` runtime import when running
 * directly inside Steam's SharedJSContext without Millennium installed.
 *
 * Uses ONLY native Steam globals (`window.g_PopupManager`) and `window.localStorage`.
 * Zero external requests, zero API keys, zero token/cookie access.
 */

const STORAGE_KEY = 'steam_roulette_standalone_config_v1';

type ConfigListener = (key: string, value: unknown) => void;
const configListeners = new Set<ConfigListener>();

function readStore(): Record<string, unknown> {
	try {
		const raw = window.localStorage.getItem(STORAGE_KEY);
		if (!raw) return {};
		const parsed = JSON.parse(raw);
		return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
	} catch {
		return {};
	}
}

function writeStore(data: Record<string, unknown>): void {
	try {
		window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
	} catch {
		// Ignore quota or storage restrictions
	}
}

export const pluginConfig = {
	async getAll<T = Record<string, unknown>>(): Promise<T> {
		return readStore() as T;
	},
	async set(key: string, value: unknown): Promise<void> {
		const store = readStore();
		store[key] = value;
		writeStore(store);
		for (const listener of configListeners) {
			try {
				listener(key, value);
			} catch {
				// Isolate subscriber errors
			}
		}
	},
};

export function subscribePluginConfig(listener: ConfigListener): () => void {
	configListeners.add(listener);
	return () => {
		configListeners.delete(listener);
	};
}

// Verified native Steam 2026 ESM CSS module classes (LibraryButton also includes a hash-free structural DOM fallback)
const KNOWN_CLASS_MODULES: Record<string, string>[] = [
	{
		GameListHomeAndSearch: 'OMX-rn-oGME-',
		CollectionsButton: 'YNaQwPd6Wdg-',
	},
	{
		ViewFiltersBar: 'TBGS58hoGt8-',
		Filters: '-yCjeuJalIE-',
	},
];

export function findClassModule(
	predicate: (mod: Record<string, unknown>) => boolean,
): Record<string, string> | undefined {
	for (const mod of KNOWN_CLASS_MODULES) {
		if (predicate(mod)) return mod;
	}
	return undefined;
}

interface NativePopupManager {
	AddPopupCreatedCallback?: (cb: (popup: unknown) => void) => { Unregister?: () => void } | (() => void);
}

export const Millennium = {
	AddWindowCreateHook<T = unknown>(cb: (ctx: T) => void): void {
		const pm = (window as unknown as { g_PopupManager?: NativePopupManager }).g_PopupManager;
		pm?.AddPopupCreatedCallback?.(cb as (popup: unknown) => void);
	},
};

export function definePlugin<T>(factory: () => T): () => T {
	return factory;
}

// Unused in standalone mode (SettingsModal + native SteamSettingsTab replace Millennium's panel)
export function DialogButton() {
	return null;
}
export function Field() {
	return null;
}
export function Toggle() {
	return null;
}

import { STORE_TAG_FREE_TO_PLAY } from './library.ts';
import type { GameEntry, SteamUserCollection } from './types.ts';

export interface SteamAppOverview {
	appid: number;
	display_name?: string;
	app_type?: number;
	visible_in_game_list?: boolean;
	subscribed_to?: boolean;
	owner_account_id?: number;
	third_party_mod?: boolean;
	installed?: boolean;
	minutes_playtime_forever?: number;
	rt_last_time_played?: number;
	review_score?: number;
	review_percentage?: number;
	review_score_without_bombs?: number;
	review_percentage_without_bombs?: number;
	review_score_with_bombs?: number;
	review_percentage_with_bombs?: number;
	store_tag?: number[];
	xbox_controller_support?: number;
	rt_original_release_date?: number;
	rt_steam_release_date?: number;
	size_on_disk?: string | number;
	BIsOwned?: () => boolean;
	BIsBorrowed?: () => boolean;
	BIsModOrShortcut?: () => boolean;
	BIsUnreleased?: () => boolean;
	BHasStoreTag?: (tagId: number) => boolean;
	GetStoreTags?: () => Set<number> | number[] | undefined;
	GetCanonicalReleaseDate?: () => number;
	GetLastTimePlayed?: () => number;
	GetGameID?: () => string;
}

export interface SteamCollection {
	id?: string;
	displayName?: string;
	allApps?: SteamAppOverview[];
	apps?: Map<number, SteamAppOverview> | Set<number>;
}

export interface PopupContext {
	m_strName?: string;
	m_strTitle?: string;
	m_popup?: Window;
}

export interface ReactRoot {
	render(node: React.ReactNode): void;
	unmount(): void;
}

interface SteamClientApi {
	Apps?: {
		RunGame?: (gameId: string, launchOptions: string, eLaunchSource: number, appStartTime: number) => void;
	};
	Installs?: {
		OpenInstallWizard?: (appIds: number[], clientId?: string) => void;
	};
	URL?: {
		ExecuteSteamURL?: (url: string) => void;
	};
	Settings?: {
		GetCurrentLanguage?: () => Promise<string>;
	};
}

interface SteamWindowGlobals {
	appStore?: {
		allApps?: SteamAppOverview[];
		GetCustomVerticalCapsuleURLs?: (app: SteamAppOverview) => string[];
		GetCachedVerticalCapsuleURL?: (app: SteamAppOverview) => string[];
		GetVerticalCapsuleURLForApp?: (app: SteamAppOverview) => string | null;
		GetPregeneratedVerticalCapsuleForApp?: (app: SteamAppOverview) => string | null;
	};
	collectionStore?: {
		GetCollection?: (id: string) => SteamCollection | undefined;
		userCollections?: SteamCollection[];
		BIsSystemCollectionId?: (id: string) => boolean;
	};
	SteamClient?: SteamClientApi;
	g_PopupManager?: {
		GetExistingPopup?: (name: string) => PopupContext | undefined;
		GetPopups?: () => PopupContext[] | Iterable<PopupContext>;
	};
	SP_REACTDOM?: {
		createRoot?: (container: Element) => ReactRoot;
	};
}

function getGlobals(): SteamWindowGlobals {
	return window as unknown as SteamWindowGlobals;
}

function resolveSteamClient(ownerWindow?: Window): SteamClientApi | undefined {
	const winClient = (ownerWindow as unknown as SteamWindowGlobals | undefined)?.SteamClient;
	return winClient ?? getGlobals().SteamClient;
}

function extractCollectionAppIds(col: SteamCollection | undefined): Set<number> {
	const ids = new Set<number>();
	if (!col) return ids;
	if (Array.isArray(col.allApps)) {
		for (const app of col.allApps) ids.add(app.appid);
	} else if (col.apps instanceof Map) {
		for (const id of col.apps.keys()) ids.add(id);
	} else if (col.apps instanceof Set) {
		for (const id of col.apps.values()) ids.add(id);
	}
	return ids;
}

function getHiddenAppIds(): Set<number> {
	return extractCollectionAppIds(getGlobals().collectionStore?.GetCollection?.('hidden'));
}

export function readSteamCollections(): SteamUserCollection[] {
	const store = getGlobals().collectionStore;
	if (!store) return [];

	const seen = new Set<string>();
	const result: SteamUserCollection[] = [];

	// Favorites first if non-empty
	try {
		const fav = store.GetCollection?.('favorite');
		const favIds = extractCollectionAppIds(fav);
		if (favIds.size > 0) {
			seen.add('favorite');
			result.push({
				id: 'favorite',
				name: fav?.displayName || 'Favorites',
				isFavorite: true,
				appIds: favIds,
			});
		}
	} catch {
		// Ignore
	}

	// User-created collections (exclude system collections like hidden/uncategorized)
	try {
		const userCols = store.userCollections ?? [];
		for (const col of userCols) {
			const id = col?.id;
			if (!id || seen.has(id) || id === 'hidden' || id === 'uncategorized') continue;
			if (typeof store.BIsSystemCollectionId === 'function' && store.BIsSystemCollectionId(id)) {
				continue;
			}
			const ids = extractCollectionAppIds(col);
			if (ids.size === 0) continue;
			seen.add(id);
			result.push({
				id,
				name: col.displayName || id,
				isFavorite: false,
				appIds: ids,
			});
		}
	} catch {
		// Ignore
	}

	return result;
}

function buildCoverUrls(app: SteamAppOverview): string[] {
	const store = getGlobals().appStore;
	const urls: string[] = [];
	const push = (val: unknown) => {
		if (typeof val === 'string' && val.length > 0 && !urls.includes(val)) {
			urls.push(val);
		}
	};

	try {
		for (const u of store?.GetCustomVerticalCapsuleURLs?.(app) ?? []) push(u);
	} catch {
		// Ignore custom art lookup failure
	}
	try {
		for (const u of store?.GetCachedVerticalCapsuleURL?.(app) ?? []) push(u);
	} catch {
		// Ignore cached lookup failure
	}
	try {
		push(store?.GetVerticalCapsuleURLForApp?.(app));
	} catch {
		// Ignore vertical capsule failure
	}
	try {
		push(store?.GetPregeneratedVerticalCapsuleForApp?.(app));
	} catch {
		// Ignore pregenerated capsule failure
	}

	return urls;
}

function readStoreTags(app: SteamAppOverview): number[] {
	try {
		const tags = app.GetStoreTags?.();
		if (tags instanceof Set) {
			return Array.from(tags);
		}
		if (Array.isArray(tags)) {
			return tags.map(Number).filter(Number.isFinite);
		}
		if (Array.isArray(app.store_tag)) {
			return app.store_tag.map(Number).filter(Number.isFinite);
		}
	} catch {
		// Ignore
	}
	return [];
}

function hasFreeToPlayTag(app: SteamAppOverview, storeTags: readonly number[]): boolean {
	if (storeTags.includes(STORE_TAG_FREE_TO_PLAY)) return true;
	try {
		if (typeof app.BHasStoreTag === 'function') {
			return Boolean(app.BHasStoreTag(STORE_TAG_FREE_TO_PLAY));
		}
	} catch {
		// Ignore
	}
	return false;
}

function readReleaseYear(app: SteamAppOverview): number | null {
	try {
		const raw =
			(typeof app.GetCanonicalReleaseDate === 'function' ? Number(app.GetCanonicalReleaseDate()) : 0) ||
			Number(app.rt_original_release_date) ||
			Number(app.rt_steam_release_date) ||
			0;
		if (raw >= 31536000 && raw < 4102444800) {
			const year = new Date(raw * 1000).getUTCFullYear();
			if (year >= 1975 && year <= 2099) return year;
		}
	} catch {
		// Ignore
	}
	return null;
}

function readSizeOnDisk(app: SteamAppOverview): number {
	try {
		const val =
			typeof app.size_on_disk === 'number'
				? app.size_on_disk
				: Number.parseFloat(String(app.size_on_disk ?? ''));
		if (Number.isFinite(val) && val > 0) return Math.round(val);
	} catch {
		// Ignore
	}
	return 0;
}

function readReviewData(app: SteamAppOverview): { reviewScore: number; reviewPercentage: number } {
	try {
		const score =
			Number(app.review_score) ||
			Number(app.review_score_without_bombs) ||
			Number(app.review_score_with_bombs) ||
			0;
		const pct =
			Number(app.review_percentage) ||
			Number(app.review_percentage_without_bombs) ||
			Number(app.review_percentage_with_bombs) ||
			0;
		return {
			reviewScore: Math.max(0, Math.min(9, Math.round(score))),
			reviewPercentage: Math.max(0, Math.min(100, Math.round(pct))),
		};
	} catch {
		return { reviewScore: 0, reviewPercentage: 0 };
	}
}

export function readSteamLibraryGames(): GameEntry[] {
	const allApps = getGlobals().appStore?.allApps ?? [];
	const hiddenIds = getHiddenAppIds();
	const result: GameEntry[] = [];

	for (const app of allApps) {
		const isOwned =
			typeof app.BIsOwned === 'function'
				? Boolean(app.BIsOwned())
				: Boolean(app.visible_in_game_list && app.subscribed_to);
		const isBorrowed =
			typeof app.BIsBorrowed === 'function'
				? Boolean(app.BIsBorrowed())
				: isOwned && Boolean(app.owner_account_id);
		const isModOrShortcut =
			typeof app.BIsModOrShortcut === 'function'
				? Boolean(app.BIsModOrShortcut())
				: Boolean(app.third_party_mod) || app.app_type === 1073741824;
		const isUnreleased = typeof app.BIsUnreleased === 'function' ? Boolean(app.BIsUnreleased()) : false;
		const lastPlayed =
			typeof app.GetLastTimePlayed === 'function'
				? Number(app.GetLastTimePlayed()) || 0
				: Number(app.rt_last_time_played) >= 31536000
					? Number(app.rt_last_time_played)
					: 0;
		const gameId =
			typeof app.GetGameID === 'function' ? String(app.GetGameID()) : String(app.appid);
		const { reviewScore, reviewPercentage } = readReviewData(app);
		const storeTags = readStoreTags(app);
		const hasControllerSupport = (Number(app.xbox_controller_support) || 0) > 0;
		const releaseYear = readReleaseYear(app);
		const sizeOnDiskBytes = readSizeOnDisk(app);

		result.push({
			appid: app.appid,
			gameId,
			name: app.display_name || `App ${app.appid}`,
			appType: Number(app.app_type) || 0,
			minutesPlayed: Number(app.minutes_playtime_forever) || 0,
			lastPlayed,
			installed: Boolean(app.installed),
			isOwned,
			isBorrowed,
			isModOrShortcut,
			isHidden: hiddenIds.has(app.appid),
			isUnreleased,
			isFreeToPlay: hasFreeToPlayTag(app, storeTags),
			storeTags,
			hasControllerSupport,
			reviewScore,
			reviewPercentage,
			releaseYear,
			sizeOnDiskBytes,
			coverUrls: buildCoverUrls(app),
		});
	}

	return result;
}

export async function getSteamLanguage(): Promise<string> {
	try {
		return (await getGlobals().SteamClient?.Settings?.GetCurrentLanguage?.()) ?? 'english';
	} catch {
		return 'english';
	}
}

export function executeSteamUrl(url: string, ownerWindow?: Window): boolean {
	const client = resolveSteamClient(ownerWindow);
	if (typeof client?.URL?.ExecuteSteamURL === 'function') {
		try {
			client.URL.ExecuteSteamURL(url);
			return true;
		} catch {
			// Fall through to location/window navigation
		}
	}
	try {
		if (ownerWindow) {
			ownerWindow.location.href = url;
			return true;
		}
		window.open(url);
		return true;
	} catch {
		return false;
	}
}

export function openStorePage(appid: number, ownerWindow?: Window): void {
	executeSteamUrl(`steam://store/${Number(appid)}`, ownerWindow);
}

export function openLibraryPage(appid: number, ownerWindow?: Window): void {
	executeSteamUrl(`steam://nav/games/details/${Number(appid)}`, ownerWindow);
}

export function openExternalReleaseUrl(url: string, ownerWindow?: Window): void {
	if (!url.startsWith('https://github.com/rxen11/steam-roulette/releases/')) return;
	executeSteamUrl(`steam://openurl_external/${url}`, ownerWindow);
}

export function launchOrInstallGame(
	game: Pick<GameEntry, 'appid' | 'gameId' | 'installed'>,
	ownerWindow?: Window,
): void {
	const client = resolveSteamClient(ownerWindow);
	if (game.installed) {
		if (typeof client?.Apps?.RunGame === 'function') {
			try {
				client.Apps.RunGame(game.gameId, '', -1, 500);
				return;
			} catch {
				// Fall through to steam://rungameid
			}
		}
		executeSteamUrl(`steam://rungameid/${Number(game.appid)}`, ownerWindow);
	} else {
		if (typeof client?.Installs?.OpenInstallWizard === 'function') {
			try {
				// Current Steam Desktop Client requires local clientId '0' as the 2nd argument.
				client.Installs.OpenInstallWizard([Number(game.appid)], '0');
				return;
			} catch {
				// Fall through to steam://install
			}
		}
		executeSteamUrl(`steam://install/${Number(game.appid)}`, ownerWindow);
	}
}

export function getExistingMainWindow(): PopupContext | undefined {
	try {
		return getGlobals().g_PopupManager?.GetExistingPopup?.('SP Desktop_uid0');
	} catch {
		return undefined;
	}
}

export function getAllExistingPopups(): PopupContext[] {
	try {
		const raw = getGlobals().g_PopupManager?.GetPopups?.();
		if (!raw) return [];
		return Array.from(raw);
	} catch {
		return [];
	}
}

let fallbackRootFactory: ((container: Element) => ReactRoot) | null = null;

export function setReactRootFactory(factory: (container: Element) => ReactRoot): void {
	fallbackRootFactory = factory;
}

export function mountReactIntoHost(host: Element, node: React.ReactNode): ReactRoot {
	const createRoot = fallbackRootFactory ?? getGlobals().SP_REACTDOM?.createRoot;
	if (!createRoot) {
		throw new Error('React createRoot is unavailable');
	}
	const root = createRoot(host);
	root.render(node);
	return root;
}

export interface WindowControlsCutout {
	width: number;
	height: number;
}

const DEFAULT_WINDOW_CONTROLS_CUTOUT: WindowControlsCutout = { width: 96, height: 32 };

/**
 * Measures the top-right Minimize / Maximize / Close button cluster in Steam's desktop
 * window so our modal backdrop dims and blocks the entire top bar except those 3 controls.
 */
export function measureSteamWindowControlsCutout(doc: Document): WindowControlsCutout {
	const win = doc.defaultView;
	const viewportW = win?.innerWidth ?? 0;
	try {
		const container = doc.querySelector('.title-bar-actions') as HTMLElement | null;
		if (container) {
			const controlButtons = container.querySelectorAll<HTMLElement>(
				'.minimizeButton, .maximizeButton, .restoreButton, .closeButton',
			);
			let minLeft = Infinity;
			let maxBottom = 0;
			let found = 0;
			for (const btn of controlButtons) {
				const r = btn.getBoundingClientRect();
				if (r.width < 12 || r.height < 12 || r.top > 12 || r.bottom > 48) continue;
				minLeft = Math.min(minLeft, r.left);
				maxBottom = Math.max(maxBottom, r.bottom);
				found++;
			}
			if (found > 0 && viewportW > minLeft) {
				return {
					width: Math.max(72, Math.min(180, Math.ceil(viewportW - minLeft))),
					height: Math.max(24, Math.min(48, Math.ceil(maxBottom))),
				};
			}

			const rect = container.getBoundingClientRect();
			if (
				viewportW > rect.left &&
				rect.top <= 6 &&
				rect.width >= 48 &&
				rect.height >= 20 &&
				rect.height <= 48 &&
				rect.right >= viewportW - 16
			) {
				return {
					width: Math.max(72, Math.min(180, Math.ceil(viewportW - rect.left))),
					height: Math.max(24, Math.min(48, Math.ceil(rect.bottom))),
				};
			}
		}
	} catch {
		// Fall back to Steam DesktopUI's default 3 x 32px control strip
	}
	return DEFAULT_WINDOW_CONTROLS_CUTOUT;
}

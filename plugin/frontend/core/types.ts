export type FilterMode = 'unplayed' | 'under2h' | 'stale' | 'all';
export type StaleThreshold = '6m' | '1y';
export type DrawCount = 1 | 3;

export interface RollHistoryEntry {
	appid: number;
	rolledAt: number; // unix seconds
}
export type ReviewTier = 'any' | 'positive' | 'very_positive';
export type GenreId =
	| 'action'
	| 'adventure'
	| 'rpg'
	| 'strategy'
	| 'indie'
	| 'shooter'
	| 'horror'
	| 'coop'
	| 'simulation'
	| 'puzzle'
	| 'roguelike'
	| 'survival'
	| 'open_world'
	| 'controller';
export type LanguagePref = 'auto' | 'ru' | 'en';
export type ResolvedLanguage = 'ru' | 'en';

export interface RouletteSettings {
	filter: FilterMode;
	staleThreshold: StaleThreshold;
	drawCount: DrawCount;
	minReviewTier: ReviewTier;
	genres: GenreId[];
	installedOnly: boolean;
	hotkeyEnabled: boolean;
	hotkey: string;
	lastWinnerAppId: number;
	rollHistory: RollHistoryEntry[];
	collectionId: string;
	excludedAppIds: number[];
	hideLibraryButton: boolean;
	soundEnabled: boolean;
	language: LanguagePref;
	includeFamilySharing: boolean;
	includeHidden: boolean;
	hideFreeToPlay: boolean;
	checkUpdates: boolean;
	dismissedUpdateVersion: string;
}

export const DEFAULT_SETTINGS: RouletteSettings = {
	filter: 'unplayed',
	staleThreshold: '6m',
	drawCount: 1,
	minReviewTier: 'any',
	genres: [],
	installedOnly: false,
	hotkeyEnabled: true,
	hotkey: 'Ctrl+Alt+KeyR',
	lastWinnerAppId: 0,
	rollHistory: [],
	collectionId: '',
	excludedAppIds: [],
	hideLibraryButton: false,
	soundEnabled: true,
	language: 'auto',
	includeFamilySharing: false,
	includeHidden: false,
	hideFreeToPlay: false,
	checkUpdates: true,
	dismissedUpdateVersion: '',
};

export interface SteamUserCollection {
	id: string;
	name: string;
	isFavorite: boolean;
	appIds: Set<number>;
}

export interface GameEntry {
	appid: number;
	gameId: string;
	name: string;
	appType: number;
	minutesPlayed: number;
	lastPlayed: number; // unix seconds, 0 = never
	installed: boolean;
	isOwned: boolean;
	isBorrowed: boolean;
	isModOrShortcut: boolean;
	isHidden: boolean;
	isUnreleased: boolean;
	isFreeToPlay: boolean;
	storeTags: number[];
	hasControllerSupport: boolean;
	reviewScore: number; // 0 = none, 1..4 = negative, 5 = mixed, 6 = mostly positive, 7 = positive, 8 = very positive, 9 = overwhelmingly positive
	reviewPercentage: number; // 0..100
	releaseYear: number | null;
	sizeOnDiskBytes: number;
	coverUrls: string[];
}

export interface LibraryStats {
	totalGames: number;
	unplayedGames: number;
	under2hGames: number;
	staleGames: number;
	filteredCount: number;
}

export interface LibrarySnapshot {
	eligible: GameEntry[];
	pool: GameEntry[];
	stats: LibraryStats;
}

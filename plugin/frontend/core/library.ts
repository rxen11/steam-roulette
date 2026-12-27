import type {
	FilterMode,
	GameEntry,
	GenreFilter,
	LibrarySnapshot,
	ReviewTier,
	RouletteSettings,
} from './types.ts';

export const APP_TYPE_GAME = 1;
export const STORE_TAG_FREE_TO_PLAY = 113;
export const UNDER_2H_MINUTES = 120;

// Official Valve Steam Store Tag IDs (verified via store.steampowered.com/tagdata/populartags/english)
export const GENRE_TAG_IDS: Partial<Record<GenreFilter, number>> = {
	action: 19,
	adventure: 21,
	rpg: 122,
	strategy: 9,
	indie: 492,
	shooter: 1774,
	horror: 1667,
	coop: 1685,
	simulation: 599,
	puzzle: 1664,
	roguelike: 1716,
	survival: 1662,
	open_world: 1695,
};

export const GENRE_FILTERS: readonly GenreFilter[] = [
	'any',
	'action',
	'adventure',
	'rpg',
	'strategy',
	'indie',
	'shooter',
	'horror',
	'coop',
	'simulation',
	'puzzle',
	'roguelike',
	'survival',
	'open_world',
	'controller',
];

// Official Steam CAppOverview review_score enum values:
// 0 = No Review Score, 1..4 = Negative, 5 = Mixed,
// 6 = Mostly Positive (70%+), 7 = Positive (80%+ few reviews),
// 8 = Very Positive (80%+ substantial reviews), 9 = Overwhelmingly Positive (95%+ 500+ reviews)
export const REVIEW_SCORE_POSITIVE = 6;
export const REVIEW_SCORE_VERY_POSITIVE = 8;

export function isNeverLaunched(game: Pick<GameEntry, 'minutesPlayed' | 'lastPlayed'>): boolean {
	return game.minutesPlayed === 0 && game.lastPlayed === 0;
}

export function isUnderTwoHours(game: Pick<GameEntry, 'minutesPlayed'>): boolean {
	return game.minutesPlayed < UNDER_2H_MINUTES;
}

export function meetsReviewTier(game: Pick<GameEntry, 'reviewScore'>, tier: ReviewTier): boolean {
	switch (tier) {
		case 'any':
			return true;
		case 'positive':
			return game.reviewScore >= REVIEW_SCORE_POSITIVE;
		case 'very_positive':
			return game.reviewScore >= REVIEW_SCORE_VERY_POSITIVE;
	}
}

export function matchesGenreFilter(
	game: Pick<GameEntry, 'storeTags' | 'hasControllerSupport'>,
	genre: GenreFilter,
): boolean {
	if (genre === 'any') return true;
	if (genre === 'controller') return Boolean(game.hasControllerSupport);
	const tagId = GENRE_TAG_IDS[genre];
	if (tagId === undefined) return true;
	return Array.isArray(game.storeTags) && game.storeTags.includes(tagId);
}

export type EligibilityOptions = Pick<
	RouletteSettings,
	'includeFamilySharing' | 'includeHidden' | 'hideFreeToPlay'
> & {
	minReviewTier?: ReviewTier;
	genre?: GenreFilter;
	installedOnly?: boolean;
	excludedAppIds?: readonly number[];
	collectionAppIds?: ReadonlySet<number> | null;
};

export function isEligibleGame(
	game: GameEntry,
	opts: EligibilityOptions,
	excludedSet?: ReadonlySet<number>,
): boolean {
	// Strictly games only (exclude DLC=32, Software=2, Tool=4, Demo=8, Video=2048, Soundtrack=8192, Shortcuts)
	if (game.appType !== APP_TYPE_GAME) return false;
	if (game.isModOrShortcut) return false;

	// Never include unreleased / coming-soon entries that cannot be installed or played
	if (game.isUnreleased) return false;

	// Ownership & Family Sharing
	if (!game.isOwned) return false;
	if (game.isBorrowed && !opts.includeFamilySharing) return false;

	// Hidden games excluded by default
	if (game.isHidden && !opts.includeHidden) return false;

	// Optional Free-to-Play filter (Steam Store tag 113)
	if (game.isFreeToPlay && opts.hideFreeToPlay) return false;

	// Optional installed-only filter
	if (opts.installedOnly && !game.installed) return false;

	// Optional personal blacklist ("Never show in roulette")
	if (excludedSet) {
		if (excludedSet.has(game.appid)) return false;
	} else if (opts.excludedAppIds && opts.excludedAppIds.includes(game.appid)) {
		return false;
	}

	// Optional Steam Collection scope
	if (opts.collectionAppIds && !opts.collectionAppIds.has(game.appid)) return false;

	// Optional Steam review quality filter (separates well-reviewed games from giveaway shovelware)
	if (opts.minReviewTier && !meetsReviewTier(game, opts.minReviewTier)) return false;

	// Optional genre / mood tag filter
	if (opts.genre && !matchesGenreFilter(game, opts.genre)) return false;

	return true;
}

export function filterGamesByMode(eligible: readonly GameEntry[], mode: FilterMode): GameEntry[] {
	switch (mode) {
		case 'unplayed':
			return eligible.filter(isNeverLaunched);
		case 'under2h':
			return eligible.filter(isUnderTwoHours);
		case 'all':
			return [...eligible];
	}
}

export function computeGenreCounts(
	allApps: readonly GameEntry[],
	settings: Pick<
		RouletteSettings,
		'filter' | 'includeFamilySharing' | 'includeHidden' | 'hideFreeToPlay'
	> & {
		minReviewTier?: ReviewTier;
		installedOnly?: boolean;
		excludedAppIds?: readonly number[];
	},
	collectionAppIds?: ReadonlySet<number> | null,
): Record<GenreFilter, number> {
	// Evaluate pool across all active filters EXCEPT genre itself so the dropdown shows real counts
	const baseSnap = computeLibrarySnapshot(
		allApps,
		{ ...settings, genre: 'any' },
		collectionAppIds,
	);
	const counts = {} as Record<GenreFilter, number>;
	for (const g of GENRE_FILTERS) {
		counts[g] = g === 'any' ? baseSnap.pool.length : 0;
	}
	for (const game of baseSnap.pool) {
		if (game.hasControllerSupport) counts.controller += 1;
		for (const g of GENRE_FILTERS) {
			const tagId = GENRE_TAG_IDS[g];
			if (tagId !== undefined && game.storeTags.includes(tagId)) {
				counts[g] += 1;
			}
		}
	}
	return counts;
}

export function computeLibrarySnapshot(
	allApps: readonly GameEntry[],
	settings: Pick<
		RouletteSettings,
		'filter' | 'includeFamilySharing' | 'includeHidden' | 'hideFreeToPlay'
	> & {
		minReviewTier?: ReviewTier;
		genre?: GenreFilter;
		installedOnly?: boolean;
		excludedAppIds?: readonly number[];
	},
	collectionAppIds?: ReadonlySet<number> | null,
): LibrarySnapshot {
	const excludedSet =
		settings.excludedAppIds && settings.excludedAppIds.length > 0
			? new Set<number>(settings.excludedAppIds)
			: undefined;

	const opts: EligibilityOptions = {
		includeFamilySharing: settings.includeFamilySharing,
		includeHidden: settings.includeHidden,
		hideFreeToPlay: settings.hideFreeToPlay,
		minReviewTier: settings.minReviewTier ?? 'any',
		genre: settings.genre ?? 'any',
		installedOnly: Boolean(settings.installedOnly),
		collectionAppIds: collectionAppIds ?? null,
	};

	const eligible = allApps.filter((app) => isEligibleGame(app, opts, excludedSet));
	const unplayed = eligible.filter(isNeverLaunched);
	const under2h = eligible.filter(isUnderTwoHours);
	const pool =
		settings.filter === 'unplayed'
			? unplayed
			: settings.filter === 'under2h'
				? under2h
				: [...eligible];

	return {
		eligible,
		pool,
		stats: {
			totalGames: eligible.length,
			unplayedGames: unplayed.length,
			under2hGames: under2h.length,
			filteredCount: pool.length,
		},
	};
}

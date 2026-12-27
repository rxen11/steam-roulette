import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
	APP_TYPE_GAME,
	STALE_THRESHOLD_SECONDS,
	computeGenreCounts,
	computeLibrarySnapshot,
	filterGamesByMode,
	isEligibleGame,
	isNeverLaunched,
	isStaleGame,
	matchesGenres,
	meetsReviewTier,
} from '../frontend/core/library.ts';
import type { GameEntry } from '../frontend/core/types.ts';

function makeGame(overrides: Partial<GameEntry> = {}): GameEntry {
	return {
		appid: 100,
		gameId: '100',
		name: 'Test Game',
		appType: APP_TYPE_GAME,
		minutesPlayed: 0,
		lastPlayed: 0,
		installed: false,
		isOwned: true,
		isBorrowed: false,
		isModOrShortcut: false,
		isHidden: false,
		isUnreleased: false,
		isFreeToPlay: false,
		storeTags: [],
		hasControllerSupport: false,
		reviewScore: 8,
		reviewPercentage: 90,
		releaseYear: 2021,
		sizeOnDiskBytes: 0,
		coverUrls: [],
		...overrides,
	};
}

describe('library filtering and stats', () => {
	it('excludes DLC, software, tools, soundtracks, demos, and non-Steam shortcuts', () => {
		const apps: GameEntry[] = [
			makeGame({ appid: 1, appType: 1 }),
			makeGame({ appid: 2, appType: 2 }),
			makeGame({ appid: 3, appType: 4 }),
			makeGame({ appid: 4, appType: 8 }),
			makeGame({ appid: 5, appType: 32 }),
			makeGame({ appid: 6, appType: 2048 }),
			makeGame({ appid: 7, appType: 8192 }),
			makeGame({ appid: 8, appType: 1073741824, isModOrShortcut: true }),
			makeGame({ appid: 9, appType: 1, isModOrShortcut: true }),
		];

		const snap = computeLibrarySnapshot(apps, {
			filter: 'all',
			includeFamilySharing: false,
			includeHidden: false,
			hideFreeToPlay: false,
		});

		assert.deepEqual(snap.eligible.map((g) => g.appid), [1]);
		assert.equal(snap.stats.totalGames, 1);
	});

	it('excludes family sharing, hidden, and unreleased games by default', () => {
		const apps: GameEntry[] = [
			makeGame({ appid: 10 }),
			makeGame({ appid: 11, isBorrowed: true }),
			makeGame({ appid: 12, isHidden: true }),
			makeGame({ appid: 13, isUnreleased: true }),
			makeGame({ appid: 14, isOwned: false }),
		];

		const defaultSnap = computeLibrarySnapshot(apps, {
			filter: 'unplayed',
			includeFamilySharing: false,
			includeHidden: false,
			hideFreeToPlay: false,
		});
		assert.deepEqual(defaultSnap.eligible.map((g) => g.appid), [10]);

		const withFamilyAndHidden = computeLibrarySnapshot(apps, {
			filter: 'unplayed',
			includeFamilySharing: true,
			includeHidden: true,
			hideFreeToPlay: false,
		});
		assert.deepEqual(withFamilyAndHidden.eligible.map((g) => g.appid), [10, 11, 12]);
	});

	it('supports optional hideFreeToPlay toggle', () => {
		const apps: GameEntry[] = [
			makeGame({ appid: 20, isFreeToPlay: false }),
			makeGame({ appid: 21, isFreeToPlay: true }),
		];

		const keepF2p = computeLibrarySnapshot(apps, {
			filter: 'all',
			includeFamilySharing: false,
			includeHidden: false,
			hideFreeToPlay: false,
		});
		assert.equal(keepF2p.stats.totalGames, 2);

		const hideF2p = computeLibrarySnapshot(apps, {
			filter: 'all',
			includeFamilySharing: false,
			includeHidden: false,
			hideFreeToPlay: true,
		});
		assert.deepEqual(hideF2p.eligible.map((g) => g.appid), [20]);
		assert.equal(hideF2p.stats.totalGames, 1);
	});

	it('filters out low-rated / unrated giveaway shovelware via minReviewTier, personal blacklist, and collection scope', () => {
		const apps: GameEntry[] = [
			makeGame({ appid: 1, reviewScore: 0, reviewPercentage: 0 }), // no reviews (shovelware)
			makeGame({ appid: 2, reviewScore: 4, reviewPercentage: 32 }), // mostly negative
			makeGame({ appid: 3, reviewScore: 5, reviewPercentage: 58 }), // mixed
			makeGame({ appid: 4, reviewScore: 6, reviewPercentage: 74 }), // mostly positive
			makeGame({ appid: 5, reviewScore: 8, reviewPercentage: 88 }), // very positive
			makeGame({ appid: 6, reviewScore: 9, reviewPercentage: 97 }), // overwhelmingly positive
		];

		assert.equal(meetsReviewTier(apps[0], 'positive'), false);
		assert.equal(meetsReviewTier(apps[3], 'positive'), true);
		assert.equal(meetsReviewTier(apps[3], 'very_positive'), false);
		assert.equal(meetsReviewTier(apps[4], 'very_positive'), true);

		const positiveSnap = computeLibrarySnapshot(apps, {
			filter: 'all',
			includeFamilySharing: false,
			includeHidden: false,
			hideFreeToPlay: false,
			minReviewTier: 'positive',
		});
		assert.deepEqual(positiveSnap.eligible.map((g) => g.appid), [4, 5, 6]);

		const veryPosSnap = computeLibrarySnapshot(apps, {
			filter: 'all',
			includeFamilySharing: false,
			includeHidden: false,
			hideFreeToPlay: false,
			minReviewTier: 'very_positive',
			excludedAppIds: [5],
		});
		assert.deepEqual(veryPosSnap.eligible.map((g) => g.appid), [6]);

		const colSnap = computeLibrarySnapshot(
			apps,
			{
				filter: 'all',
				includeFamilySharing: false,
				includeHidden: false,
				hideFreeToPlay: false,
				minReviewTier: 'any',
			},
			new Set([3, 6]),
		);
		assert.deepEqual(colSnap.eligible.map((g) => g.appid), [3, 6]);
	});

	it('distinguishes never launched vs <1 min launched vs <2h vs >=2h accurately', () => {
		const neverPlayed = makeGame({ appid: 1, minutesPlayed: 0, lastPlayed: 0 });
		const launchedBrief = makeGame({ appid: 2, minutesPlayed: 0, lastPlayed: 1700000000 });
		const under2h = makeGame({ appid: 3, minutesPlayed: 119, lastPlayed: 1700000000 });
		const exact2h = makeGame({ appid: 4, minutesPlayed: 120, lastPlayed: 1700000000 });
		const playedLots = makeGame({ appid: 5, minutesPlayed: 600, lastPlayed: 1700000000 });
		const list = [neverPlayed, launchedBrief, under2h, exact2h, playedLots];

		assert.equal(isNeverLaunched(neverPlayed), true);
		assert.equal(isNeverLaunched(launchedBrief), false);

		assert.deepEqual(filterGamesByMode(list, 'unplayed').map((g) => g.appid), [1]);
		assert.deepEqual(filterGamesByMode(list, 'under2h').map((g) => g.appid), [1, 2, 3]);
		assert.deepEqual(filterGamesByMode(list, 'all').map((g) => g.appid), [1, 2, 3, 4, 5]);

		const snap = computeLibrarySnapshot(list, {
			filter: 'under2h',
			includeFamilySharing: false,
			includeHidden: false,
			hideFreeToPlay: false,
		});
		assert.equal(snap.stats.totalGames, 5);
		assert.equal(snap.stats.unplayedGames, 1);
		assert.equal(snap.stats.under2hGames, 3);
		assert.equal(snap.stats.filteredCount, 3);
		assert.equal(
			isEligibleGame(neverPlayed, {
				includeFamilySharing: false,
				includeHidden: false,
				hideFreeToPlay: false,
			}),
			true,
		);
	});

	it('filters by installedOnly, multi-select Steam genre tags, and controller support', () => {
		const apps: GameEntry[] = [
			makeGame({ appid: 101, installed: true, storeTags: [19, 1774], hasControllerSupport: true }), // Action + Shooter + Controller
			makeGame({ appid: 102, installed: false, storeTags: [122, 492], hasControllerSupport: false }), // RPG + Indie
			makeGame({ appid: 103, installed: true, storeTags: [1667, 1685], hasControllerSupport: false }), // Horror + Co-op
			makeGame({ appid: 104, installed: true, minutesPlayed: 300, lastPlayed: 1700000000, storeTags: [19] }), // Action, played 5h
			makeGame({ appid: 105, installed: false, storeTags: [19, 122], hasControllerSupport: true }), // Action + RPG + Controller
		];

		assert.equal(matchesGenres(apps[0], ['shooter']), true);
		assert.equal(matchesGenres(apps[0], ['rpg']), false);
		assert.equal(matchesGenres(apps[0], ['controller']), true);
		assert.equal(matchesGenres(apps[1], ['controller']), false);
		assert.equal(matchesGenres(apps[0], ['action', 'rpg']), true);

		const installedSnap = computeLibrarySnapshot(apps, {
			filter: 'unplayed',
			includeFamilySharing: false,
			includeHidden: false,
			hideFreeToPlay: false,
			installedOnly: true,
		});
		assert.deepEqual(installedSnap.pool.map((g) => g.appid), [101, 103]);

		// Multi-select genres: Horror + RPG -> 102, 103, 105
		const multiSnap = computeLibrarySnapshot(apps, {
			filter: 'unplayed',
			includeFamilySharing: false,
			includeHidden: false,
			hideFreeToPlay: false,
			genres: ['horror', 'rpg'],
		});
		assert.deepEqual(multiSnap.pool.map((g) => g.appid), [102, 103, 105]);

		const counts = computeGenreCounts(apps, {
			filter: 'unplayed',
			includeFamilySharing: false,
			includeHidden: false,
			hideFreeToPlay: false,
			installedOnly: true,
		});
		assert.equal(counts.action, 1);
		assert.equal(counts.shooter, 1);
		assert.equal(counts.horror, 1);
		assert.equal(counts.coop, 1);
		assert.equal(counts.controller, 1);
		assert.equal(counts.rpg, 0);
	});

	it('filters stale ("haven\'t played in a while") games using explicit current timestamp', () => {
		const nowSec = 1_800_000_000;
		const sixM = STALE_THRESHOLD_SECONDS['6m'];
		const oneY = STALE_THRESHOLD_SECONDS['1y'];

		const neverPlayed = makeGame({ appid: 1, lastPlayed: 0 });
		const recent = makeGame({ appid: 2, lastPlayed: nowSec - sixM + 60, minutesPlayed: 100 });
		const exact6m = makeGame({ appid: 3, lastPlayed: nowSec - sixM, minutesPlayed: 120 });
		const almost1y = makeGame({ appid: 4, lastPlayed: nowSec - oneY + 1, minutesPlayed: 500 });
		const exact1y = makeGame({ appid: 5, lastPlayed: nowSec - oneY, minutesPlayed: 300 });
		const futureTs = makeGame({ appid: 6, lastPlayed: nowSec + 3600, minutesPlayed: 10 });
		const list = [neverPlayed, recent, exact6m, almost1y, exact1y, futureTs];

		assert.equal(isStaleGame(neverPlayed, '6m', nowSec), false);
		assert.equal(isStaleGame(neverPlayed, '1y', nowSec), false);
		assert.equal(isStaleGame(recent, '6m', nowSec), false);
		assert.equal(isStaleGame(exact6m, '6m', nowSec), true);
		assert.equal(isStaleGame(exact6m, '1y', nowSec), false);
		assert.equal(isStaleGame(almost1y, '1y', nowSec), false);
		assert.equal(isStaleGame(exact1y, '1y', nowSec), true);
		assert.equal(isStaleGame(futureTs, '6m', nowSec), false);

		assert.deepEqual(
			filterGamesByMode(list, 'stale', '6m', nowSec).map((g) => g.appid),
			[3, 4, 5],
		);
		assert.deepEqual(
			filterGamesByMode(list, 'stale', '1y', nowSec).map((g) => g.appid),
			[5],
		);

		const snap6m = computeLibrarySnapshot(
			list,
			{
				filter: 'stale',
				staleThreshold: '6m',
				includeFamilySharing: false,
				includeHidden: false,
				hideFreeToPlay: false,
			},
			null,
			nowSec,
		);
		assert.deepEqual(snap6m.pool.map((g) => g.appid), [3, 4, 5]);
		assert.equal(snap6m.stats.staleGames, 3);
		assert.equal(snap6m.stats.filteredCount, 3);

		const snap1y = computeLibrarySnapshot(
			list,
			{
				filter: 'stale',
				staleThreshold: '1y',
				includeFamilySharing: false,
				includeHidden: false,
				hideFreeToPlay: false,
			},
			null,
			nowSec,
		);
		assert.deepEqual(snap1y.pool.map((g) => g.appid), [5]);
		assert.equal(snap1y.stats.staleGames, 1);
		assert.equal(snap1y.stats.filteredCount, 1);
	});
});

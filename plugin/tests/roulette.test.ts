import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
	TAPE_LENGTH,
	TRIPLE_SPIN_DURATIONS_MS,
	TRIPLE_TAPE_LENGTHS,
	TRIPLE_WINNER_INDICES,
	WINNER_INDEX,
	buildPreviewTape,
	buildRestoredPlan,
	buildSpinPlan,
	buildTriplePreviewReels,
	buildTripleSpinPlans,
	cardIndexUnderPointer,
	computeDomTargetScrollPx,
	computeTargetScrollPx,
	evaluateSpinBezier,
	pickDistinctWinners,
} from '../frontend/core/roulette.ts';
import type { GameEntry } from '../frontend/core/types.ts';

function makePool(count: number): GameEntry[] {
	return Array.from({ length: count }, (_, idx) => ({
		appid: 1000 + idx,
		gameId: String(1000 + idx),
		name: `Game ${idx}`,
		appType: 1,
		minutesPlayed: 0,
		lastPlayed: 0,
		installed: idx % 2 === 0,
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
		releaseYear: 2020,
		sizeOnDiskBytes: idx % 2 === 0 ? 15_032_385_536 : 0,
		coverUrls: [],
	}));
}

function seededRng(seed: number): () => number {
	let s = seed >>> 0;
	return () => {
		s = (Math.imul(1664525, s) + 1013904223) >>> 0;
		return s / 0x100000000;
	};
}

describe('roulette tape and physics', () => {
	it('returns null when pool is empty', () => {
		assert.equal(buildSpinPlan([], null, seededRng(1)), null);
		assert.deepEqual(buildPreviewTape([], 10, seededRng(1)), []);
	});

	it('handles a 1-game pool gracefully without infinite loops', () => {
		const pool = makePool(1);
		const plan = buildSpinPlan(pool, pool[0].appid, seededRng(42));
		assert.ok(plan);
		assert.equal(plan.items.length, TAPE_LENGTH);
		assert.equal(plan.winner.appid, pool[0].appid);
		assert.equal(plan.items[WINNER_INDEX].appid, pool[0].appid);
	});

	it('avoids repeating the immediate previous winner when pool has >= 2 games', () => {
		const pool = makePool(2);
		for (let seed = 1; seed <= 25; seed++) {
			const plan = buildSpinPlan(pool, pool[0].appid, seededRng(seed));
			assert.ok(plan);
			assert.equal(plan.winner.appid, pool[1].appid);
		}
	});

	it('produces zero duplicate covers in the idle preview tape when pool has >= 12 games', () => {
		const pool = makePool(16);
		const preview = buildPreviewTape(pool, 12, seededRng(7));
		assert.equal(preview.length, 12);
		assert.equal(new Set(preview.map((g) => g.appid)).size, 12);
	});

	it('avoids adjacent duplicate cards on the tape for multi-game pools', () => {
		const pool = makePool(8);
		const plan = buildSpinPlan(pool, null, seededRng(99));
		assert.ok(plan);
		assert.equal(plan.items.length, TAPE_LENGTH);
		assert.equal(plan.items[WINNER_INDEX].appid, plan.winner.appid);
		for (let i = 1; i < plan.items.length; i++) {
			assert.notEqual(plan.items[i].appid, plan.items[i - 1].appid);
		}
	});

	it('bezier curve is monotonic from 0 to 1 and DOM scroll strictly lands inside winning card even with custom borders', () => {
		assert.equal(evaluateSpinBezier(0), 0);
		assert.equal(evaluateSpinBezier(1), 1);
		let prev = 0;
		for (let step = 1; step <= 100; step++) {
			const val = evaluateSpinBezier(step / 100);
			assert.ok(val >= prev, `expected monotonic increase at step ${step}`);
			prev = val;
		}

		const cardWidth = 136;
		const cardGap = 12;
		const viewportWidth = 776;
		for (const jitter of [-0.2, -0.1, 0, 0.1, 0.2]) {
			const targetPx = computeTargetScrollPx(WINNER_INDEX, cardWidth, cardGap, viewportWidth, jitter);
			const landedIndex = cardIndexUnderPointer(targetPx, cardWidth, cardGap, viewportWidth);
			assert.equal(landedIndex, WINNER_INDEX);
		}

		const themeCardWidth = 138;
		const winnerOffsetLeft = WINNER_INDEX * (themeCardWidth + cardGap);
		for (const jitter of [-0.2, 0, 0.2]) {
			const targetPx = computeDomTargetScrollPx(winnerOffsetLeft, themeCardWidth, viewportWidth, jitter);
			const pointerInTrack = targetPx + viewportWidth / 2;
			assert.ok(
				pointerInTrack >= winnerOffsetLeft + themeCardWidth * 0.2 &&
					pointerInTrack <= winnerOffsetLeft + themeCardWidth * 0.8,
				`pointer ${pointerInTrack} should stay well inside [${winnerOffsetLeft}, ${winnerOffsetLeft + themeCardWidth}]`,
			);
		}
	});

	it('builds a restored tape centered cleanly on the previously rolled winner', () => {
		const pool = makePool(6);
		const winner = pool[3];
		const restored = buildRestoredPlan(pool, winner, seededRng(11));
		assert.equal(restored.winner.appid, winner.appid);
		assert.equal(restored.items[restored.winnerIndex].appid, winner.appid);
		assert.equal(restored.landingJitter, 0);
		assert.ok(restored.items.length >= 11);

		// Also works for a single-game pool
		const singleRestored = buildRestoredPlan([winner], winner, seededRng(11));
		assert.equal(singleRestored.items[singleRestored.winnerIndex].appid, winner.appid);
	});

	it('picks up to 3 distinct games and handles pools of 0, 1, 2, or duplicate appids', () => {
		assert.deepEqual(pickDistinctWinners([], 3, null, seededRng(1)), []);

		const one = makePool(1);
		assert.deepEqual(pickDistinctWinners(one, 3, one[0].appid, seededRng(1)).map((g) => g.appid), [1000]);

		const two = makePool(2);
		const pickedTwo = pickDistinctWinners(two, 3, two[0].appid, seededRng(2));
		assert.equal(pickedTwo.length, 2);
		assert.equal(new Set(pickedTwo.map((g) => g.appid)).size, 2);

		// Duplicate entries in pool must never produce duplicate cards
		const dupes = [two[0], two[0], two[1], two[1]];
		const pickedDupes = pickDistinctWinners(dupes, 3, null, seededRng(3));
		assert.equal(pickedDupes.length, 2);
		assert.equal(new Set(pickedDupes.map((g) => g.appid)).size, 2);

		const ten = makePool(10);
		for (let seed = 1; seed <= 20; seed++) {
			const pickedThree = pickDistinctWinners(ten, 3, ten[0].appid, seededRng(seed));
			assert.equal(pickedThree.length, 3);
			assert.equal(new Set(pickedThree.map((g) => g.appid)).size, 3);
			assert.ok(!pickedThree.some((g) => g.appid === ten[0].appid));
		}

		const plan = buildSpinPlan(ten, null, seededRng(5), ten[7]);
		assert.ok(plan);
		assert.equal(plan.winner.appid, ten[7].appid);
		assert.equal(plan.items[WINNER_INDEX].appid, ten[7].appid);
	});

	it('builds synchronized vertical triple-reel plans and distinct idle previews', () => {
		assert.deepEqual(buildTripleSpinPlans([], [], seededRng(1)), []);
		assert.deepEqual(buildTriplePreviewReels([], 3, seededRng(1)), []);

		const pool = makePool(12);
		const winners = pickDistinctWinners(pool, 3, null, seededRng(17));
		const plans = buildTripleSpinPlans(pool, winners, seededRng(19));
		assert.equal(plans.length, 3);
		assert.equal(new Set(plans.map((p) => p.winner.appid)).size, 3);

		for (let r = 0; r < 3; r++) {
			assert.equal(plans[r].items.length, TRIPLE_TAPE_LENGTHS[r]);
			assert.equal(plans[r].winnerIndex, TRIPLE_WINNER_INDICES[r]);
			assert.equal(plans[r].durationMs, TRIPLE_SPIN_DURATIONS_MS[r]);
			assert.equal(plans[r].items[plans[r].winnerIndex].appid, winners[r].appid);
			// Ensure peeking neighbors exist above and below the winner
			assert.ok(plans[r].winnerIndex >= 2);
			assert.ok(plans[r].items.length - plans[r].winnerIndex >= 3);
			for (let i = 1; i < plans[r].items.length; i++) {
				assert.notEqual(plans[r].items[i].appid, plans[r].items[i - 1].appid);
			}
		}
		assert.equal(plans[0].items.length, plans[1].items.length);
		assert.equal(plans[1].items.length, plans[2].items.length);
		assert.equal(plans[0].winnerIndex, plans[1].winnerIndex);
		assert.equal(plans[1].winnerIndex, plans[2].winnerIndex);
		assert.equal(plans[0].durationMs, plans[1].durationMs);
		assert.equal(plans[1].durationMs, plans[2].durationMs);

		const previews = buildTriplePreviewReels(pool, 3, seededRng(23));
		assert.equal(previews.length, 3);
		assert.equal(new Set(previews.map((p) => p.winner.appid)).size, 3);
		for (const pr of previews) {
			assert.equal(pr.items.length, 5);
			assert.equal(pr.items[pr.winnerIndex].appid, pr.winner.appid);
		}

		const small = makePool(2);
		const smallPreviews = buildTriplePreviewReels(small, 3, seededRng(29));
		assert.equal(smallPreviews.length, 2);
		assert.equal(new Set(smallPreviews.map((p) => p.winner.appid)).size, 2);
	});
});

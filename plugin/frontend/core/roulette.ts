import type { GameEntry } from './types.ts';

export const TAPE_LENGTH = 44;
export const WINNER_INDEX = 34;
export const SPIN_DURATION_MS = 4600;
export const SPIN_EASING_CSS = 'cubic-bezier(0.08, 0.88, 0.14, 1)';

export const TRIPLE_WINNER_INDICES = [24, 24, 24] as const;
export const TRIPLE_TAPE_LENGTHS = [30, 30, 30] as const;
export const TRIPLE_SPIN_DURATIONS_MS = [4000, 4000, 4000] as const;

export interface ReelPlan {
	items: GameEntry[];
	winner: GameEntry;
	winnerIndex: number;
	durationMs: number;
}

export interface TapePlan {
	items: GameEntry[];
	winner: GameEntry;
	winnerIndex: number;
	/** Relative offset inside the winning card: [-0.20, +0.20] of card width (keeps pointer squarely inside card) */
	landingJitter: number;
}

export type RngFn = () => number;

function pickRandomIndex(length: number, rng: RngFn): number {
	return Math.min(length - 1, Math.floor(rng() * length));
}

/**
 * Picks a game without immediately repeating the last winner (when >= 2 games exist).
 */
export function pickWinner(
	pool: readonly GameEntry[],
	lastWinnerId: number | null,
	rng: RngFn = Math.random,
): GameEntry | null {
	if (pool.length === 0) return null;
	if (pool.length === 1) return pool[0];

	const candidates =
		lastWinnerId !== null ? pool.filter((g) => g.appid !== lastWinnerId) : pool;
	const source = candidates.length > 0 ? candidates : pool;
	return source[pickRandomIndex(source.length, rng)];
}

/**
 * Picks up to `count` distinct games from `pool`.
 * Avoids repeating `lastWinnerId` when enough unique games exist to fill the draw.
 */
export function pickDistinctWinners(
	pool: readonly GameEntry[],
	count: number,
	lastWinnerId: number | null = null,
	rng: RngFn = Math.random,
): GameEntry[] {
	if (pool.length === 0 || count <= 0) return [];

	const seen = new Set<number>();
	const unique: GameEntry[] = [];
	for (const game of pool) {
		if (!seen.has(game.appid)) {
			seen.add(game.appid);
			unique.push(game);
		}
	}

	const target = Math.min(Math.floor(count), unique.length);
	if (target <= 0) return [];
	if (target === 1) {
		const single = pickWinner(unique, lastWinnerId, rng);
		return single ? [single] : [];
	}

	const withoutLast =
		lastWinnerId !== null ? unique.filter((g) => g.appid !== lastWinnerId) : unique;
	const source = withoutLast.length >= target ? [...withoutLast] : [...unique];

	for (let i = source.length - 1; i > 0; i--) {
		const j = pickRandomIndex(i + 1, rng);
		const tmp = source[i];
		source[i] = source[j];
		source[j] = tmp;
	}
	return source.slice(0, target);
}

/**
 * Builds the horizontal roulette cover tape with the winning game pinned at WINNER_INDEX.
 * Avoids repeating adjacent covers (and recent cards when pool size permits).
 */
export function buildSpinPlan(
	pool: readonly GameEntry[],
	lastWinnerId: number | null = null,
	rng: RngFn = Math.random,
	forcedWinner?: GameEntry,
): TapePlan | null {
	const winner = forcedWinner ?? pickWinner(pool, lastWinnerId, rng);
	if (!winner) return null;

	const items: GameEntry[] = new Array(TAPE_LENGTH);
	const recentWindow = Math.min(4, Math.max(1, pool.length - 1));

	for (let i = 0; i < TAPE_LENGTH; i++) {
		if (i === WINNER_INDEX) {
			items[i] = winner;
			continue;
		}

		const forbidden = new Set<number>();
		for (let back = 1; back <= recentWindow && i - back >= 0; back++) {
			forbidden.add(items[i - back].appid);
		}
		if (pool.length >= 3 && Math.abs(i - WINNER_INDEX) <= 2) {
			forbidden.add(winner.appid);
		}

		let chosen = pool[pickRandomIndex(pool.length, rng)];
		for (let attempt = 0; attempt < 16 && forbidden.has(chosen.appid); attempt++) {
			chosen = pool[pickRandomIndex(pool.length, rng)];
		}
		items[i] = chosen;
	}

	// Safe organic jitter: stays well inside [30%..70%] of the winning card width
	const landingJitter = (rng() - 0.5) * 0.4;

	return {
		items,
		winner,
		winnerIndex: WINNER_INDEX,
		landingJitter,
	};
}

/**
 * Builds a compact static tape centered on a previously rolled winner so reopening
 * the modal restores the exact result state without re-running the spin animation.
 */
export function buildRestoredPlan(
	pool: readonly GameEntry[],
	winner: GameEntry,
	rng: RngFn = Math.random,
): TapePlan {
	const total = 13;
	const winnerIndex = 6;
	const others = pool.filter((g) => g.appid !== winner.appid);
	const items: GameEntry[] = new Array(total);

	for (let i = 0; i < total; i++) {
		if (i === winnerIndex) {
			items[i] = winner;
			continue;
		}
		if (others.length === 0) {
			items[i] = winner;
			continue;
		}
		let chosen = others[pickRandomIndex(others.length, rng)];
		for (let attempt = 0; attempt < 8 && i > 0 && items[i - 1]?.appid === chosen.appid; attempt++) {
			chosen = others[pickRandomIndex(others.length, rng)];
		}
		items[i] = chosen;
	}

	return {
		items,
		winner,
		winnerIndex,
		landingJitter: 0,
	};
}

/**
 * Builds a clean idle preview strip without duplicate visible covers whenever pool size allows.
 */
export function buildPreviewTape(
	pool: readonly GameEntry[],
	count = 12,
	rng: RngFn = Math.random,
): GameEntry[] {
	if (pool.length === 0) return [];
	if (pool.length >= count) {
		const copy = [...pool];
		for (let i = copy.length - 1; i > 0; i--) {
			const j = pickRandomIndex(i + 1, rng);
			const tmp = copy[i];
			copy[i] = copy[j];
			copy[j] = tmp;
		}
		return copy.slice(0, count);
	}

	const items: GameEntry[] = [];
	for (let i = 0; i < count; i++) {
		let chosen = pool[i % pool.length];
		if (pool.length > 1 && items.length > 0 && chosen.appid === items[items.length - 1].appid) {
			chosen = pool[(i + 1) % pool.length];
		}
		items.push(chosen);
	}
	return items;
}

/**
 * Evaluates cubic-bezier(0.08, 0.88, 0.14, 1) at progress t in [0, 1].
 * Matches SPIN_EASING_CSS so audio tick timing aligns with the GPU-composited Web Animation.
 */
export function evaluateSpinBezier(t: number): number {
	const xTarget = Math.max(0, Math.min(1, t));
	if (xTarget <= 0) return 0;
	if (xTarget >= 1) return 1;

	const x1 = 0.08;
	const y1 = 0.88;
	const x2 = 0.14;
	const y2 = 1.0;

	const sampleX = (u: number) => 3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u;
	const sampleY = (u: number) => 3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u;

	let lo = 0;
	let hi = 1;
	for (let i = 0; i < 14; i++) {
		const mid = (lo + hi) * 0.5;
		if (sampleX(mid) < xTarget) lo = mid;
		else hi = mid;
	}
	return sampleY((lo + hi) * 0.5);
}

/**
 * Computes exact scroll offset from card geometry so the center marker lands inside winnerIndex.
 */
export function computeTargetScrollPx(
	winnerIndex: number,
	cardWidth: number,
	cardGap: number,
	viewportWidth: number,
	landingJitter = 0,
): number {
	const stride = cardWidth + cardGap;
	const clampedJitter = Math.max(-0.22, Math.min(0.22, landingJitter));
	const winnerCenter = winnerIndex * stride + cardWidth * (0.5 + clampedJitter);
	return Math.max(0, winnerCenter - viewportWidth / 2);
}

/**
 * Computes exact scroll offset directly from a measured DOM card element's offsetLeft & offsetWidth.
 * Immune to CSS border/box-sizing or Steam theme overrides.
 */
export function computeDomTargetScrollPx(
	winnerOffsetLeft: number,
	winnerWidth: number,
	viewportWidth: number,
	landingJitter = 0,
): number {
	const clampedJitter = Math.max(-0.22, Math.min(0.22, landingJitter));
	const winnerCenter = winnerOffsetLeft + winnerWidth * (0.5 + clampedJitter);
	return Math.max(0, winnerCenter - viewportWidth / 2);
}

/**
 * Returns the card index currently sitting under the center pointer marker.
 */
export function cardIndexUnderPointer(
	scrollPx: number,
	cardWidth: number,
	cardGap: number,
	viewportWidth: number,
): number {
	const stride = cardWidth + cardGap;
	const pointerInTrack = scrollPx + viewportWidth / 2;
	return Math.max(0, Math.floor(pointerInTrack / stride));
}

/**
 * Builds 1..3 synchronized vertical slot-reel plans for triple-draw mode.
 * All reels share identical length, speed, easing, and stop timing.
 */
export function buildTripleSpinPlans(
	pool: readonly GameEntry[],
	winners: readonly GameEntry[],
	rng: RngFn = Math.random,
): ReelPlan[] {
	if (pool.length === 0 || winners.length === 0) return [];
	const reelCount = Math.min(winners.length, 3);
	const plans: ReelPlan[] = [];

	for (let r = 0; r < reelCount; r++) {
		const winner = winners[r];
		const winnerIndex = TRIPLE_WINNER_INDICES[r];
		const total = TRIPLE_TAPE_LENGTHS[r];
		const durationMs = TRIPLE_SPIN_DURATIONS_MS[r];
		const items: GameEntry[] = new Array(total);
		const recentWindow = Math.min(3, Math.max(1, pool.length - 1));

		for (let i = 0; i < total; i++) {
			if (i === winnerIndex) {
				items[i] = winner;
				continue;
			}
			const forbidden = new Set<number>();
			for (let back = 1; back <= recentWindow && i - back >= 0; back++) {
				forbidden.add(items[i - back].appid);
			}
			if (pool.length >= 3 && Math.abs(i - winnerIndex) <= 1) {
				forbidden.add(winner.appid);
			}
			let chosen = pool[pickRandomIndex(pool.length, rng)];
			for (let attempt = 0; attempt < 16 && forbidden.has(chosen.appid); attempt++) {
				chosen = pool[pickRandomIndex(pool.length, rng)];
			}
			items[i] = chosen;
		}

		plans.push({
			items,
			winner,
			winnerIndex,
			durationMs,
		});
	}

	return plans;
}

/**
 * Builds compact static preview reels for idle state in 3-game mode.
 * Center cards are distinct across reels whenever pool size permits.
 */
export function buildTriplePreviewReels(
	pool: readonly GameEntry[],
	desiredCount = 3,
	rng: RngFn = Math.random,
): ReelPlan[] {
	if (pool.length === 0 || desiredCount <= 0) return [];
	const centers = pickDistinctWinners(pool, Math.min(desiredCount, 3), null, rng);
	const total = 5;
	const winnerIndex = 2;

	return centers.map((center, r) => {
		const others = pool.filter((g) => g.appid !== center.appid);
		const items: GameEntry[] = new Array(total);
		for (let i = 0; i < total; i++) {
			if (i === winnerIndex) {
				items[i] = center;
				continue;
			}
			if (others.length === 0) {
				items[i] = center;
				continue;
			}
			let chosen = others[pickRandomIndex(others.length, rng)];
			for (let attempt = 0; attempt < 8 && i > 0 && items[i - 1]?.appid === chosen.appid; attempt++) {
				chosen = others[pickRandomIndex(others.length, rng)];
			}
			items[i] = chosen;
		}
		return {
			items,
			winner: center,
			winnerIndex,
			durationMs: TRIPLE_SPIN_DURATIONS_MS[r] ?? TRIPLE_SPIN_DURATIONS_MS[0],
		};
	});
}

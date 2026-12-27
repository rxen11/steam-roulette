import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
	MAX_ROLL_HISTORY,
	appendRollHistory,
	formatRollDate,
	parseRollHistory,
	wasLaunchedAfterRoll,
} from '../frontend/core/history.ts';

describe('roll history tracking', () => {
	it('prepends new entries newest-first and caps at 50', () => {
		let history = parseRollHistory([]);
		for (let i = 1; i <= MAX_ROLL_HISTORY + 12; i++) {
			history = appendRollHistory(history, 1000 + i, 1_700_000_000 + i);
		}
		assert.equal(history.length, MAX_ROLL_HISTORY);
		assert.equal(history[0].appid, 1000 + MAX_ROLL_HISTORY + 12);
		assert.equal(history[MAX_ROLL_HISTORY - 1].appid, 1000 + 13);
		assert.ok(history[0].rolledAt > history[1].rolledAt);
	});

	it('parses JSON strings and drops malformed/corrupted entries safely', () => {
		assert.deepEqual(parseRollHistory('not json'), []);
		assert.deepEqual(parseRollHistory(42), []);
		assert.deepEqual(parseRollHistory(null), []);

		const parsed = parseRollHistory(
			JSON.stringify([
				{ appid: 10, rolledAt: 100 },
				{ appid: -5, rolledAt: 200 },
				{ appid: 20.5, rolledAt: 300 },
				{ appid: 30, rolledAt: 0 },
				{ appid: 40, rolledAt: 500 },
				'bad',
				null,
			]),
		);
		assert.deepEqual(parsed, [
			{ appid: 40, rolledAt: 500 },
			{ appid: 10, rolledAt: 100 },
		]);
	});

	it('ignores invalid appid or timestamp when appending', () => {
		const initial = [{ appid: 10, rolledAt: 1000 }];
		assert.deepEqual(appendRollHistory(initial, 0, 2000), initial);
		assert.deepEqual(appendRollHistory(initial, -1, 2000), initial);
		assert.deepEqual(appendRollHistory(initial, 20, 0), initial);
	});

	it('marks game as launched after roll only when lastPlayed >= rolledAt', () => {
		const entry = { appid: 10, rolledAt: 1_700_000_500 };
		assert.equal(wasLaunchedAfterRoll(undefined, entry), false);
		assert.equal(wasLaunchedAfterRoll({ lastPlayed: 0 }, entry), false);
		assert.equal(wasLaunchedAfterRoll({ lastPlayed: 1_700_000_499 }, entry), false);
		assert.equal(wasLaunchedAfterRoll({ lastPlayed: 1_700_000_500 }, entry), true);
		assert.equal(wasLaunchedAfterRoll({ lastPlayed: 1_700_000_999 }, entry), true);
	});

	it('formats valid dates in RU and EN and returns dash for invalid timestamps', () => {
		assert.equal(formatRollDate(0, 'ru'), '—');
		assert.ok(formatRollDate(1_700_000_000, 'en').includes('2023'));
		assert.ok(formatRollDate(1_700_000_000, 'ru').includes('2023'));
	});
});

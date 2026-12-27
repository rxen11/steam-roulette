import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { sanitizeSettings } from '../frontend/core/sanitize.ts';
import { DEFAULT_SETTINGS } from '../frontend/core/types.ts';

describe('settings sanitization', () => {
	it('returns safe defaults for null, undefined, or non-object input', () => {
		assert.deepEqual(sanitizeSettings(null), DEFAULT_SETTINGS);
		assert.deepEqual(sanitizeSettings(undefined), DEFAULT_SETTINGS);
		assert.deepEqual(sanitizeSettings('broken' as unknown as Record<string, unknown>), DEFAULT_SETTINGS);
	});

	it('validates stale filter mode and threshold with safe fallback', () => {
		const valid = sanitizeSettings({ filter: 'stale', staleThreshold: '1y' });
		assert.equal(valid.filter, 'stale');
		assert.equal(valid.staleThreshold, '1y');

		const invalid = sanitizeSettings({ filter: 'bogus', staleThreshold: '99y' });
		assert.equal(invalid.filter, DEFAULT_SETTINGS.filter);
		assert.equal(invalid.staleThreshold, DEFAULT_SETTINGS.staleThreshold);
	});

	it('keeps backwards compatibility with old settings missing new fields', () => {
		const legacy = sanitizeSettings({
			filter: 'under2h',
			genre: 'horror',
			soundEnabled: false,
		});
		assert.equal(legacy.filter, 'under2h');
		assert.equal(legacy.staleThreshold, '6m');
		assert.equal(legacy.drawCount, 1);
		assert.deepEqual(legacy.genres, ['horror']);
		assert.equal(legacy.soundEnabled, false);
	});

	it('sanitizes drawCount strictly to 1 or 3', () => {
		assert.equal(sanitizeSettings({ drawCount: 3 }).drawCount, 3);
		assert.equal(sanitizeSettings({ drawCount: '3' }).drawCount, 3);
		assert.equal(sanitizeSettings({ drawCount: 1 }).drawCount, 1);
		assert.equal(sanitizeSettings({ drawCount: 2 }).drawCount, 1);
		assert.equal(sanitizeSettings({ drawCount: 99 }).drawCount, 1);
		assert.equal(sanitizeSettings({ drawCount: 'invalid' }).drawCount, 1);
	});

	it('sanitizes rollHistory array or JSON string and drops bad entries', () => {
		const res = sanitizeSettings({
			rollHistory: [
				{ appid: 500, rolledAt: 1_700_000_200 },
				{ appid: -1, rolledAt: 1_700_000_300 },
				{ appid: 600, rolledAt: 1_700_000_100 },
			],
		});
		assert.deepEqual(res.rollHistory, [
			{ appid: 500, rolledAt: 1_700_000_200 },
			{ appid: 600, rolledAt: 1_700_000_100 },
		]);
		assert.deepEqual(sanitizeSettings({ rollHistory: 'corrupted' }).rollHistory, []);
	});

	it('sanitizes checkUpdates and dismissedUpdateVersion safely', () => {
		const res = sanitizeSettings({
			checkUpdates: false,
			dismissedUpdateVersion: 'v2.3.0',
		});
		assert.equal(res.checkUpdates, false);
		assert.equal(res.dismissedUpdateVersion, '2.3.0');

		const fallback = sanitizeSettings({
			checkUpdates: 'yes',
			dismissedUpdateVersion: 'invalid-tag',
		});
		assert.equal(fallback.checkUpdates, true);
		assert.equal(fallback.dismissedUpdateVersion, '');
	});
});

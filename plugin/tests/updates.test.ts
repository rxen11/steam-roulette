import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
	LATEST_RELEASE_API_URL,
	LATEST_RELEASE_PAGE_URL,
	checkForAvailableUpdate,
	isNewerVersion,
	normalizeVersionString,
	parseLatestReleasePayload,
	parseStableSemver,
	shouldShowUpdatePrompt,
} from '../frontend/core/updates.ts';

describe('update checker', () => {
	it('parses only stable X.Y.Z versions and rejects prereleases or garbage', () => {
		assert.deepEqual(parseStableSemver('v2.2.0'), [2, 2, 0]);
		assert.deepEqual(parseStableSemver(' 2.10.3 '), [2, 10, 3]);
		assert.equal(parseStableSemver('v2.2.0-alpha.1'), null);
		assert.equal(parseStableSemver('v2.2.0-beta.2'), null);
		assert.equal(parseStableSemver('2.2'), null);
		assert.equal(parseStableSemver('latest'), null);
		assert.equal(normalizeVersionString('v2.3.4'), '2.3.4');
		assert.equal(normalizeVersionString('bad'), '');
	});

	it('compares semver triples accurately', () => {
		assert.equal(isNewerVersion('v2.2.0', '2.1.1'), true);
		assert.equal(isNewerVersion('3.0.0', '2.9.9'), true);
		assert.equal(isNewerVersion('2.1.2', '2.1.1'), true);
		assert.equal(isNewerVersion('2.1.1', '2.1.1'), false);
		assert.equal(isNewerVersion('2.0.9', '2.1.1'), false);
		assert.equal(isNewerVersion('v2.2.0-alpha.1', '2.1.1'), false);
	});

	it('validates GitHub release payloads and guards release URLs', () => {
		assert.equal(
			parseLatestReleasePayload({ tag_name: 'v2.2.0', draft: true, prerelease: false }, '2.1.1'),
			null,
		);
		assert.equal(
			parseLatestReleasePayload({ tag_name: 'v2.2.0', draft: false, prerelease: true }, '2.1.1'),
			null,
		);
		assert.equal(
			parseLatestReleasePayload({ tag_name: 'v2.1.1', html_url: 'https://github.com/rxen11/steam-roulette/releases/tag/v2.1.1' }, '2.1.1'),
			null,
		);

		const ok = parseLatestReleasePayload(
			{
				tag_name: 'v2.3.0',
				html_url: 'https://github.com/rxen11/steam-roulette/releases/tag/v2.3.0',
			},
			'2.2.0',
		);
		assert.deepEqual(ok, {
			version: '2.3.0',
			url: 'https://github.com/rxen11/steam-roulette/releases/tag/v2.3.0',
		});

		const untrusted = parseLatestReleasePayload(
			{
				tag_name: 'v2.3.0',
				html_url: 'https://evil.example/payload.exe',
			},
			'2.2.0',
		);
		assert.deepEqual(untrusted, {
			version: '2.3.0',
			url: LATEST_RELEASE_PAGE_URL,
		});
	});

	it('respects checkUpdates toggle and dismissedUpdateVersion', () => {
		const update = { version: '2.3.0', url: LATEST_RELEASE_PAGE_URL };
		assert.equal(shouldShowUpdatePrompt(update, { checkUpdates: true, dismissedUpdateVersion: '' }), true);
		assert.equal(shouldShowUpdatePrompt(update, { checkUpdates: false, dismissedUpdateVersion: '' }), false);
		assert.equal(shouldShowUpdatePrompt(update, { checkUpdates: true, dismissedUpdateVersion: '2.3.0' }), false);
		assert.equal(shouldShowUpdatePrompt(update, { checkUpdates: true, dismissedUpdateVersion: '2.2.0' }), true);
		assert.equal(shouldShowUpdatePrompt(null, { checkUpdates: true, dismissedUpdateVersion: '' }), false);
	});

	it('performs anonymous GET request without credentials and handles failures quietly', async () => {
		let seenUrl = '';
		let seenCredentials = '';
		const found = await checkForAvailableUpdate('2.1.1', async (url, init) => {
			seenUrl = url;
			seenCredentials = init?.credentials ?? '';
			return {
				ok: true,
				json: async () => ({
					tag_name: 'v2.2.0',
					html_url: 'https://github.com/rxen11/steam-roulette/releases/tag/v2.2.0',
				}),
			};
		});
		assert.equal(seenUrl, LATEST_RELEASE_API_URL);
		assert.equal(seenCredentials, 'omit');
		assert.deepEqual(found, {
			version: '2.2.0',
			url: 'https://github.com/rxen11/steam-roulette/releases/tag/v2.2.0',
		});

		assert.equal(
			await checkForAvailableUpdate('2.1.1', async () => ({ ok: false, json: async () => ({}) })),
			null,
		);
		assert.equal(
			await checkForAvailableUpdate('2.1.1', async () => {
				throw new Error('offline');
			}),
			null,
		);
	});
});

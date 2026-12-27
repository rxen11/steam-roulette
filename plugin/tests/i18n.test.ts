import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
	formatSelectedGenres,
	getFilterLabel,
	getGenreLabel,
	getStaleThresholdLabel,
	getStrings,
	pluralRuGames,
	resolveLanguage,
} from '../frontend/core/i18n.ts';

describe('i18n localization', () => {
	it('resolves language from preference and Steam client language', () => {
		assert.equal(resolveLanguage('auto', 'russian'), 'ru');
		assert.equal(resolveLanguage('auto', 'english'), 'en');
		assert.equal(resolveLanguage('auto', 'german'), 'en');
		assert.equal(resolveLanguage('ru', 'english'), 'ru');
		assert.equal(resolveLanguage('en', 'russian'), 'en');
	});

	it('formats Russian and English stats line and Russian pluralization', () => {
		const ru = getStrings('ru');
		const en = getStrings('en');

		assert.equal(ru.statsSummary(154, 76), 'Из 154 игр ты не запустил 76');
		assert.equal(en.statsSummary(154, 76), "Out of 154 games, you haven't launched 76");

		assert.equal(pluralRuGames(1), 'игра');
		assert.equal(pluralRuGames(2), 'игры');
		assert.equal(pluralRuGames(4), 'игры');
		assert.equal(pluralRuGames(5), 'игр');
		assert.equal(pluralRuGames(11), 'игр');
		assert.equal(pluralRuGames(21), 'игра');
		assert.equal(pluralRuGames(104), 'игры');
	});

	it('formats playtime cleanly in both languages', () => {
		const ru = getStrings('ru');
		const en = getStrings('en');

		assert.equal(ru.formatPlaytime(0), 'Ни разу не запускалась');
		assert.equal(ru.formatPlaytime(45), '45 мин в игре');
		assert.equal(ru.formatPlaytime(90), '1.5 ч в игре');

		assert.equal(en.formatPlaytime(0), 'Never launched');
		assert.equal(en.formatPlaytime(45), '45 min played');
		assert.equal(en.formatPlaytime(90), '1.5 hrs played');
	});

	it('formats Steam review badges in Russian and English', () => {
		const ru = getStrings('ru');
		const en = getStrings('en');

		assert.equal(ru.formatReviewLabel(0, 0), null);
		assert.equal(ru.formatReviewLabel(8, 92), '92% · Очень положит.');
		assert.equal(en.formatReviewLabel(9, 97), '97% · Overwhelmingly Positive');
	});

	it('provides genre labels, installed toggle, and library button in both languages', () => {
		const ru = getStrings('ru');
		const en = getStrings('en');

		assert.equal(formatSelectedGenres([], ru), 'Любой');
		assert.equal(formatSelectedGenres(['horror'], ru), 'Хоррор');
		assert.equal(formatSelectedGenres(['action', 'rpg', 'coop'], ru), 'Экшен +2');
		assert.equal(getGenreLabel('horror', ru), 'Хоррор');
		assert.equal(getGenreLabel('controller', en), 'Controller');
		assert.equal(formatSelectedGenres(['rpg', 'controller'], en), 'RPG +1');
		assert.equal(ru.libraryButton, 'Библиотека');
		assert.equal(en.libraryButton, 'Library');
		assert.equal(ru.installedOnlyToggle, 'Установленные');
		assert.equal(en.installedOnlyToggle, 'Installed');

		assert.equal(ru.formatDiskSize(0), null);
		assert.equal(ru.formatDiskSize(512 * 1024), '< 1 МБ');
		assert.equal(ru.formatDiskSize(850 * 1024 * 1024), '850 МБ');
		assert.equal(ru.formatDiskSize(Math.round(14.2 * 1024 * 1024 * 1024)), '14.2 ГБ');
		assert.equal(en.formatDiskSize(Math.round(14.2 * 1024 * 1024 * 1024)), '14.2 GB');
		assert.equal(en.formatDiskSize(Math.round(125 * 1024 * 1024 * 1024)), '125 GB');
	});

	it('provides stale filter labels in RU and EN', () => {
		const ru = getStrings('ru');
		const en = getStrings('en');
		assert.equal(getFilterLabel('stale', ru), 'Давно не играл');
		assert.equal(getFilterLabel('stale', en), 'Long unplayed');
		assert.equal(getStaleThresholdLabel('6m', ru), '6 месяцев');
		assert.equal(getStaleThresholdLabel('1y', en), '1 year');
		assert.equal(ru.drawCount1, '1 игра');
		assert.equal(ru.drawCount3, '3 игры');
		assert.equal(en.drawCount1, '1 game');
		assert.equal(en.drawCount3, '3 games');
	});
});

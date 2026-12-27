import type {
	FilterMode,
	GenreId,
	LanguagePref,
	ResolvedLanguage,
	ReviewTier,
	StaleThreshold,
} from './types.ts';

export interface Strings {
	pluginTitle: string;
	buttonTooltip: string;
	statsSummary: (totalGames: number, unplayedGames: number) => string;
	filterUnplayed: string;
	filterUnder2h: string;
	filterStale: string;
	filterAll: string;
	stale6m: string;
	stale1y: string;
	stale6mShort: string;
	stale1yShort: string;
	staleThresholdLabel: string;
	drawCountLabel: string;
	drawCount1: string;
	drawCount3: string;
	drawCountTooltip: string;
	pickHint: (count: number) => string;
	chooseGameButton: string;
	emptyStaleTitle: string;
	emptyStaleDesc: string;
	switchToStale6m: string;
	genreLabel: string;
	genreAny: string;
	genreClear: string;
	genres: Record<GenreId, string>;
	installedOnlyToggle: string;
	installedOnlyTooltip: string;
	reviewTierLabel: string;
	reviewAny: string;
	reviewAnyDesc: string;
	reviewPositive: string;
	reviewPositiveDesc: string;
	reviewVeryPositive: string;
	reviewVeryPositiveDesc: string;
	spinButton: string;
	spinningButton: string;
	spinAgainButton: string;
	playButton: string;
	installButton: string;
	libraryButton: string;
	libraryTooltip: string;
	storeButton: string;
	storeTooltip: string;
	excludeButtonTooltip: string;
	installedBadge: string;
	notInstalledBadge: string;
	familyBadge: string;
	neverPlayedLabel: string;
	formatPlaytime: (minutes: number) => string;
	formatReviewLabel: (score: number, percentage: number) => string | null;
	formatDiskSize: (bytes: number) => string | null;
	idleHint: string;
	emptyUnplayedTitle: string;
	emptyUnplayedDesc: string;
	emptyFilterTitle: string;
	emptyFilterDesc: string;
	switchToUnder2h: string;
	switchToAll: string;
	resetReviewFilter: string;
	resetGenreFilter: string;
	resetInstalledFilter: string;
	resetAllFilters: string;
	resetAllFiltersTooltip: string;
	soundOnTooltip: string;
	soundOffTooltip: string;
	historyTooltip: string;
	historyTitle: string;
	historyClearButton: string;
	historyBackButton: string;
	historyEmptyTitle: string;
	historyEmptyDesc: string;
	historyPlayedAfterBadge: string;
	filtersToggleTooltip: string;
	closeTooltip: string;
	collectionLabel: string;
	collectionAll: string;
	collectionFavorites: string;
	excludedSummary: (count: number) => string;
	excludedReset: string;
	settingsTitle: string;
	settingsSubtitle: string;
	settingShowButtonLabel: string;
	settingShowButtonDesc: string;
	settingHotkeyLabel: string;
	settingHotkeyDesc: string;
	settingHotkeyPressPrompt: string;
	settingHotkeyChangeTooltip: string;
	settingHotkeyResetTooltip: string;
	settingInstalledOnlyLabel: string;
	settingInstalledOnlyDesc: string;
	settingOpenNowLabel: string;
	settingOpenNowDesc: string;
	settingOpenNowBtn: string;
	settingReviewLabel: string;
	settingReviewDesc: string;
	settingExcludedLabel: string;
	settingExcludedDesc: (count: number) => string;
	settingExcludedEmpty: string;
	settingFamilyLabel: string;
	settingFamilyDesc: string;
	settingHiddenLabel: string;
	settingHiddenDesc: string;
	settingHideF2pLabel: string;
	settingHideF2pDesc: string;
	settingSoundLabel: string;
	settingSoundDesc: string;
	settingLangLabel: string;
	settingLangDesc: string;
	settingCheckUpdatesLabel: string;
	settingCheckUpdatesDesc: string;
	updateAvailableTitle: string;
	updateAvailableVersions: (current: string, latest: string) => string;
	updateAvailableDesc: string;
	updateNowButton: string;
	updateLaterButton: string;
	langAuto: string;
	langRu: string;
	langEn: string;
	poolCount: (count: number) => string;
	loadingLibrary: string;
}

export function resolveLanguage(pref: LanguagePref, steamLanguage: string | null | undefined): ResolvedLanguage {
	if (pref === 'ru' || pref === 'en') return pref;
	const norm = (steamLanguage ?? '').trim().toLowerCase();
	if (norm === 'russian' || norm.startsWith('ru')) return 'ru';
	return 'en';
}

export function pluralRuGames(n: number): string {
	const abs = Math.abs(n) % 100;
	const last = abs % 10;
	if (abs >= 11 && abs <= 19) return 'игр';
	if (last === 1) return 'игра';
	if (last >= 2 && last <= 4) return 'игры';
	return 'игр';
}

function formatReviewRu(score: number, percentage: number): string | null {
	if (score <= 0) return null;
	const labels: Record<number, string> = {
		9: 'Крайне положит.',
		8: 'Очень положит.',
		7: 'Положительные',
		6: 'В основном положит.',
		5: 'Смешанные',
		4: 'В основном отриц.',
		3: 'Отрицательные',
		2: 'Очень отриц.',
		1: 'Крайне отриц.',
	};
	const label = labels[score];
	if (!label) return null;
	return percentage > 0 ? `${percentage}% · ${label}` : label;
}

function formatReviewEn(score: number, percentage: number): string | null {
	if (score <= 0) return null;
	const labels: Record<number, string> = {
		9: 'Overwhelmingly Positive',
		8: 'Very Positive',
		7: 'Positive',
		6: 'Mostly Positive',
		5: 'Mixed',
		4: 'Mostly Negative',
		3: 'Negative',
		2: 'Very Negative',
		1: 'Overwhelmingly Negative',
	};
	const label = labels[score];
	if (!label) return null;
	return percentage > 0 ? `${percentage}% · ${label}` : label;
}

function formatDiskSizeRu(bytes: number): string | null {
	if (!Number.isFinite(bytes) || bytes <= 0) return null;
	const mb = bytes / (1024 * 1024);
	if (mb < 1) return '< 1 МБ';
	if (mb < 1024) return `${Math.round(mb)} МБ`;
	const gb = mb / 1024;
	return `${gb >= 100 ? Math.round(gb) : gb.toFixed(1)} ГБ`;
}

function formatDiskSizeEn(bytes: number): string | null {
	if (!Number.isFinite(bytes) || bytes <= 0) return null;
	const mb = bytes / (1024 * 1024);
	if (mb < 1) return '< 1 MB';
	if (mb < 1024) return `${Math.round(mb)} MB`;
	const gb = mb / 1024;
	return `${gb >= 100 ? Math.round(gb) : gb.toFixed(1)} GB`;
}

const RU: Strings = {
	pluginTitle: 'Steam Roulette',
	buttonTooltip: 'Steam Roulette (Ctrl+Alt+R)',
	statsSummary: (total, unplayed) => `Из ${total} игр ты не запустил ${unplayed}`,
	filterUnplayed: 'Ни разу',
	filterUnder2h: '< 2 часов',
	filterStale: 'Давно не играл',
	filterAll: 'Все игры',
	stale6m: '6 месяцев',
	stale1y: '1 год',
	stale6mShort: '6 мес.',
	stale1yShort: '1 год',
	staleThresholdLabel: 'Не запускал больше:',
	drawCountLabel: 'Выпадает:',
	drawCount1: '1 игра',
	drawCount3: '3 игры',
	drawCountTooltip: 'Выпадает 1 игра или 3 разных на выбор',
	pickHint: (count) =>
		count === 1
			? 'Нашлась только одна подходящая игра — нажми, чтобы выбрать её'
			: count === 2
				? 'Выбери одну из двух подходящих игр'
				: 'Выбери одну из трёх выпавших игр',
	chooseGameButton: 'Выбрать',
	emptyStaleTitle: 'Нет давно забытых игр',
	emptyStaleDesc: 'Попробуй порог «6 месяцев», другой режим или ослабь активные фильтры.',
	switchToStale6m: 'Порог: 6 месяцев',
	genreLabel: 'Жанры',
	genreAny: 'Любой',
	genreClear: 'Очистить',
	genres: {
		action: 'Экшен',
		adventure: 'Приключения',
		rpg: 'RPG',
		strategy: 'Стратегии',
		indie: 'Инди',
		shooter: 'Шутеры',
		horror: 'Хоррор',
		coop: 'Кооператив',
		simulation: 'Симуляторы',
		puzzle: 'Головоломки',
		roguelike: 'Рогалики',
		survival: 'Выживание',
		open_world: 'Открытый мир',
		controller: 'С геймпадом',
	},
	installedOnlyToggle: 'Установленные',
	installedOnlyTooltip: 'Показывать только установленные на ПК игры',
	reviewTierLabel: 'Отзывы',
	reviewAny: 'Любые',
	reviewAnyDesc: 'Все игры независимо от рейтинга',
	reviewPositive: 'Положит.+',
	reviewPositiveDesc: 'От 70%+, без смешанных и игр без рейтинга',
	reviewVeryPositive: 'Очень положит.+',
	reviewVeryPositiveDesc: 'От 80%+ и много отзывов — отсекает шлак с раздач',
	spinButton: 'Крутить',
	spinningButton: 'Крутим...',
	spinAgainButton: 'Ещё раз',
	playButton: 'Играть',
	installButton: 'Установить',
	libraryButton: 'Библиотека',
	libraryTooltip: 'Открыть страницу игры в библиотеке Steam',
	storeButton: 'Магазин',
	storeTooltip: 'Открыть страницу игры в магазине Steam',
	excludeButtonTooltip: 'Исключить игру из рулетки (больше не показывать)',
	installedBadge: 'Установлена',
	notInstalledBadge: 'Не установлена',
	familyBadge: 'Семейный доступ',
	neverPlayedLabel: 'Ни разу не запускалась',
	formatPlaytime: (minutes) => {
		if (minutes <= 0) return 'Ни разу не запускалась';
		if (minutes < 60) return `${minutes} мин в игре`;
		const hrs = (minutes / 60).toFixed(minutes < 600 ? 1 : 0);
		return `${hrs} ч в игре`;
	},
	formatReviewLabel: formatReviewRu,
	formatDiskSize: formatDiskSizeRu,
	idleHint: 'Нажми «Крутить» или Пробел',
	emptyUnplayedTitle: 'Нет подходящих несыгранных игр',
	emptyUnplayedDesc: 'Попробуй переключиться на «< 2 часов», «Все игры» или ослабить активные фильтры.',
	emptyFilterTitle: 'Подходящих игр не нашлось',
	emptyFilterDesc: 'Попробуй другой фильтр, сбрось жанр/отзывы или проверь настройки источников.',
	switchToUnder2h: 'Показать < 2 часов',
	switchToAll: 'Показать все игры',
	resetReviewFilter: 'Любые отзывы',
	resetGenreFilter: 'Любой жанр',
	resetInstalledFilter: 'Не только установленные',
	resetAllFilters: 'Сбросить',
	resetAllFiltersTooltip: 'Сбросить все активные фильтры',
	soundOnTooltip: 'Щелчки включены (нажми, чтобы выключить)',
	soundOffTooltip: 'Щелчки выключены (нажми, чтобы включить)',
	historyTooltip: 'История выпадений',
	historyTitle: 'История выпадений',
	historyClearButton: 'Очистить историю',
	historyBackButton: 'Назад',
	historyEmptyTitle: 'История пока пуста',
	historyEmptyDesc: 'После прокрутки здесь появятся последние выпавшие игры (до 50 записей).',
	historyPlayedAfterBadge: 'Запускал после выпадения',
	filtersToggleTooltip: 'Источники и исключения',
	closeTooltip: 'Закрыть (Esc)',
	collectionLabel: 'Коллекция',
	collectionAll: 'Вся библиотека',
	collectionFavorites: 'Избранное',
	excludedSummary: (n) => `Исключено: ${n}`,
	excludedReset: 'Сбросить',
	settingsTitle: 'Steam Roulette',
	settingsSubtitle: 'Рулетка по несыгранным играм вашей библиотеки Steam (работает локально, без API-ключей и отправки данных).',
	settingShowButtonLabel: 'Кнопка в библиотеке Steam',
	settingShowButtonDesc: 'Показывать иконку рулетки рядом с кнопкой «Коллекции» в шапке библиотеки',
	settingHotkeyLabel: 'Горячая клавиша',
	settingHotkeyDesc: 'Открывать и закрывать Steam Roulette из любого раздела Steam (нажми на клавишу, чтобы поменять)',
	settingHotkeyPressPrompt: 'Нажмите клавишу...',
	settingHotkeyChangeTooltip: 'Нажмите, чтобы задать свою клавишу (например, F8 или Ctrl+Alt+G)',
	settingHotkeyResetTooltip: 'Сбросить на Ctrl+Alt+R',
	settingInstalledOnlyLabel: 'Только установленные игры',
	settingInstalledOnlyDesc: 'Крутить только уже скачанные игры, чтобы запустить без ожидания загрузки',
	settingOpenNowLabel: 'Запуск рулетки',
	settingOpenNowDesc: 'Открыть окно Steam Roulette прямо сейчас (удобно, если кнопка в библиотеке скрыта)',
	settingOpenNowBtn: 'Открыть рулетку',
	settingReviewLabel: 'Фильтр по отзывам Steam',
	settingReviewDesc: 'Отсекает мусорные игры с раздач по локальному рейтингу отзывов Steam',
	settingExcludedLabel: 'Исключённые из рулетки игры',
	settingExcludedDesc: (n) => `В чёрном списке рулетки сейчас ${n} ${pluralRuGames(n)}`,
	settingExcludedEmpty: 'Список исключённых игр пуст',
	settingFamilyLabel: 'Включать семейный доступ',
	settingFamilyDesc: 'Добавлять игры из семейной библиотеки Steam (по умолчанию выключено)',
	settingHiddenLabel: 'Включать скрытые игры',
	settingHiddenDesc: 'Показывать игры из раздела «Скрытые» (по умолчанию выключено)',
	settingHideF2pLabel: 'Скрывать бесплатные (F2P)',
	settingHideF2pDesc: 'Исключать игры с тегом Steam «Бесплатная игра»',
	settingSoundLabel: 'Тихие щелчки рулетки',
	settingSoundDesc: 'Мягкий звук при прохождении обложек через центр',
	settingLangLabel: 'Язык интерфейса',
	settingLangDesc: 'Автоматически по языку Steam или вручную (RU / EN)',
	settingCheckUpdatesLabel: 'Проверять обновления',
	settingCheckUpdatesDesc: 'Один анонимный запрос к GitHub Releases при запуске Steam (без отправки данных)',
	updateAvailableTitle: 'Доступно обновление Steam Roulette',
	updateAvailableVersions: (current, latest) => `Установлена v${current} → доступна v${latest}`,
	updateAvailableDesc: 'Вышла новая версия рулетки. Нажми «Обновить», чтобы открыть страницу загрузки на GitHub.',
	updateNowButton: 'Обновить',
	updateLaterButton: 'Попозже',
	langAuto: 'Авто (Steam)',
	langRu: 'Русский',
	langEn: 'English',
	poolCount: (n) => `${n} ${pluralRuGames(n)}`,
	loadingLibrary: 'Загружаем библиотеку Steam...',
};

const EN: Strings = {
	pluginTitle: 'Steam Roulette',
	buttonTooltip: 'Steam Roulette (Ctrl+Alt+R)',
	statsSummary: (total, unplayed) => `Out of ${total} games, you haven't launched ${unplayed}`,
	filterUnplayed: 'Never played',
	filterUnder2h: '< 2 hours',
	filterStale: 'Long unplayed',
	filterAll: 'All games',
	stale6m: '6 months',
	stale1y: '1 year',
	stale6mShort: '6m',
	stale1yShort: '1y',
	staleThresholdLabel: 'Not played for:',
	drawCountLabel: 'Draw:',
	drawCount1: '1 game',
	drawCount3: '3 games',
	drawCountTooltip: 'Roll 1 game or pick from 3 distinct games',
	pickHint: (count) =>
		count === 1
			? 'Only one matching game found — click it to select'
			: count === 2
				? 'Pick one of the two matching games'
				: 'Pick one of the three rolled games',
	chooseGameButton: 'Pick',
	emptyStaleTitle: 'No long-unplayed games',
	emptyStaleDesc: 'Try switching the threshold to 6 months, picking another mode, or relaxing filters.',
	switchToStale6m: 'Use 6 months',
	genreLabel: 'Genres',
	genreAny: 'Any',
	genreClear: 'Clear',
	genres: {
		action: 'Action',
		adventure: 'Adventure',
		rpg: 'RPG',
		strategy: 'Strategy',
		indie: 'Indie',
		shooter: 'Shooter',
		horror: 'Horror',
		coop: 'Co-op',
		simulation: 'Simulation',
		puzzle: 'Puzzle',
		roguelike: 'Roguelike',
		survival: 'Survival',
		open_world: 'Open World',
		controller: 'Controller',
	},
	installedOnlyToggle: 'Installed',
	installedOnlyTooltip: 'Show only games currently installed on this PC',
	reviewTierLabel: 'Reviews',
	reviewAny: 'Any',
	reviewAnyDesc: 'Include all games regardless of rating',
	reviewPositive: 'Positive+',
	reviewPositiveDesc: '70%+ positive, skips unrated and mixed titles',
	reviewVeryPositive: 'Very Positive+',
	reviewVeryPositiveDesc: '80%+ with enough reviews — filters giveaway junk',
	spinButton: 'Spin',
	spinningButton: 'Spinning...',
	spinAgainButton: 'Spin again',
	playButton: 'Play',
	installButton: 'Install',
	libraryButton: 'Library',
	libraryTooltip: 'Open game page in your Steam Library',
	storeButton: 'Store',
	storeTooltip: 'Open game page in Steam Store',
	excludeButtonTooltip: 'Exclude from roulette (never show again)',
	installedBadge: 'Installed',
	notInstalledBadge: 'Not installed',
	familyBadge: 'Family Sharing',
	neverPlayedLabel: 'Never launched',
	formatPlaytime: (minutes) => {
		if (minutes <= 0) return 'Never launched';
		if (minutes < 60) return `${minutes} min played`;
		const hrs = (minutes / 60).toFixed(minutes < 600 ? 1 : 0);
		return `${hrs} hrs played`;
	},
	formatReviewLabel: formatReviewEn,
	formatDiskSize: formatDiskSizeEn,
	idleHint: 'Press Spin or Space',
	emptyUnplayedTitle: 'No matching unplayed games',
	emptyUnplayedDesc: 'Try switching to "< 2 hours", "All games", or relaxing active filters.',
	emptyFilterTitle: 'No matching games',
	emptyFilterDesc: 'Try another filter, reset genre/reviews, or adjust library sources.',
	switchToUnder2h: 'Show < 2 hours',
	switchToAll: 'Show all games',
	resetReviewFilter: 'Any reviews',
	resetGenreFilter: 'Any genre',
	resetInstalledFilter: 'Include not installed',
	resetAllFilters: 'Reset',
	resetAllFiltersTooltip: 'Reset all active filters',
	soundOnTooltip: 'Click sounds on (click to mute)',
	soundOffTooltip: 'Click sounds muted (click to enable)',
	historyTooltip: 'Roll history',
	historyTitle: 'Roll history',
	historyClearButton: 'Clear history',
	historyBackButton: 'Back',
	historyEmptyTitle: 'No rolls yet',
	historyEmptyDesc: 'Games you roll will appear here (up to 50 most recent entries).',
	historyPlayedAfterBadge: 'Played after roll',
	filtersToggleTooltip: 'Sources & exclusions',
	closeTooltip: 'Close (Esc)',
	collectionLabel: 'Collection',
	collectionAll: 'Entire library',
	collectionFavorites: 'Favorites',
	excludedSummary: (n) => `Excluded: ${n}`,
	excludedReset: 'Reset',
	settingsTitle: 'Steam Roulette',
	settingsSubtitle: 'Unplayed game roulette for your Steam Library (100% local — no API keys, no servers, no telemetry).',
	settingShowButtonLabel: 'Library sidebar button',
	settingShowButtonDesc: 'Show the roulette icon next to Collections in the Steam Library sidebar',
	settingHotkeyLabel: 'Global hotkey',
	settingHotkeyDesc: 'Open or close Steam Roulette from anywhere inside Steam (click keycap to rebind)',
	settingHotkeyPressPrompt: 'Press keys...',
	settingHotkeyChangeTooltip: 'Click to set a custom shortcut (e.g. F8 or Ctrl+Alt+G)',
	settingHotkeyResetTooltip: 'Reset to Ctrl+Alt+R',
	settingInstalledOnlyLabel: 'Installed games only',
	settingInstalledOnlyDesc: 'Roll only games already downloaded on this PC so you can jump in right away',
	settingOpenNowLabel: 'Launch roulette',
	settingOpenNowDesc: 'Open the Steam Roulette window right now (handy if the sidebar button is hidden)',
	settingOpenNowBtn: 'Open Roulette',
	settingReviewLabel: 'Steam review filter',
	settingReviewDesc: 'Filter out unrated or poorly reviewed giveaway games using local Steam review scores',
	settingExcludedLabel: 'Excluded games blacklist',
	settingExcludedDesc: (n) => (n === 1 ? '1 game excluded from roulette' : `${n} games excluded from roulette`),
	settingExcludedEmpty: 'No excluded games yet',
	settingFamilyLabel: 'Include Family Sharing',
	settingFamilyDesc: 'Include borrowed games from Steam Families (off by default)',
	settingHiddenLabel: 'Include hidden games',
	settingHiddenDesc: 'Include games marked as Hidden in your library (off by default)',
	settingHideF2pLabel: 'Hide Free-to-Play (F2P)',
	settingHideF2pDesc: 'Exclude games tagged Free to Play on Steam',
	settingSoundLabel: 'Quiet roulette clicks',
	settingSoundDesc: 'Subtle mechanical tick as covers pass through the center',
	settingLangLabel: 'Interface language',
	settingLangDesc: 'Follow Steam client language or override manually (EN / RU)',
	settingCheckUpdatesLabel: 'Check for updates',
	settingCheckUpdatesDesc: 'Makes one anonymous check against GitHub Releases when Steam starts (sends no user data)',
	updateAvailableTitle: 'Steam Roulette update available',
	updateAvailableVersions: (current, latest) => `Installed v${current} → latest v${latest}`,
	updateAvailableDesc: 'A new version is ready. Click Update to open the official GitHub release page.',
	updateNowButton: 'Update',
	updateLaterButton: 'Later',
	langAuto: 'Auto (Steam)',
	langRu: 'Русский',
	langEn: 'English',
	poolCount: (n) => (n === 1 ? '1 game' : `${n} games`),
	loadingLibrary: 'Loading Steam library...',
};

export function getStrings(lang: ResolvedLanguage): Strings {
	return lang === 'ru' ? RU : EN;
}

export function getFilterLabel(mode: FilterMode, s: Strings): string {
	switch (mode) {
		case 'unplayed':
			return s.filterUnplayed;
		case 'under2h':
			return s.filterUnder2h;
		case 'stale':
			return s.filterStale;
		case 'all':
			return s.filterAll;
	}
}

export function getStaleThresholdLabel(threshold: StaleThreshold, s: Strings): string {
	return threshold === '1y' ? s.stale1y : s.stale6m;
}

export function getStaleThresholdShortLabel(threshold: StaleThreshold, s: Strings): string {
	return threshold === '1y' ? s.stale1yShort : s.stale6mShort;
}

export function getReviewTierLabel(tier: ReviewTier, s: Strings): string {
	switch (tier) {
		case 'any':
			return s.reviewAny;
		case 'positive':
			return s.reviewPositive;
		case 'very_positive':
			return s.reviewVeryPositive;
	}
}

export function getGenreLabel(genre: GenreId, s: Strings): string {
	return s.genres[genre];
}

export function formatSelectedGenres(genres: readonly GenreId[], s: Strings): string {
	if (genres.length === 0) return s.genreAny;
	const first = s.genres[genres[0]];
	if (genres.length === 1) return first;
	return `${first} +${genres.length - 1}`;
}

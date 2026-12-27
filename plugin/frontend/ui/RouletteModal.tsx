import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
	formatSelectedGenres,
	getFilterLabel,
	getGenreLabel,
	getReviewTierLabel,
	getStrings,
	resolveLanguage,
} from '../core/i18n.ts';
import { GENRE_IDS, computeGenreCounts, computeLibrarySnapshot } from '../core/library.ts';
import {
	SPIN_DURATION_MS,
	SPIN_EASING_CSS,
	buildPreviewTape,
	buildRestoredPlan,
	buildSpinPlan,
	cardIndexUnderPointer,
	computeDomTargetScrollPx,
	computeTargetScrollPx,
	evaluateSpinBezier,
	type TapePlan,
} from '../core/roulette.ts';
import {
	clearExcludedAppIds,
	excludeAppId,
	getSettings,
	resetActiveFilters,
	subscribeSettings,
	toggleGenre,
	updateSetting,
} from '../core/settings.ts';
import { RouletteSound } from '../core/sound.ts';
import {
	getSteamLanguage,
	launchOrInstallGame,
	openLibraryPage,
	openStorePage,
	readSteamCollections,
	readSteamLibraryGames,
} from '../core/steam.ts';
import type {
	FilterMode,
	GameEntry,
	GenreId,
	ReviewTier,
	RouletteSettings,
	SteamUserCollection,
} from '../core/types.ts';
import {
	BanIcon,
	CheckIcon,
	ChevronDownIcon,
	CloseIcon,
	InstallIcon,
	LibraryIcon,
	PlayIcon,
	RefreshIcon,
	RouletteIcon,
	SlidersIcon,
	SoundOffIcon,
	SoundOnIcon,
	StoreIcon,
} from './icons.tsx';
import { GameCover } from './GameCover.tsx';
import { CARD_GAP, CARD_WIDTH } from './styles.ts';

interface RouletteModalProps {
	ownerWindow: Window;
	onClose: () => void;
}

type SpinPhase = 'idle' | 'spinning' | 'landed';
type OpenDropdown = 'filter' | 'genre' | 'reviews' | null;

const FILTER_MODES: FilterMode[] = ['unplayed', 'under2h', 'all'];
const REVIEW_TIERS: ReviewTier[] = ['any', 'positive', 'very_positive'];

// Session cache preserves the exact tape layout when closing and reopening the modal
let lastSessionPlan: { appid: number; plan: TapePlan } | null = null;

function resolveInitialModalState() {
	const initialSettings = getSettings();
	const initialApps = readSteamLibraryGames();
	const initialCollections = readSteamCollections();
	const initialCol = initialSettings.collectionId
		? initialCollections.find((c) => c.id === initialSettings.collectionId) ?? null
		: null;
	const initialSnap = computeLibrarySnapshot(initialApps, initialSettings, initialCol?.appIds ?? null);

	const savedId = lastSessionPlan?.appid || initialSettings.lastWinnerAppId || 0;
	const restoredWinner = savedId > 0 ? initialSnap.pool.find((g) => g.appid === savedId) ?? null : null;

	if (restoredWinner) {
		const restoredPlan: TapePlan =
			lastSessionPlan && lastSessionPlan.appid === restoredWinner.appid
				? {
						...lastSessionPlan.plan,
						winner: restoredWinner,
						items: lastSessionPlan.plan.items.map((item, idx) =>
							idx === lastSessionPlan!.plan.winnerIndex ? restoredWinner : item,
						),
					}
				: buildRestoredPlan(initialSnap.pool, restoredWinner);
		lastSessionPlan = { appid: restoredWinner.appid, plan: restoredPlan };
		return {
			initialSettings,
			initialApps,
			initialCollections,
			initialPhase: 'landed' as SpinPhase,
			initialPlan: restoredPlan,
			initialWinner: restoredWinner,
		};
	}

	return {
		initialSettings,
		initialApps,
		initialCollections,
		initialPhase: 'idle' as SpinPhase,
		initialPlan: null as TapePlan | null,
		initialWinner: null as GameEntry | null,
	};
}

export function RouletteModal({ ownerWindow, onClose }: RouletteModalProps) {
	const initRef = useRef<ReturnType<typeof resolveInitialModalState> | null>(null);
	if (initRef.current === null) {
		initRef.current = resolveInitialModalState();
	}
	const init = initRef.current;

	const [settings, setSettings] = useState<RouletteSettings>(init.initialSettings);
	const [steamLang, setSteamLang] = useState<string>('english');
	const [allApps, setAllApps] = useState<GameEntry[]>(init.initialApps);
	const [collections, setCollections] = useState<SteamUserCollection[]>(init.initialCollections);
	const [phase, setPhase] = useState<SpinPhase>(init.initialPhase);
	const [plan, setPlan] = useState<TapePlan | null>(init.initialPlan);
	const [winner, setWinner] = useState<GameEntry | null>(init.initialWinner);
	const [showSources, setShowSources] = useState(false);
	const [openMenu, setOpenMenu] = useState<OpenDropdown>(null);

	const toolbarRef = useRef<HTMLDivElement | null>(null);
	const stageRef = useRef<HTMLDivElement | null>(null);
	const trackRef = useRef<HTMLDivElement | null>(null);
	const logoWheelRef = useRef<HTMLSpanElement | null>(null);
	const spinBtnWheelRef = useRef<HTMLSpanElement | null>(null);
	const rafRef = useRef<number | null>(null);
	const animRef = useRef<Animation | null>(null);
	const wheelAnimsRef = useRef<Animation[]>([]);
	const lastWinnerIdRef = useRef<number | null>(init.initialWinner?.appid ?? null);
	const soundRef = useRef<RouletteSound | null>(null);
	const soundEnabledRef = useRef<boolean>(settings.soundEnabled);

	useEffect(() => {
		soundEnabledRef.current = settings.soundEnabled;
	}, [settings.soundEnabled]);

	const stopAnimation = useCallback(() => {
		if (rafRef.current !== null) {
			ownerWindow.cancelAnimationFrame(rafRef.current);
			rafRef.current = null;
		}
		if (animRef.current) {
			try {
				animRef.current.onfinish = null;
				animRef.current.cancel();
			} catch {
				// Ignore animation cancel errors on unmount
			}
			animRef.current = null;
		}
		if (wheelAnimsRef.current.length > 0) {
			for (const wa of wheelAnimsRef.current) {
				try {
					wa.cancel();
				} catch {
					// Ignore
				}
			}
			wheelAnimsRef.current = [];
		}
		if (logoWheelRef.current) logoWheelRef.current.style.transform = 'rotate(0deg)';
		if (spinBtnWheelRef.current) spinBtnWheelRef.current.style.transform = 'rotate(0deg)';
	}, [ownerWindow]);

	useEffect(() => {
		const sound = new RouletteSound();
		soundRef.current = sound;
		const unsub = subscribeSettings(setSettings);
		void getSteamLanguage().then(setSteamLang);

		// If reopening with a restored winner, align the tape immediately on the winning card
		const restoredPlan = initRef.current?.initialPlan;
		let alignRaf: number | null = null;
		if (restoredPlan) {
			alignRaf = ownerWindow.requestAnimationFrame(() => {
				const trackEl = trackRef.current;
				const stageEl = stageRef.current;
				if (!trackEl || !stageEl) return;
				const stageWidth = stageEl.clientWidth || 796;
				const winnerCardEl = trackEl.children[restoredPlan.winnerIndex] as HTMLElement | undefined;
				const targetPx = winnerCardEl
					? computeDomTargetScrollPx(
							winnerCardEl.offsetLeft,
							winnerCardEl.offsetWidth,
							stageWidth,
							restoredPlan.landingJitter,
						)
					: computeTargetScrollPx(
							restoredPlan.winnerIndex,
							CARD_WIDTH,
							CARD_GAP,
							stageWidth,
							restoredPlan.landingJitter,
						);
				trackEl.style.transform = `translate3d(-${targetPx.toFixed(2)}px, 0, 0)`;
			});
		}

		return () => {
			if (alignRaf !== null) ownerWindow.cancelAnimationFrame(alignRaf);
			stopAnimation();
			sound.dispose();
			soundRef.current = null;
			unsub();
		};
	}, [ownerWindow, stopAnimation]);

	// Close dropdown menu when clicking outside toolbar
	useEffect(() => {
		if (!openMenu) return;
		const onDocDown = (ev: MouseEvent) => {
			if (toolbarRef.current && !toolbarRef.current.contains(ev.target as Node)) {
				setOpenMenu(null);
			}
		};
		ownerWindow.document.addEventListener('mousedown', onDocDown, true);
		return () => ownerWindow.document.removeEventListener('mousedown', onDocDown, true);
	}, [openMenu, ownerWindow]);

	const lang = resolveLanguage(settings.language, steamLang);
	const s = getStrings(lang);

	const activeCollection = useMemo(() => {
		if (!settings.collectionId) return null;
		return collections.find((c) => c.id === settings.collectionId) ?? null;
	}, [collections, settings.collectionId]);

	const snapshot = useMemo(
		() => computeLibrarySnapshot(allApps, settings, activeCollection?.appIds ?? null),
		[allApps, settings, activeCollection],
	);
	const genreCounts = useMemo(
		() => computeGenreCounts(allApps, settings, activeCollection?.appIds ?? null),
		[allApps, settings, activeCollection],
	);
	const previewTape = useMemo(() => buildPreviewTape(snapshot.pool, 12), [snapshot.pool]);

	const resetToIdle = useCallback(
		(clearSavedWinner = false) => {
			stopAnimation();
			setPhase('idle');
			setPlan(null);
			setWinner(null);
			if (clearSavedWinner) {
				lastSessionPlan = null;
				if (getSettings().lastWinnerAppId !== 0) {
					updateSetting('lastWinnerAppId', 0);
				}
			}
			if (trackRef.current) {
				trackRef.current.style.transform = 'translate3d(0px, 0, 0)';
			}
		},
		[stopAnimation],
	);

	const startSpin = useCallback(() => {
		setOpenMenu(null);
		const freshApps = readSteamLibraryGames();
		const freshCollections = readSteamCollections();
		setAllApps(freshApps);
		setCollections(freshCollections);

		const curSettings = getSettings();
		const curCol = curSettings.collectionId
			? freshCollections.find((c) => c.id === curSettings.collectionId) ?? null
			: null;
		const freshSnap = computeLibrarySnapshot(freshApps, curSettings, curCol?.appIds ?? null);
		if (freshSnap.pool.length === 0) {
			resetToIdle();
			return;
		}

		const nextPlan = buildSpinPlan(freshSnap.pool, lastWinnerIdRef.current);
		if (!nextPlan) return;

		stopAnimation();
		setPlan(nextPlan);
		setWinner(null);
		setPhase('spinning');

		// Wait one frame for React to render the new cards, then measure the REAL DOM position
		// of the winning card so the center marker can NEVER drift onto a neighbor card.
		rafRef.current = ownerWindow.requestAnimationFrame(() => {
			const trackEl = trackRef.current;
			const stageEl = stageRef.current;
			if (!trackEl || !stageEl) return;

			const stageWidth = stageEl.clientWidth || 776;
			const winnerCardEl = trackEl.children[nextPlan.winnerIndex] as HTMLElement | undefined;
			const measuredCardW = winnerCardEl?.offsetWidth || CARD_WIDTH;
			const secondCardEl = trackEl.children[1] as HTMLElement | undefined;
			const firstCardEl = trackEl.children[0] as HTMLElement | undefined;
			const measuredGap =
				firstCardEl && secondCardEl
					? Math.max(0, secondCardEl.offsetLeft - firstCardEl.offsetLeft - firstCardEl.offsetWidth)
					: CARD_GAP;

			const targetPx = winnerCardEl
				? computeDomTargetScrollPx(
						winnerCardEl.offsetLeft,
						winnerCardEl.offsetWidth,
						stageWidth,
						nextPlan.landingJitter,
					)
				: computeTargetScrollPx(
						nextPlan.winnerIndex,
						measuredCardW,
						measuredGap,
						stageWidth,
						nextPlan.landingJitter,
					);

			const initialPx = Math.min(targetPx * 0.03, measuredCardW * 0.45);
			const fromTransform = `translate3d(-${initialPx.toFixed(2)}px, 0, 0)`;
			const toTransform = `translate3d(-${targetPx.toFixed(2)}px, 0, 0)`;

			let lastTickCard = cardIndexUnderPointer(initialPx, measuredCardW, measuredGap, stageWidth);

			const finalizeSpin = () => {
				if (rafRef.current !== null) {
					ownerWindow.cancelAnimationFrame(rafRef.current);
					rafRef.current = null;
				}
				if (trackRef.current) {
					trackRef.current.style.transform = toTransform;
				}
				if (animRef.current) {
					try {
						animRef.current.cancel();
					} catch {
						// Ignore
					}
					animRef.current = null;
				}
				if (wheelAnimsRef.current.length > 0) {
					for (const wa of wheelAnimsRef.current) {
						try {
							wa.cancel();
						} catch {
							// Ignore
						}
					}
					wheelAnimsRef.current = [];
				}
				if (logoWheelRef.current) logoWheelRef.current.style.transform = 'rotate(0deg)';
				if (spinBtnWheelRef.current) spinBtnWheelRef.current.style.transform = 'rotate(0deg)';
				lastWinnerIdRef.current = nextPlan.winner.appid;
				lastSessionPlan = { appid: nextPlan.winner.appid, plan: nextPlan };
				updateSetting('lastWinnerAppId', nextPlan.winner.appid);
				setWinner(nextPlan.winner);
				setPhase('landed');
				if (soundEnabledRef.current) {
					soundRef.current?.playReveal(ownerWindow);
				}
			};

			// GPU-composited Web Animation (runs at native 60/120/144Hz on Chromium compositor thread)
			// Sync both header & button roulette wheels to the exact same SPIN_DURATION_MS + SPIN_EASING_CSS curve.
			const WHEEL_TOTAL_DEG = 360 * 6;
			if (typeof trackEl.animate === 'function') {
				trackEl.style.transform = toTransform;
				const anim = trackEl.animate(
					[{ transform: fromTransform }, { transform: toTransform }],
					{
						duration: SPIN_DURATION_MS,
						easing: SPIN_EASING_CSS,
						fill: 'forwards',
					},
				);
				animRef.current = anim;
				anim.onfinish = finalizeSpin;

				const wheels: Animation[] = [];
				for (const wheelEl of [logoWheelRef.current, spinBtnWheelRef.current]) {
					if (wheelEl && typeof wheelEl.animate === 'function') {
						wheels.push(
							wheelEl.animate(
								[{ transform: 'rotate(0deg)' }, { transform: `rotate(${WHEEL_TOTAL_DEG}deg)` }],
								{
									duration: SPIN_DURATION_MS,
									easing: SPIN_EASING_CSS,
									fill: 'forwards',
								},
							),
						);
					}
				}
				wheelAnimsRef.current = wheels;

				// Passive audio-only tick watcher (ZERO DOM writes per frame)
				const startTs = ownerWindow.performance.now();
				const watchAudio = (now: number) => {
					if (!animRef.current) return;
					const t = Math.min(1, Math.max(0, (now - startTs) / SPIN_DURATION_MS));
					const eased = evaluateSpinBezier(t);
					const currentPx = initialPx + (targetPx - initialPx) * eased;
					const cardIdx = cardIndexUnderPointer(currentPx, measuredCardW, measuredGap, stageWidth);
					if (cardIdx !== lastTickCard) {
						lastTickCard = cardIdx;
						if (soundEnabledRef.current) {
							soundRef.current?.playTick(ownerWindow, t);
						}
					}
					if (t < 1) {
						rafRef.current = ownerWindow.requestAnimationFrame(watchAudio);
					}
				};
				rafRef.current = ownerWindow.requestAnimationFrame(watchAudio);
			} else {
				const startTs = ownerWindow.performance.now();
				const step = (now: number) => {
					const t = Math.min(1, Math.max(0, (now - startTs) / SPIN_DURATION_MS));
					const eased = evaluateSpinBezier(t);
					const currentPx = initialPx + (targetPx - initialPx) * eased;
					if (trackRef.current) {
						trackRef.current.style.transform = `translate3d(-${currentPx.toFixed(2)}px, 0, 0)`;
					}
					const wheelDeg = `rotate(${(WHEEL_TOTAL_DEG * eased).toFixed(2)}deg)`;
					if (logoWheelRef.current) logoWheelRef.current.style.transform = wheelDeg;
					if (spinBtnWheelRef.current) spinBtnWheelRef.current.style.transform = wheelDeg;
					const cardIdx = cardIndexUnderPointer(currentPx, measuredCardW, measuredGap, stageWidth);
					if (cardIdx !== lastTickCard) {
						lastTickCard = cardIdx;
						if (soundEnabledRef.current) {
							soundRef.current?.playTick(ownerWindow, t);
						}
					}
					if (t < 1) {
						rafRef.current = ownerWindow.requestAnimationFrame(step);
					} else {
						finalizeSpin();
					}
				};
				rafRef.current = ownerWindow.requestAnimationFrame(step);
			}
		});
	}, [ownerWindow, resetToIdle, stopAnimation]);

	// Keyboard shortcuts: Esc closes dropdown first then modal; Space/Enter spins
	useEffect(() => {
		const onKeyDown = (ev: KeyboardEvent) => {
			if (ev.key === 'Escape') {
				ev.preventDefault();
				ev.stopPropagation();
				if (openMenu) {
					setOpenMenu(null);
				} else {
					onClose();
				}
			} else if ((ev.key === ' ' || ev.key === 'Enter') && phase !== 'spinning' && !openMenu) {
				const tag = (ev.target as HTMLElement | null)?.tagName;
				if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'SELECT') return;
				ev.preventDefault();
				startSpin();
			}
		};
		ownerWindow.addEventListener('keydown', onKeyDown, true);
		return () => ownerWindow.removeEventListener('keydown', onKeyDown, true);
	}, [onClose, openMenu, ownerWindow, phase, startSpin]);

	const handleFilterChange = (mode: FilterMode) => {
		setOpenMenu(null);
		if (phase === 'spinning' || settings.filter === mode) return;
		updateSetting('filter', mode);
		resetToIdle(true);
	};

	const handleReviewTierChange = (tier: ReviewTier) => {
		setOpenMenu(null);
		if (phase === 'spinning' || settings.minReviewTier === tier) return;
		updateSetting('minReviewTier', tier);
		resetToIdle(true);
	};

	const handleToggleGenre = (genre: GenreId) => {
		if (phase === 'spinning') return;
		toggleGenre(genre);
		resetToIdle(true);
	};

	const handleClearGenres = () => {
		if (phase === 'spinning' || settings.genres.length === 0) return;
		updateSetting('genres', []);
		resetToIdle(true);
	};

	const handleToggleInstalledOnly = () => {
		setOpenMenu(null);
		if (phase === 'spinning') return;
		updateSetting('installedOnly', !settings.installedOnly);
		resetToIdle(true);
	};

	const handleResetAllFilters = () => {
		setOpenMenu(null);
		if (phase === 'spinning') return;
		resetActiveFilters();
		resetToIdle(true);
	};

	const handleToggleLanguage = () => {
		const next = lang === 'ru' ? 'en' : 'ru';
		updateSetting('language', next);
	};

	const handleToggleSound = () => {
		updateSetting('soundEnabled', !settings.soundEnabled);
	};

	const handlePrimaryAction = () => {
		if (!winner) return;
		launchOrInstallGame(winner, ownerWindow);
		onClose();
	};

	const handleOpenStore = () => {
		if (!winner) return;
		openStorePage(winner.appid, ownerWindow);
		onClose();
	};

	const handleOpenLibrary = () => {
		if (!winner) return;
		openLibraryPage(winner.appid, ownerWindow);
		onClose();
	};

	const handleExcludeWinner = () => {
		if (!winner) return;
		excludeAppId(winner.appid);
		resetToIdle(true);
	};

	const activeFilterCount =
		(settings.filter !== 'unplayed' ? 1 : 0) +
		(settings.genres.length > 0 ? 1 : 0) +
		(settings.minReviewTier !== 'any' ? 1 : 0) +
		(settings.installedOnly ? 1 : 0) +
		(activeCollection ? 1 : 0) +
		(settings.hideFreeToPlay ? 1 : 0) +
		(settings.includeFamilySharing ? 1 : 0) +
		(settings.includeHidden ? 1 : 0);
	const showResetFiltersBtn =
		settings.genres.length > 0 ||
		settings.minReviewTier !== 'any' ||
		settings.installedOnly ||
		Boolean(activeCollection) ||
		activeFilterCount >= 2;

	const visibleItems = plan ? plan.items : previewTape;
	const filterCounts: Record<FilterMode, number> = {
		unplayed: snapshot.stats.unplayedGames,
		under2h: snapshot.stats.under2hGames,
		all: snapshot.stats.totalGames,
	};

	const winnerReviewLabel = winner ? s.formatReviewLabel(winner.reviewScore, winner.reviewPercentage) : null;
	const winnerDiskSize = winner && winner.installed ? s.formatDiskSize(winner.sizeOnDiskBytes) : null;
	const winnerReviewClass =
		!winner || winner.reviewScore <= 0
			? ''
			: winner.reviewScore >= 6
				? 'sr-badge--review-pos'
				: winner.reviewScore === 5
					? 'sr-badge--review-mixed'
					: 'sr-badge--review-neg';

	return (
		<div
			className={`sr-backdrop ${phase === 'spinning' ? 'sr-backdrop--spinning' : ''}`}
			role="dialog"
			aria-modal="true"
			aria-label={s.pluginTitle}
			onMouseDown={(e) => {
				if (e.target === e.currentTarget && phase !== 'spinning') onClose();
			}}
		>
			<div className="sr-modal">
				{/* Header */}
				<div className="sr-header">
					<div className="sr-title-group">
						<div className="sr-logo-badge">
							<span className="sr-logo-wheel" ref={logoWheelRef}>
								<RouletteIcon />
							</span>
						</div>
						<div className="sr-title-text">
							<h2 className="sr-title">{s.pluginTitle}</h2>
							<p className="sr-stats">
								{s.statsSummary(snapshot.stats.totalGames, snapshot.stats.unplayedGames)}
							</p>
						</div>
					</div>

					<div className="sr-header-actions">
						<button
							type="button"
							className={`sr-icon-btn ${settings.soundEnabled ? 'sr-icon-btn--active' : ''}`}
							title={settings.soundEnabled ? s.soundOnTooltip : s.soundOffTooltip}
							onClick={handleToggleSound}
						>
							{settings.soundEnabled ? <SoundOnIcon /> : <SoundOffIcon />}
						</button>

						<button
							type="button"
							className="sr-icon-btn"
							title="RU / EN"
							onClick={handleToggleLanguage}
						>
							{lang.toUpperCase()}
						</button>

						<button
							type="button"
							className={`sr-icon-btn ${showSources || settings.excludedAppIds.length > 0 || settings.collectionId ? 'sr-icon-btn--active' : ''}`}
							title={s.filtersToggleTooltip}
							onClick={() => {
								setOpenMenu(null);
								setShowSources((v) => !v);
							}}
						>
							<SlidersIcon />
						</button>

						<button
							type="button"
							className="sr-icon-btn"
							title={s.closeTooltip}
							onClick={onClose}
						>
							<CloseIcon />
						</button>
					</div>
				</div>

				{/* Compact Dropdown Toolbar */}
				<div className="sr-toolbar" ref={toolbarRef}>
					<div className="sr-dropdown-row">
						<div className="sr-dd-wrap">
							<button
								type="button"
								disabled={phase === 'spinning'}
								className={`sr-dd-trigger ${openMenu === 'filter' ? 'sr-dd-trigger--open' : ''}`}
								aria-expanded={openMenu === 'filter'}
								onClick={() => setOpenMenu((m) => (m === 'filter' ? null : 'filter'))}
							>
								<span>{getFilterLabel(settings.filter, s)}</span>
								<span className="sr-dd-count">{filterCounts[settings.filter]}</span>
								<ChevronDownIcon className="sr-dd-chevron" />
							</button>

							{openMenu === 'filter' && (
								<div className="sr-dd-menu" role="menu">
									{FILTER_MODES.map((mode) => {
										const active = settings.filter === mode;
										return (
											<button
												key={mode}
												type="button"
												role="menuitemradio"
												aria-checked={active}
												className={`sr-dd-item ${active ? 'sr-dd-item--active' : ''}`}
												onClick={() => handleFilterChange(mode)}
											>
												<span className="sr-dd-item-title">{getFilterLabel(mode, s)}</span>
												<span className="sr-dd-item-right">
													<span className="sr-dd-count">{filterCounts[mode]}</span>
													{active && <CheckIcon className="sr-dd-check" />}
												</span>
											</button>
										);
									})}
								</div>
							)}
						</div>

						<div className="sr-dd-wrap">
							<button
								type="button"
								disabled={phase === 'spinning'}
								className={`sr-dd-trigger ${openMenu === 'genre' ? 'sr-dd-trigger--open' : ''} ${settings.genres.length > 0 ? 'sr-dd-trigger--accent' : ''}`}
								aria-expanded={openMenu === 'genre'}
								onClick={() => setOpenMenu((m) => (m === 'genre' ? null : 'genre'))}
							>
								<span className="sr-dd-prefix">{s.genreLabel}:</span>
								<span className="sr-dd-value">{formatSelectedGenres(settings.genres, s)}</span>
								<ChevronDownIcon className="sr-dd-chevron" />
							</button>

							{openMenu === 'genre' && (
								<div className="sr-dd-menu sr-dd-menu--genres" role="menu">
									{settings.genres.length > 0 && (
										<div className="sr-dd-header">
											<span className="sr-dd-selected-hint">
												{formatSelectedGenres(settings.genres, s)}
											</span>
											<button
												type="button"
												className="sr-dd-clear-btn"
												onClick={handleClearGenres}
											>
												{s.genreClear}
											</button>
										</div>
									)}

									<div className="sr-dd-scroll">
										{GENRE_IDS.map((genre) => {
											const active = settings.genres.includes(genre);
											const count = genreCounts[genre] ?? 0;
											return (
												<button
													key={genre}
													type="button"
													role="menuitemcheckbox"
													aria-checked={active}
													className={`sr-dd-item ${active ? 'sr-dd-item--active' : ''} ${count === 0 && !active ? 'sr-dd-item--zero' : ''}`}
													onClick={() => handleToggleGenre(genre)}
												>
													<span className="sr-dd-item-left">
														<span className={`sr-dd-box ${active ? 'sr-dd-box--checked' : ''}`}>
															{active && <CheckIcon className="sr-dd-box-check" />}
														</span>
														<span className="sr-dd-item-title">{getGenreLabel(genre, s)}</span>
													</span>
													<span className="sr-dd-count">{count}</span>
												</button>
											);
										})}
									</div>
								</div>
							)}
						</div>

						<div className="sr-dd-wrap">
							<button
								type="button"
								disabled={phase === 'spinning'}
								className={`sr-dd-trigger ${openMenu === 'reviews' ? 'sr-dd-trigger--open' : ''} ${settings.minReviewTier !== 'any' ? 'sr-dd-trigger--accent' : ''}`}
								aria-expanded={openMenu === 'reviews'}
								onClick={() => setOpenMenu((m) => (m === 'reviews' ? null : 'reviews'))}
							>
								<span className="sr-dd-prefix">{s.reviewTierLabel}:</span>
								<span>{getReviewTierLabel(settings.minReviewTier, s)}</span>
								<ChevronDownIcon className="sr-dd-chevron" />
							</button>

							{openMenu === 'reviews' && (
								<div className="sr-dd-menu sr-dd-menu--wide" role="menu">
									{REVIEW_TIERS.map((tier) => {
										const active = settings.minReviewTier === tier;
										const desc =
											tier === 'any'
												? s.reviewAnyDesc
												: tier === 'positive'
													? s.reviewPositiveDesc
													: s.reviewVeryPositiveDesc;
										return (
											<button
												key={tier}
												type="button"
												role="menuitemradio"
												aria-checked={active}
												className={`sr-dd-item ${active ? 'sr-dd-item--active' : ''}`}
												onClick={() => handleReviewTierChange(tier)}
											>
												<span className="sr-dd-item-main">
													<span className="sr-dd-item-title">{getReviewTierLabel(tier, s)}</span>
													<span className="sr-dd-item-desc">{desc}</span>
												</span>
												{active && <CheckIcon className="sr-dd-check" />}
											</button>
										);
									})}
								</div>
							)}
						</div>

						<button
							type="button"
							role="switch"
							aria-checked={settings.installedOnly}
							disabled={phase === 'spinning'}
							title={s.installedOnlyTooltip}
							className={`sr-toggle-pill ${settings.installedOnly ? 'sr-toggle-pill--on' : ''}`}
							onClick={handleToggleInstalledOnly}
						>
							<span className="sr-toggle-dot" />
							<span>{s.installedOnlyToggle}</span>
						</button>
					</div>

					<div className="sr-pool-meta">
						{activeCollection && (
							<button
								type="button"
								className="sr-meta-pill"
								onClick={() => setShowSources((v) => !v)}
							>
								{activeCollection.isFavorite ? s.collectionFavorites : activeCollection.name}
							</button>
						)}
						{settings.excludedAppIds.length > 0 && (
							<button
								type="button"
								className="sr-meta-pill"
								onClick={() => setShowSources((v) => !v)}
							>
								{s.excludedSummary(settings.excludedAppIds.length)}
							</button>
						)}
						{showResetFiltersBtn && (
							<button
								type="button"
								className="sr-reset-pill"
								disabled={phase === 'spinning'}
								title={s.resetAllFiltersTooltip}
								onClick={handleResetAllFilters}
							>
								{s.resetAllFilters}
							</button>
						)}
					</div>
				</div>

				{/* Collapsible library sources & exclusions drawer */}
				{showSources && (
					<div className="sr-sources-drawer">
						<label className="sr-check">
							<input
								type="checkbox"
								checked={settings.hideFreeToPlay}
								disabled={phase === 'spinning'}
								onChange={(e) => {
									updateSetting('hideFreeToPlay', e.target.checked);
									resetToIdle(true);
								}}
							/>
							<span>{s.settingHideF2pLabel}</span>
						</label>

						<label className="sr-check">
							<input
								type="checkbox"
								checked={settings.includeFamilySharing}
								disabled={phase === 'spinning'}
								onChange={(e) => {
									updateSetting('includeFamilySharing', e.target.checked);
									resetToIdle(true);
								}}
							/>
							<span>{s.settingFamilyLabel}</span>
						</label>

						<label className="sr-check">
							<input
								type="checkbox"
								checked={settings.includeHidden}
								disabled={phase === 'spinning'}
								onChange={(e) => {
									updateSetting('includeHidden', e.target.checked);
									resetToIdle(true);
								}}
							/>
							<span>{s.settingHiddenLabel}</span>
						</label>

						{collections.length > 0 && (
							<label className="sr-collection-picker">
								<span>{s.collectionLabel}:</span>
								<select
									className="sr-select"
									value={activeCollection ? activeCollection.id : ''}
									disabled={phase === 'spinning'}
									onChange={(e) => {
										updateSetting('collectionId', e.target.value);
										resetToIdle(true);
									}}
								>
									<option value="">{s.collectionAll}</option>
									{collections.map((col) => (
										<option key={col.id} value={col.id}>
											{col.isFavorite ? s.collectionFavorites : col.name} ({col.appIds.size})
										</option>
									))}
								</select>
							</label>
						)}

						{settings.excludedAppIds.length > 0 && (
							<span className="sr-excluded-chip">
								<span>{s.excludedSummary(settings.excludedAppIds.length)}</span>
								<button
									type="button"
									className="sr-link-btn"
									disabled={phase === 'spinning'}
									onClick={() => {
										clearExcludedAppIds();
										resetToIdle(true);
									}}
								>
									{s.excludedReset}
								</button>
							</span>
						)}
					</div>
				)}

				{/* Cover Tape Stage */}
				<div className={`sr-stage ${phase === 'landed' && winner ? '' : 'sr-stage--expanded'}`} ref={stageRef}>
					{snapshot.pool.length === 0 ? (
						<div className="sr-empty">
							<p className="sr-empty-title">
								{settings.filter === 'unplayed' ? s.emptyUnplayedTitle : s.emptyFilterTitle}
							</p>
							<p className="sr-empty-desc">
								{settings.filter === 'unplayed' ? s.emptyUnplayedDesc : s.emptyFilterDesc}
							</p>
							<div className="sr-empty-actions">
								{activeFilterCount >= 2 && (
									<button
										type="button"
										className="sr-btn sr-btn--spin"
										onClick={handleResetAllFilters}
									>
										{s.resetAllFiltersTooltip}
									</button>
								)}
								{settings.installedOnly && (
									<button
										type="button"
										className="sr-btn sr-btn--secondary"
										onClick={handleToggleInstalledOnly}
									>
										{s.resetInstalledFilter}
									</button>
								)}
								{settings.genres.length > 0 && (
									<button
										type="button"
										className="sr-btn sr-btn--secondary"
										onClick={handleClearGenres}
									>
										{s.resetGenreFilter}
									</button>
								)}
								{settings.minReviewTier !== 'any' && (
									<button
										type="button"
										className="sr-btn sr-btn--secondary"
										onClick={() => handleReviewTierChange('any')}
									>
										{s.resetReviewFilter}
									</button>
								)}
								{settings.filter === 'unplayed' && snapshot.stats.under2hGames > 0 && (
									<button
										type="button"
										className="sr-btn sr-btn--secondary"
										onClick={() => handleFilterChange('under2h')}
									>
										{s.switchToUnder2h}
									</button>
								)}
								{settings.filter !== 'all' && snapshot.stats.totalGames > 0 && (
									<button
										type="button"
										className="sr-btn sr-btn--spin"
										onClick={() => handleFilterChange('all')}
									>
										{s.switchToAll}
									</button>
								)}
							</div>
						</div>
					) : (
						<>
							<div className="sr-pointer" />
							<div className="sr-track" ref={trackRef}>
								{visibleItems.map((game, idx) => {
									const isWinnerCard = phase === 'landed' && plan !== null && idx === plan.winnerIndex;
									const isDimmed = phase === 'landed' && !isWinnerCard;
									return (
										<div
											key={`${game.appid}-${idx}`}
											className={`sr-card ${isWinnerCard ? 'sr-card--winner' : ''} ${isDimmed ? 'sr-card--dim' : ''}`}
											title={isWinnerCard ? `${game.name} — ${s.storeTooltip}` : undefined}
											onClick={isWinnerCard ? handleOpenStore : undefined}
										>
											<GameCover game={game} />
										</div>
									);
								})}
							</div>
						</>
					)}
				</div>

				{/* Footer / Result Card */}
				<div className={`sr-footer ${phase === 'landed' && winner ? '' : 'sr-footer--compact'}`}>
					{phase === 'landed' && winner ? (
						<div className="sr-winner-card">
							<div className="sr-winner-left">
								<div
									className="sr-winner-thumb"
									title={s.storeTooltip}
									onClick={handleOpenStore}
								>
									<GameCover game={winner} compactFallback />
								</div>
								<div className="sr-winner-meta">
									<button
										type="button"
										className="sr-winner-name-btn"
										title={`${winner.name} — ${s.storeTooltip}`}
										onClick={handleOpenStore}
									>
										{winner.name}
									</button>
									<div className="sr-winner-badges">
										<span className="sr-badge">{s.formatPlaytime(winner.minutesPlayed)}</span>
										<span className={`sr-badge ${winner.installed ? 'sr-badge--installed' : ''}`}>
											{winner.installed
												? winnerDiskSize
													? `${s.installedBadge} · ${winnerDiskSize}`
													: s.installedBadge
												: s.notInstalledBadge}
										</span>
										{winner.releaseYear && (
											<span className="sr-badge sr-badge--year">{winner.releaseYear}</span>
										)}
										{winnerReviewLabel && (
											<span className={`sr-badge ${winnerReviewClass}`}>{winnerReviewLabel}</span>
										)}
										{winner.isBorrowed && (
											<span className="sr-badge sr-badge--family">{s.familyBadge}</span>
										)}
									</div>
								</div>
							</div>

							<div className="sr-winner-actions">
								<button
									type="button"
									className={`sr-btn ${winner.installed ? 'sr-btn--play' : 'sr-btn--install'}`}
									onClick={handlePrimaryAction}
								>
									{winner.installed ? <PlayIcon /> : <InstallIcon />}
									<span>{winner.installed ? s.playButton : s.installButton}</span>
								</button>

								<button
									type="button"
									className="sr-btn sr-btn--library"
									title={s.libraryTooltip}
									onClick={handleOpenLibrary}
								>
									<LibraryIcon />
									<span>{s.libraryButton}</span>
								</button>

								<button
									type="button"
									className="sr-btn sr-btn--store"
									title={s.storeTooltip}
									onClick={handleOpenStore}
								>
									<StoreIcon />
									<span>{s.storeButton}</span>
								</button>

								<button type="button" className="sr-btn sr-btn--secondary" onClick={startSpin}>
									<RefreshIcon />
									<span>{s.spinAgainButton}</span>
								</button>

								<button
									type="button"
									className="sr-btn sr-btn--icon-only"
									title={s.excludeButtonTooltip}
									aria-label={s.excludeButtonTooltip}
									onClick={handleExcludeWinner}
								>
									<BanIcon />
								</button>
							</div>
						</div>
					) : (
						<div className="sr-idle-box">
							<span className="sr-idle-hint">
								{snapshot.pool.length > 0 ? s.idleHint : s.emptyFilterDesc}
							</span>
							<button
								type="button"
								className="sr-btn sr-btn--spin"
								disabled={phase === 'spinning' || snapshot.pool.length === 0}
								onClick={startSpin}
							>
								<span className="sr-btn-wheel" ref={spinBtnWheelRef}>
									<RouletteIcon />
								</span>
								<span>{phase === 'spinning' ? s.spinningButton : s.spinButton}</span>
							</button>
						</div>
					)}
				</div>
			</div>
		</div>
	);
}

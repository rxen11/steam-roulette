import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatRollDate, wasLaunchedAfterRoll } from '../core/history.ts';
import {
	formatSelectedGenres,
	getFilterLabel,
	getGenreLabel,
	getReviewTierLabel,
	getStaleThresholdLabel,
	getStaleThresholdShortLabel,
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
	buildTriplePreviewReels,
	buildTripleSpinPlans,
	cardIndexUnderPointer,
	computeDomTargetScrollPx,
	computeTargetScrollPx,
	evaluateSpinBezier,
	pickDistinctWinners,
	type ReelPlan,
	type TapePlan,
} from '../core/roulette.ts';
import {
	clearExcludedAppIds,
	clearRollHistory,
	excludeAppId,
	getSettings,
	recordRollHistory,
	resetActiveFilters,
	subscribeSettings,
	toggleGenre,
	updateSetting,
} from '../core/settings.ts';
import { RouletteSound } from '../core/sound.ts';
import {
	getSteamLanguage,
	launchOrInstallGame,
	measureSteamWindowControlsCutout,
	openLibraryPage,
	openStorePage,
	readSteamCollections,
	readSteamLibraryGames,
	type WindowControlsCutout,
} from '../core/steam.ts';
import type {
	DrawCount,
	FilterMode,
	GameEntry,
	GenreId,
	ReviewTier,
	RouletteSettings,
	StaleThreshold,
	SteamUserCollection,
} from '../core/types.ts';
import {
	BanIcon,
	CheckIcon,
	ChevronDownIcon,
	CloseIcon,
	HistoryIcon,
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
import { CARD_GAP, CARD_WIDTH, REEL_CARD_GAP, REEL_CARD_HEIGHT } from './styles.ts';

interface RouletteModalProps {
	ownerWindow: Window;
	onClose: () => void;
}

type SpinPhase = 'idle' | 'spinning' | 'choosing' | 'landed';
type OpenDropdown = 'filter' | 'genre' | 'reviews' | null;

const FILTER_MODES: FilterMode[] = ['unplayed', 'under2h', 'stale', 'all'];
const STALE_THRESHOLDS: StaleThreshold[] = ['6m', '1y'];
const DRAW_COUNTS: DrawCount[] = [1, 3];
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
	const [triplePlans, setTriplePlans] = useState<ReelPlan[] | null>(null);
	const [lockedReels, setLockedReels] = useState<boolean[]>([]);
	const [winner, setWinner] = useState<GameEntry | null>(init.initialWinner);
	const [candidates, setCandidates] = useState<GameEntry[]>([]);
	const [showSources, setShowSources] = useState(false);
	const [showHistory, setShowHistory] = useState(false);
	const [openMenu, setOpenMenu] = useState<OpenDropdown>(null);
	const [controlsCutout, setControlsCutout] = useState<WindowControlsCutout>(() =>
		measureSteamWindowControlsCutout(ownerWindow.document),
	);

	const toolbarRef = useRef<HTMLDivElement | null>(null);
	const stageRef = useRef<HTMLDivElement | null>(null);
	const trackRef = useRef<HTMLDivElement | null>(null);
	const reelTrackRefs = useRef<(HTMLDivElement | null)[]>([]);
	const reelViewportRefs = useRef<(HTMLDivElement | null)[]>([]);
	const logoWheelRef = useRef<HTMLSpanElement | null>(null);
	const spinBtnWheelRef = useRef<HTMLSpanElement | null>(null);
	const rafRef = useRef<number | null>(null);
	const animRef = useRef<Animation | null>(null);
	const reelAnimsRef = useRef<Animation[]>([]);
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
		if (reelAnimsRef.current.length > 0) {
			for (const ra of reelAnimsRef.current) {
				try {
					ra.onfinish = null;
					ra.cancel();
				} catch {
					// Ignore animation cancel errors on unmount
				}
			}
			reelAnimsRef.current = [];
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

		const updateCutout = () =>
			setControlsCutout(measureSteamWindowControlsCutout(ownerWindow.document));
		updateCutout();
		ownerWindow.addEventListener('resize', updateCutout);

		return () => {
			ownerWindow.removeEventListener('resize', updateCutout);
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
	const triplePreview = useMemo(() => buildTriplePreviewReels(snapshot.pool, 3), [snapshot.pool]);
	const showTripleStage =
		(phase === 'choosing' && triplePlans !== null && triplePlans.length > 0) ||
		(phase !== 'landed' && settings.drawCount === 3);
	const displayedReels =
		phase === 'spinning' || phase === 'choosing'
			? triplePlans ?? triplePreview
			: triplePreview;

	// Align vertical slot reels cleanly in idle (centered) and choosing (glided upward for caption)
	useEffect(() => {
		if (!showTripleStage || phase === 'spinning' || displayedReels.length === 0) {
			return;
		}
		const raf = ownerWindow.requestAnimationFrame(() => {
			for (let r = 0; r < displayedReels.length; r++) {
				const trackEl = reelTrackRefs.current[r];
				const viewportEl = reelViewportRefs.current[r];
				const reel = displayedReels[r];
				if (!trackEl || !viewportEl || !reel) continue;
				const viewportH = viewportEl.clientHeight || 294;
				const winnerEl = trackEl.children[reel.winnerIndex] as HTMLElement | undefined;
				const cardTop = winnerEl ? winnerEl.offsetTop : reel.winnerIndex * (REEL_CARD_HEIGHT + REEL_CARD_GAP);
				const cardH = winnerEl?.offsetHeight || REEL_CARD_HEIGHT;
				const centerOffsetY = Math.max(0, cardTop + cardH / 2 - viewportH / 2);
				const liftPx = phase === 'choosing' ? Math.max(0, (viewportH - cardH) / 2 - 6) : 0;
				trackEl.style.transform = `translate3d(0, -${(centerOffsetY + liftPx).toFixed(2)}px, 0)`;
			}
		});
		return () => ownerWindow.cancelAnimationFrame(raf);
	}, [displayedReels, ownerWindow, phase, showTripleStage]);

	const alignTapeToPlan = useCallback(
		(targetPlan: TapePlan) => {
			ownerWindow.requestAnimationFrame(() => {
				const trackEl = trackRef.current;
				const stageEl = stageRef.current;
				if (!trackEl || !stageEl) return;
				const stageWidth = stageEl.clientWidth || 796;
				const winnerCardEl = trackEl.children[targetPlan.winnerIndex] as HTMLElement | undefined;
				const targetPx = winnerCardEl
					? computeDomTargetScrollPx(
							winnerCardEl.offsetLeft,
							winnerCardEl.offsetWidth,
							stageWidth,
							targetPlan.landingJitter,
						)
					: computeTargetScrollPx(
							targetPlan.winnerIndex,
							CARD_WIDTH,
							CARD_GAP,
							stageWidth,
							targetPlan.landingJitter,
						);
				trackEl.style.transform = `translate3d(-${targetPx.toFixed(2)}px, 0, 0)`;
			});
		},
		[ownerWindow],
	);

	const resetToIdle = useCallback(
		(clearSavedWinner = false) => {
			stopAnimation();
			setPhase('idle');
			setPlan(null);
			setTriplePlans(null);
			setLockedReels([]);
			setWinner(null);
			setCandidates([]);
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

	const handleSelectCandidate = useCallback(
		(chosen: GameEntry) => {
			const restoredPlan = buildRestoredPlan(snapshot.pool, chosen);
			lastWinnerIdRef.current = chosen.appid;
			lastSessionPlan = { appid: chosen.appid, plan: restoredPlan };
			updateSetting('lastWinnerAppId', chosen.appid);
			recordRollHistory(chosen.appid);
			setCandidates([]);
			setTriplePlans(null);
			setLockedReels([]);
			setPlan(restoredPlan);
			setWinner(chosen);
			setPhase('landed');
			alignTapeToPlan(restoredPlan);
		},
		[alignTapeToPlan, snapshot.pool],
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

		const isMultiDraw = curSettings.drawCount === 3;
		const picked = pickDistinctWinners(
			freshSnap.pool,
			isMultiDraw ? 3 : 1,
			lastWinnerIdRef.current,
		);
		if (picked.length === 0) return;

		const WHEEL_TOTAL_DEG = 360 * 6;

		if (isMultiDraw) {
			const nextReels = buildTripleSpinPlans(freshSnap.pool, picked);
			if (nextReels.length === 0) return;

			stopAnimation();
			setPlan(null);
			setWinner(null);
			setCandidates([]);
			setTriplePlans(nextReels);
			setLockedReels(nextReels.map(() => false));
			setPhase('spinning');

			rafRef.current = ownerWindow.requestAnimationFrame(() => {
				const maxDuration = nextReels[nextReels.length - 1].durationMs;
				const lockedSet = new Set<number>();
				const geometries = nextReels.map((reel, r) => {
					const trackEl = reelTrackRefs.current[r];
					const viewportEl = reelViewportRefs.current[r];
					const viewportH = viewportEl?.clientHeight || 294;
					const winnerEl = trackEl?.children[reel.winnerIndex] as HTMLElement | undefined;
					const firstEl = trackEl?.children[0] as HTMLElement | undefined;
					const secondEl = trackEl?.children[1] as HTMLElement | undefined;
					const cardH = winnerEl?.offsetHeight || REEL_CARD_HEIGHT;
					const gap =
						firstEl && secondEl
							? Math.max(0, secondEl.offsetTop - firstEl.offsetTop - firstEl.offsetHeight)
							: REEL_CARD_GAP;
					const stride = cardH + gap;
					const initialY = Math.max(0, stride + cardH / 2 - viewportH / 2);
					const targetY = winnerEl
						? Math.max(0, winnerEl.offsetTop + winnerEl.offsetHeight / 2 - viewportH / 2)
						: Math.max(0, reel.winnerIndex * stride + cardH / 2 - viewportH / 2);
					return { trackEl, initialY, targetY, cardH, gap, viewportH, durationMs: reel.durationMs };
				});

				const finishAllReels = () => {
					if (rafRef.current !== null) {
						ownerWindow.cancelAnimationFrame(rafRef.current);
						rafRef.current = null;
					}
					for (const ra of reelAnimsRef.current) {
						try {
							ra.onfinish = null;
							ra.cancel();
						} catch {
							// Ignore
						}
					}
					reelAnimsRef.current = [];
					for (const wa of wheelAnimsRef.current) {
						try {
							wa.cancel();
						} catch {
							// Ignore
						}
					}
					wheelAnimsRef.current = [];
					if (logoWheelRef.current) logoWheelRef.current.style.transform = 'rotate(0deg)';
					if (spinBtnWheelRef.current) spinBtnWheelRef.current.style.transform = 'rotate(0deg)';
					setLockedReels(nextReels.map(() => true));
					setCandidates(picked);
					setPhase('choosing');
					if (soundEnabledRef.current) {
						soundRef.current?.playReveal(ownerWindow);
					}
				};

				const supportsWebAnim = geometries.every((g) => g.trackEl && typeof g.trackEl.animate === 'function');
				if (supportsWebAnim) {
					const anims: Animation[] = [];
					geometries.forEach((g, r) => {
						const el = g.trackEl!;
						const fromT = `translate3d(0, -${g.initialY.toFixed(2)}px, 0)`;
						const toT = `translate3d(0, -${g.targetY.toFixed(2)}px, 0)`;
						el.style.transform = toT;
						const anim = el.animate([{ transform: fromT }, { transform: toT }], {
							duration: g.durationMs,
							easing: SPIN_EASING_CSS,
							fill: 'forwards',
						});
						anim.onfinish = () => {
							if (lockedSet.has(r) || reelAnimsRef.current.length === 0) return;
							lockedSet.add(r);
							el.style.transform = toT;
							try {
								anim.onfinish = null;
								anim.cancel();
							} catch {
								// Ignore
							}
							if (lockedSet.size >= nextReels.length) {
								finishAllReels();
							} else {
								setLockedReels((prev) => prev.map((val, idx) => (idx === r ? true : val)));
								if (g.durationMs < maxDuration && soundEnabledRef.current) {
									soundRef.current?.playTick(ownerWindow, 0.92);
								}
							}
						};
						anims.push(anim);
					});
					reelAnimsRef.current = anims;

					const wheels: Animation[] = [];
					for (const wheelEl of [logoWheelRef.current, spinBtnWheelRef.current]) {
						if (wheelEl && typeof wheelEl.animate === 'function') {
							wheels.push(
								wheelEl.animate(
									[{ transform: 'rotate(0deg)' }, { transform: `rotate(${WHEEL_TOTAL_DEG}deg)` }],
									{
										duration: maxDuration,
										easing: SPIN_EASING_CSS,
										fill: 'forwards',
									},
								),
							);
						}
					}
					wheelAnimsRef.current = wheels;

					const startTs = ownerWindow.performance.now();
					let lastTickTs = 0;
					const lastIdx = geometries.map((g) =>
						cardIndexUnderPointer(g.initialY, g.cardH, g.gap, g.viewportH),
					);
					const watchAudio = (now: number) => {
						if (reelAnimsRef.current.length === 0) return;
						let shouldTick = false;
						let tickProgress = 0;
						for (let r = 0; r < geometries.length; r++) {
							if (lockedSet.has(r)) continue;
							const g = geometries[r];
							const t = Math.min(1, Math.max(0, (now - startTs) / g.durationMs));
							const eased = evaluateSpinBezier(t);
							const curY = g.initialY + (g.targetY - g.initialY) * eased;
							const idx = cardIndexUnderPointer(curY, g.cardH, g.gap, g.viewportH);
							if (idx !== lastIdx[r]) {
								lastIdx[r] = idx;
								shouldTick = true;
								tickProgress = Math.max(tickProgress, t);
							}
						}
						if (shouldTick && soundEnabledRef.current && now - lastTickTs >= 60) {
							lastTickTs = now;
							soundRef.current?.playTick(ownerWindow, tickProgress);
						}
						if (now - startTs < maxDuration) {
							rafRef.current = ownerWindow.requestAnimationFrame(watchAudio);
						}
					};
					rafRef.current = ownerWindow.requestAnimationFrame(watchAudio);
				} else {
					const startTs = ownerWindow.performance.now();
					let lastTickTs = 0;
					const lastIdx = geometries.map((g) =>
						cardIndexUnderPointer(g.initialY, g.cardH, g.gap, g.viewportH),
					);
					const step = (now: number) => {
						const elapsed = now - startTs;
						let shouldTick = false;
						let tickProgress = 0;
						for (let r = 0; r < geometries.length; r++) {
							const g = geometries[r];
							const t = Math.min(1, Math.max(0, elapsed / g.durationMs));
							const eased = evaluateSpinBezier(t);
							const curY = g.initialY + (g.targetY - g.initialY) * eased;
							if (g.trackEl) {
								g.trackEl.style.transform = `translate3d(0, -${curY.toFixed(2)}px, 0)`;
							}
							const idx = cardIndexUnderPointer(curY, g.cardH, g.gap, g.viewportH);
							if (idx !== lastIdx[r]) {
								lastIdx[r] = idx;
								shouldTick = true;
								tickProgress = Math.max(tickProgress, t);
							}
							if (t >= 1 && !lockedSet.has(r)) {
								lockedSet.add(r);
								setLockedReels((prev) => prev.map((val, idx2) => (idx2 === r ? true : val)));
							}
						}
						const wheelT = Math.min(1, Math.max(0, elapsed / maxDuration));
						const wheelDeg = `rotate(${(WHEEL_TOTAL_DEG * evaluateSpinBezier(wheelT)).toFixed(2)}deg)`;
						if (logoWheelRef.current) logoWheelRef.current.style.transform = wheelDeg;
						if (spinBtnWheelRef.current) spinBtnWheelRef.current.style.transform = wheelDeg;
						if (shouldTick && soundEnabledRef.current && now - lastTickTs >= 60) {
							lastTickTs = now;
							soundRef.current?.playTick(ownerWindow, tickProgress);
						}
						if (lockedSet.size < geometries.length) {
							rafRef.current = ownerWindow.requestAnimationFrame(step);
						} else {
							finishAllReels();
						}
					};
					rafRef.current = ownerWindow.requestAnimationFrame(step);
				}
			});
			return;
		}

		const nextPlan = buildSpinPlan(freshSnap.pool, lastWinnerIdRef.current, Math.random, picked[0]);
		if (!nextPlan) return;

		stopAnimation();
		setTriplePlans(null);
		setLockedReels([]);
		setPlan(nextPlan);
		setWinner(null);
		setCandidates([]);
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
				recordRollHistory(nextPlan.winner.appid);
				setWinner(nextPlan.winner);
				setPhase('landed');
				if (soundEnabledRef.current) {
					soundRef.current?.playReveal(ownerWindow);
				}
			};

			// GPU-composited Web Animation (runs at native 60/120/144Hz on Chromium compositor thread)
			// Sync both header & button roulette wheels to the exact same SPIN_DURATION_MS + SPIN_EASING_CSS curve.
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
				} else if (showHistory) {
					setShowHistory(false);
				} else {
					onClose();
				}
			} else if ((ev.key === ' ' || ev.key === 'Enter') && phase !== 'spinning' && !openMenu && !showHistory) {
				const tag = (ev.target as HTMLElement | null)?.tagName;
				if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'SELECT') return;
				ev.preventDefault();
				startSpin();
			}
		};
		ownerWindow.addEventListener('keydown', onKeyDown, true);
		return () => ownerWindow.removeEventListener('keydown', onKeyDown, true);
	}, [onClose, openMenu, ownerWindow, phase, showHistory, startSpin]);

	const handleFilterChange = (mode: FilterMode) => {
		setOpenMenu(null);
		if (phase === 'spinning' || settings.filter === mode) return;
		updateSetting('filter', mode);
		resetToIdle(true);
	};

	const handleStaleThresholdChange = (threshold: StaleThreshold) => {
		setOpenMenu(null);
		if (phase === 'spinning') return;
		if (settings.staleThreshold !== threshold) {
			updateSetting('staleThreshold', threshold);
		}
		if (settings.filter !== 'stale') {
			updateSetting('filter', 'stale');
		}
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

	const handleDrawCountChange = (count: DrawCount) => {
		if (phase === 'spinning' || settings.drawCount === count) return;
		updateSetting('drawCount', count);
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

	const handleToggleHistory = () => {
		setOpenMenu(null);
		setShowSources(false);
		setShowHistory((prev) => {
			const next = !prev;
			if (next) {
				setAllApps(readSteamLibraryGames());
			}
			return next;
		});
	};

	const appsById = useMemo(() => {
		const map = new Map<number, GameEntry>();
		for (const app of allApps) {
			map.set(app.appid, app);
		}
		return map;
	}, [allApps]);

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
		stale: snapshot.stats.staleGames,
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
			style={{
				['--sr-ctrl-w' as string]: `${controlsCutout.width}px`,
				['--sr-ctrl-h' as string]: `${controlsCutout.height}px`,
			}}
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
							className={`sr-icon-btn ${showHistory ? 'sr-icon-btn--active' : ''}`}
							disabled={phase === 'spinning'}
							title={settings.rollHistory.length > 0 ? `${s.historyTooltip} (${settings.rollHistory.length})` : s.historyTooltip}
							aria-label={s.historyTooltip}
							onClick={handleToggleHistory}
						>
							<HistoryIcon />
						</button>

						<button
							type="button"
							className={`sr-icon-btn ${showSources || settings.excludedAppIds.length > 0 || settings.collectionId ? 'sr-icon-btn--active' : ''}`}
							title={s.filtersToggleTooltip}
							onClick={() => {
								setOpenMenu(null);
								setShowHistory(false);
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

				{showHistory ? (
					<div className="sr-history-view">
						<div className="sr-history-bar">
							<div className="sr-history-bar-left">
								<span className="sr-history-title">{s.historyTitle}</span>
								<span className="sr-dd-count">{settings.rollHistory.length}</span>
							</div>
							<div className="sr-history-bar-right">
								<button
									type="button"
									className="sr-reset-pill"
									disabled={settings.rollHistory.length === 0}
									onClick={clearRollHistory}
								>
									{s.historyClearButton}
								</button>
								<button
									type="button"
									className="sr-reset-pill"
									onClick={() => setShowHistory(false)}
								>
									{s.historyBackButton}
								</button>
							</div>
						</div>

						{settings.rollHistory.length === 0 ? (
							<div className="sr-history-empty">
								<p className="sr-empty-title">{s.historyEmptyTitle}</p>
								<p className="sr-empty-desc">{s.historyEmptyDesc}</p>
							</div>
						) : (
							<div className="sr-history-list">
								{settings.rollHistory.map((entry, idx) => {
									const game = appsById.get(entry.appid);
									const playedAfter = wasLaunchedAfterRoll(game, entry);
									const fallbackGame: GameEntry = game ?? {
										appid: entry.appid,
										gameId: String(entry.appid),
										name: `App ${entry.appid}`,
										appType: 1,
										minutesPlayed: 0,
										lastPlayed: 0,
										installed: false,
										isOwned: false,
										isBorrowed: false,
										isModOrShortcut: false,
										isHidden: false,
										isUnreleased: false,
										isFreeToPlay: false,
										storeTags: [],
										hasControllerSupport: false,
										reviewScore: 0,
										reviewPercentage: 0,
										releaseYear: null,
										sizeOnDiskBytes: 0,
										coverUrls: [],
									};
									return (
										<div key={`${entry.appid}-${entry.rolledAt}-${idx}`} className="sr-history-row">
											<div className="sr-history-thumb">
												<GameCover game={fallbackGame} compactFallback />
											</div>
											<div className="sr-history-meta">
												<div className="sr-history-name">{fallbackGame.name}</div>
												<div className="sr-history-sub">
													<span className="sr-history-date">{formatRollDate(entry.rolledAt, lang)}</span>
													{playedAfter && (
														<span className="sr-badge sr-badge--installed">{s.historyPlayedAfterBadge}</span>
													)}
												</div>
											</div>
											<div className="sr-history-actions">
												{game && (
													<button
														type="button"
														className={`sr-btn sr-btn--compact ${game.installed ? 'sr-btn--play' : 'sr-btn--install'}`}
														onClick={() => {
															launchOrInstallGame(game, ownerWindow);
															onClose();
														}}
													>
														{game.installed ? <PlayIcon /> : <InstallIcon />}
														<span>{game.installed ? s.playButton : s.installButton}</span>
													</button>
												)}
												<button
													type="button"
													className="sr-btn sr-btn--compact sr-btn--library"
													title={s.libraryTooltip}
													onClick={() => {
														openLibraryPage(entry.appid, ownerWindow);
														onClose();
													}}
												>
													<LibraryIcon />
													<span>{s.libraryButton}</span>
												</button>
											</div>
										</div>
									);
								})}
							</div>
						)}
					</div>
				) : (
				<>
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
								<span>
									{settings.filter === 'stale'
										? `${getFilterLabel('stale', s)} · ${getStaleThresholdShortLabel(settings.staleThreshold, s)}`
										: getFilterLabel(settings.filter, s)}
								</span>
								<span className="sr-dd-count">{filterCounts[settings.filter]}</span>
								<ChevronDownIcon className="sr-dd-chevron" />
							</button>

							{openMenu === 'filter' && (
								<div className="sr-dd-menu sr-dd-menu--filter" role="menu">
									{FILTER_MODES.map((mode) => {
										const active = settings.filter === mode;
										return (
											<div key={mode} className="sr-dd-mode-group">
												<button
													type="button"
													role="menuitemradio"
													aria-checked={active}
													className={`sr-dd-item sr-dd-item--full ${active ? 'sr-dd-item--active' : ''}`}
													onClick={() => handleFilterChange(mode)}
												>
													<span className="sr-dd-item-title">{getFilterLabel(mode, s)}</span>
													<span className="sr-dd-item-right">
														<span className="sr-dd-count">{filterCounts[mode]}</span>
														{active && <CheckIcon className="sr-dd-check" />}
													</span>
												</button>
												{mode === 'stale' && (
													<div className="sr-stale-row">
														<span className="sr-stale-label">{s.staleThresholdLabel}</span>
														<div className="sr-seg">
															{STALE_THRESHOLDS.map((th) => {
																const thActive = settings.staleThreshold === th;
																return (
																	<button
																		key={th}
																		type="button"
																		aria-pressed={thActive}
																		className={`sr-seg-btn ${thActive ? 'sr-seg-btn--active' : ''}`}
																		onClick={() => handleStaleThresholdChange(th)}
																	>
																		{getStaleThresholdLabel(th, s)}
																	</button>
																);
															})}
														</div>
													</div>
												)}
											</div>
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

						<div className="sr-drawer-seg-wrap" title={s.drawCountTooltip}>
							<span className="sr-drawer-seg-label">{s.drawCountLabel}</span>
							<div className="sr-seg">
								{DRAW_COUNTS.map((cnt) => {
									const active = settings.drawCount === cnt;
									return (
										<button
											key={cnt}
											type="button"
											disabled={phase === 'spinning'}
											aria-pressed={active}
											className={`sr-seg-btn ${active ? 'sr-seg-btn--active' : ''}`}
											onClick={() => handleDrawCountChange(cnt)}
										>
											{cnt === 3 ? s.drawCount3 : s.drawCount1}
										</button>
									);
								})}
							</div>
						</div>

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

				{/* Cover Tape / Triple Vertical Slot Stage */}
				<div
					className={`sr-stage ${phase === 'landed' && winner ? '' : 'sr-stage--expanded'} ${showTripleStage && snapshot.pool.length > 0 ? 'sr-stage--triple' : ''}`}
					ref={stageRef}
				>
					{snapshot.pool.length === 0 ? (
						<div className="sr-empty">
							<p className="sr-empty-title">
								{settings.filter === 'unplayed'
									? s.emptyUnplayedTitle
									: settings.filter === 'stale'
										? s.emptyStaleTitle
										: s.emptyFilterTitle}
							</p>
							<p className="sr-empty-desc">
								{settings.filter === 'unplayed'
									? s.emptyUnplayedDesc
									: settings.filter === 'stale'
										? s.emptyStaleDesc
										: s.emptyFilterDesc}
							</p>
							<div className="sr-empty-actions">
								{settings.filter === 'stale' && settings.staleThreshold === '1y' && (
									<button
										type="button"
										className="sr-btn sr-btn--secondary"
										onClick={() => handleStaleThresholdChange('6m')}
									>
										{s.switchToStale6m}
									</button>
								)}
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
					) : showTripleStage && displayedReels.length > 0 ? (
						<div className="sr-reels">
							{displayedReels.map((reel, r) => {
								const isLocked = phase === 'spinning' && Boolean(lockedReels[r]);
								const isChoosing = phase === 'choosing';
								const revLabel = s.formatReviewLabel(
									reel.winner.reviewScore,
									reel.winner.reviewPercentage,
								);
								return (
									<div
										key={r}
										className={`sr-reel ${isLocked ? 'sr-reel--locked' : ''} ${isChoosing ? 'sr-reel--choosing' : ''}`}
									>
										<span className="sr-reel-index">{`0${r + 1}`}</span>
										<span className="sr-reel-marker sr-reel-marker--left" />
										<span className="sr-reel-marker sr-reel-marker--right" />

										<div
											className="sr-reel-viewport"
											ref={(el) => {
												reelViewportRefs.current[r] = el;
											}}
										>
											<div
												className="sr-reel-track"
												ref={(el) => {
													reelTrackRefs.current[r] = el;
												}}
											>
												{reel.items.map((game, idx) => {
													const isReelWinner = idx === reel.winnerIndex;
													const dim = (phase !== 'spinning' || isLocked) && !isReelWinner;
													const highlightWinner = (isLocked || isChoosing || phase === 'idle') && isReelWinner;
													return (
														<div
															key={`${game.appid}-${idx}`}
															className={`sr-reel-card ${highlightWinner ? 'sr-reel-card--winner' : ''} ${dim ? 'sr-reel-card--dim' : ''}`}
														>
															<GameCover game={game} compactFallback />
														</div>
													);
												})}
											</div>
										</div>

										<div className="sr-reel-caption">
											<div className="sr-reel-title">{reel.winner.name}</div>
											<div className="sr-reel-meta">
												<span className="sr-badge">
													{s.formatPlaytime(reel.winner.minutesPlayed)}
												</span>
												{revLabel && (
													<span
														className={`sr-badge ${reel.winner.reviewScore >= 6 ? 'sr-badge--review-pos' : reel.winner.reviewScore === 5 ? 'sr-badge--review-mixed' : 'sr-badge--review-neg'}`}
													>
														{revLabel}
													</span>
												)}
											</div>
											<span className="sr-reel-cta">{s.chooseGameButton}</span>
										</div>

										{isChoosing && (
											<button
												type="button"
												className="sr-reel-hitarea"
												aria-label={`${s.chooseGameButton}: ${reel.winner.name}`}
												onClick={() => handleSelectCandidate(reel.winner)}
											/>
										)}
									</div>
								);
							})}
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
								<div className="sr-winner-actions-row">
									<button
										type="button"
										className={`sr-btn sr-btn--row1 ${winner.installed ? 'sr-btn--play' : 'sr-btn--install'}`}
										onClick={handlePrimaryAction}
									>
										{winner.installed ? <PlayIcon /> : <InstallIcon />}
										<span>{winner.installed ? s.playButton : s.installButton}</span>
									</button>

									<button type="button" className="sr-btn sr-btn--row1 sr-btn--secondary" onClick={startSpin}>
										<RefreshIcon />
										<span>{s.spinAgainButton}</span>
									</button>
								</div>

								<div className="sr-winner-actions-row">
									<button
										type="button"
										className="sr-btn sr-btn--row2 sr-btn--library"
										title={s.libraryTooltip}
										onClick={handleOpenLibrary}
									>
										<LibraryIcon />
										<span>{s.libraryButton}</span>
									</button>

									<button
										type="button"
										className="sr-btn sr-btn--row2 sr-btn--store"
										title={s.storeTooltip}
										onClick={handleOpenStore}
									>
										<StoreIcon />
										<span>{s.storeButton}</span>
									</button>

									<button
										type="button"
										className="sr-btn sr-btn--row2 sr-btn--icon-only"
										title={s.excludeButtonTooltip}
										aria-label={s.excludeButtonTooltip}
										onClick={handleExcludeWinner}
									>
										<BanIcon />
									</button>
								</div>
							</div>
						</div>
					) : phase === 'choosing' && candidates.length > 0 ? (
						<div className="sr-idle-box">
							<span className="sr-idle-hint">{s.pickHint(candidates.length)}</span>
							<div className="sr-idle-actions">
								<div className="sr-seg sr-seg--footer" title={s.drawCountTooltip}>
									{DRAW_COUNTS.map((cnt) => {
										const active = settings.drawCount === cnt;
										return (
											<button
												key={cnt}
												type="button"
												aria-pressed={active}
												className={`sr-seg-btn ${active ? 'sr-seg-btn--active' : ''}`}
												onClick={() => handleDrawCountChange(cnt)}
											>
												{cnt === 3 ? s.drawCount3 : s.drawCount1}
											</button>
										);
									})}
								</div>
								<button
									type="button"
									className="sr-btn sr-btn--secondary"
									onClick={startSpin}
								>
									<RefreshIcon />
									<span>{s.spinAgainButton}</span>
								</button>
							</div>
						</div>
					) : (
						<div className="sr-idle-box">
							<span className="sr-idle-hint">
								{snapshot.pool.length > 0 ? s.idleHint : s.emptyFilterDesc}
							</span>
							<div className="sr-idle-actions">
								<div className="sr-seg sr-seg--footer" title={s.drawCountTooltip}>
									{DRAW_COUNTS.map((cnt) => {
										const active = settings.drawCount === cnt;
										return (
											<button
												key={cnt}
												type="button"
												disabled={phase === 'spinning'}
												aria-pressed={active}
												className={`sr-seg-btn ${active ? 'sr-seg-btn--active' : ''}`}
												onClick={() => handleDrawCountChange(cnt)}
											>
												{cnt === 3 ? s.drawCount3 : s.drawCount1}
											</button>
										);
									})}
								</div>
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
						</div>
					)}
				</div>
				</>
				)}
			</div>
		</div>
	);
}

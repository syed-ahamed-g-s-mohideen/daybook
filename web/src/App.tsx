import {
    CalendarDays,
    CheckSquare,
    LayoutDashboard,
    ListChecks,
    NotebookPen,
    Plus,
    RotateCcw,
    Settings as Cog,
    Sun,
    Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { HashRouter, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { localDate } from '../../shared/dates';
import type { Settings } from '../../shared/schemas';
import { api } from './api';
import {
    bindInteractiveBookGestures,
    flushActiveTurnCleanup,
    pcHalfPageStackShadow,
    runChapterTurnAnimation,
    runCoverOpenAnimation,
    runPadFlipAnimation,
} from './bookPhysics';
import { Checklists } from './pages/Checklists';
import { Dashboard } from './pages/Dashboard';
import { MoneyPages } from './pages/Money';
import { Notes } from './pages/Notes';
import { Schedule } from './pages/Schedule';
import { SettingsPage } from './pages/Settings';
import { Tasks } from './pages/Tasks';
import { Today } from './pages/Today';
import { loadProfiles, readWorkspace, saveProfiles, slugifyProfile, writeWorkspace, type Profile } from './profiles';
import { BUTTON, CurrencyContext, QUIET_COMPACT } from './ui';
import { useData } from './useData';

type BookTheme = 'forest' | 'espresso' | 'midnight';
type CoverState = 'front' | 'open' | 'back';

const THEME_KEY = 'daybook:theme';
const BOOKMARK_KEY = 'daybook:bookmark';

const THEMES: { id: BookTheme; label: string; icon: string }[] = [
    { id: 'forest', label: 'Forest', icon: '🌿' },
    { id: 'espresso', label: 'Espresso', icon: '☕' },
    { id: 'midnight', label: 'Midnight', icon: '🌙' },
];

const LINKS = [
    { to: '/', label: 'Today', icon: Sun, tabVar: 'var(--tab-0)' },
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, tabVar: 'var(--tab-1)' },
    { to: '/schedule', label: 'Schedule', icon: CalendarDays, tabVar: 'var(--tab-2)' },
    { to: '/tasks', label: 'To-do', icon: CheckSquare, tabVar: 'var(--tab-3)' },
    { to: '/checklists', label: 'Checklists', icon: ListChecks, tabVar: 'var(--tab-4)' },
    { to: '/notes', label: 'Notes', icon: NotebookPen, tabVar: 'var(--tab-5)' },
    { to: '/money', label: 'Money', icon: Wallet, tabVar: 'var(--tab-6)' },
    { to: '/settings', label: 'Settings', icon: Cog, tabVar: 'var(--tab-7)' },
];

const RINGS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function readTheme(): BookTheme | '' {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'forest' || saved === 'espresso' || saved === 'midnight' ? saved : '';
}

/**
 * Reads the persisted silk bookmark chapter index, defaulting to Notes (5) on first visit.
 * @returns Bookmarked chapter index, or null when cleared.
 */
function readBookmark(): number | null {
    const saved = localStorage.getItem(BOOKMARK_KEY);
    if (saved === null) return 5;
    if (saved === 'none') return null;
    return Number(saved);
}

/**
 * Resolves the zero-based chapter index matching a router pathname.
 * @param pathname - Current HashRouter pathname.
 * @returns Matching chapter index in LINKS.
 */
function chapterIndexForPath(pathname: string): number {
    if (pathname.startsWith('/money')) return 6;
    const found = LINKS.findIndex((item) => item.to === pathname);
    return found >= 0 ? found : 0;
}

/**
 * @returns The routed pages inside the book sheet.
 */
function BookPages() {
    return (
        <div className="min-w-0">
            <Routes>
                <Route path="/" element={<Today />} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/schedule" element={<Schedule />} />
                <Route path="/tasks" element={<Tasks />} />
                <Route path="/checklists" element={<Checklists />} />
                <Route path="/notes" element={<Notes />} />
                <Route path="/money/*" element={<MoneyPages />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </div>
    );
}

/**
 * Header profile switcher letting a person keep separate Daybook workspaces.
 * @param props - Active workspace id, available profiles, and handlers to switch or add one.
 * @returns The profile switcher widget.
 */
function WorkspaceSwitcher({
    workspace,
    profiles,
    onSwitch,
    onCreate,
}: {
    workspace: string;
    profiles: Profile[];
    onSwitch: (id: string) => void;
    onCreate: (name: string) => void;
}) {
    const [adding, setAdding] = useState(false);
    const [name, setName] = useState('');

    /**
     * Submits a new profile name and closes the inline creator.
     * @param event - Form submission.
     */
    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const trimmed = name.trim();
        if (!trimmed) return;
        onCreate(trimmed);
        setName('');
        setAdding(false);
    };

    return (
        <div data-test="workspace-switcher" className="relative flex flex-wrap items-center gap-1.5">
            <label htmlFor="workspace-select" className="sr-only">
                Account profile
            </label>
            <select
                id="workspace-select"
                data-test="workspace-select"
                className="h-8 w-auto min-w-28 py-0 text-xs font-semibold sm:min-w-32"
                value={workspace}
                onChange={(event) => onSwitch(event.target.value)}
            >
                {profiles.map((profile) => (
                    <option key={profile.id} value={profile.id}>
                        {profile.name}
                    </option>
                ))}
            </select>
            <button
                type="button"
                data-test="new-workspace"
                className={`${QUIET_COMPACT} flex h-8 items-center gap-1 px-2.5 text-xs`}
                onClick={() => setAdding((open) => !open)}
            >
                <Plus aria-hidden className="size-3.5" />
                New
            </button>
            {adding && (
                <form
                    data-test="workspace-form"
                    onSubmit={submit}
                    className="journal-card mt-2 flex w-full flex-wrap items-center gap-1.5 rounded-xl p-2 sm:w-auto"
                >
                    <input
                        aria-label="Profile name"
                        data-test="workspace-name"
                        className="w-36 py-1 text-xs"
                        placeholder="e.g. Business"
                        required
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                    />
                    <button type="submit" data-test="workspace-create" className={`${BUTTON} px-2.5 py-1 text-xs`}>
                        Create
                    </button>
                    <button
                        type="button"
                        className={`${QUIET_COMPACT} px-2 text-xs`}
                        onClick={() => {
                            setAdding(false);
                            setName('');
                        }}
                    >
                        Cancel
                    </button>
                </form>
            )}
        </div>
    );
}

/**
 * Renders the leather Front or Back Hardcover when the PC book or Spiral Pad is closed.
 * @param props - Cover side, active profile name, theme button details, and action handlers.
 * @returns Closed leather cover card.
 */
function ClosedCoverBoard({
    which,
    isPc,
    padSide,
    profileName,
    activeTheme,
    nextThemeLabel,
    onCycleTheme,
    onOpen,
}: {
    which: 'front' | 'back';
    isPc: boolean;
    padSide: 'front' | 'back';
    profileName: string;
    activeTheme: { id: BookTheme; label: string; icon: string };
    nextThemeLabel: string;
    onCycleTheme: () => void;
    onOpen: () => void;
}) {
    const isFront = which === 'front';
    const topCaption = isPc
        ? isFront
            ? 'Hardcover Edition'
            : 'Back Cover'
        : isFront
          ? 'Spiral Edition · Front Cover'
          : 'Back Cover';
    const actionLabel = isPc
        ? isFront
            ? 'Open Journal →'
            : '← Reopen Journal'
        : isFront
          ? 'Open Journal ↑'
          : '← Turn Notebook Over';

    return (
        <div
            data-test={`closed-cover-${which}`}
            className={
                isPc
                    ? `closed-cover-board ${isFront ? 'closed-cover-front' : 'closed-cover-back'}`
                    : `${isFront && padSide === 'front' ? 'pad-front-cover-overhang' : 'relative z-10 flex-1'} flex min-h-[560px] flex-col justify-between rounded-t-xl rounded-b-lg p-6 text-center sm:rounded-t-2xl sm:rounded-b-xl sm:p-10`
            }
            style={
                isPc
                    ? undefined
                    : {
                          background: 'var(--cover-bg)',
                          color: 'var(--cover-emboss)',
                          boxShadow: 'inset 0 0 0 1.5px var(--cover-stitch), 0 8px 18px -6px rgba(15, 23, 42, 0.42)',
                      }
            }
            onClick={onOpen}
        >
            {isPc && (
                <div
                    aria-hidden
                    className={`cover-spine-ridge ${isFront ? 'cover-spine-ridge-left' : 'cover-spine-ridge-right'}`}
                />
            )}
            <div className="relative z-10 flex items-center justify-between gap-2">
                <span
                    className="font-mono text-[11px] font-semibold tracking-[0.2em] uppercase"
                    style={{ color: 'var(--cover-emboss-muted)' }}
                >
                    {topCaption}
                </span>
                <button
                    type="button"
                    data-test="theme-toggle"
                    aria-label={`Book theme: ${activeTheme.label}. Switch to ${nextThemeLabel}`}
                    title={`Switch to ${nextThemeLabel} theme`}
                    className="cover-action-btn w-[106px] justify-center !px-2.5 !py-1 !text-xs"
                    onClick={(event) => {
                        event.stopPropagation();
                        onCycleTheme();
                    }}
                >
                    <span aria-hidden>{activeTheme.icon}</span>
                    <span>{activeTheme.label}</span>
                </button>
            </div>
            <div className="cover-emboss-frame relative z-10 my-auto text-center">
                <div
                    aria-hidden
                    className="mx-auto mb-4 flex size-12 items-center justify-center rounded-xl border font-serif text-xl font-bold"
                    style={{
                        borderColor: 'var(--cover-stitch)',
                        background: 'rgba(255, 255, 255, 0.08)',
                        color: 'var(--cover-emboss)',
                    }}
                >
                    D
                </div>
                <h1 className="font-serif text-3xl font-bold tracking-tight" style={{ color: 'var(--cover-emboss)' }}>
                    Daybook
                </h1>
                <p
                    className="mt-2 font-mono text-xs tracking-[0.18em] uppercase"
                    style={{ color: 'var(--cover-emboss-muted)' }}
                >
                    {profileName}
                </p>
                <div className="mt-6">
                    <button
                        type="button"
                        data-test="open-cover"
                        className="cover-action-btn"
                        onClick={(event) => {
                            event.stopPropagation();
                            onOpen();
                        }}
                    >
                        {actionLabel}
                    </button>
                </div>
            </div>
            <div
                className="relative z-10 flex items-center justify-between font-mono text-[11px]"
                style={{ color: 'var(--cover-emboss-muted)' }}
            >
                <span>{LINKS.length} Chapters</span>
                <span>{isPc ? 'Click cover or pull edge' : 'Drag rim to turn pad over'}</span>
            </div>
        </div>
    );
}

/**
 * Loads currency and pages for the active workspace inside the interactive Open-Book & Top-Spiral Pad shell.
 * @param props - Active workspace state, theme controls, and switcher callbacks.
 * @returns The interactive book and spiral-pad app shell.
 */
function AppShell({
    workspace,
    profiles,
    theme,
    onTheme,
    onSwitch,
    onCreate,
}: {
    workspace: string;
    profiles: Profile[];
    theme: BookTheme | '';
    onTheme: (next: BookTheme) => void;
    onSwitch: (id: string) => void;
    onCreate: (name: string) => void;
}) {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const { data: settings, error, reload } = useData<Settings>('/settings');
    const currency = settings?.currency ?? 'INR';
    const ready = settings || error;

    const [isPc, setIsPc] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
    const [coverState, setCoverState] = useState<CoverState>(() => (window.location.hash === '' ? 'front' : 'open'));
    const [padSide, setPadSide] = useState<'front' | 'back'>('front');
    const [padTurnedCount, setPadTurnedCount] = useState(0);
    const [bookmarkedIdx, setBookmarkedIdx] = useState<number | null>(readBookmark);
    const [dataVersion, setDataVersion] = useState(0);

    const stageRef = useRef<HTMLDivElement>(null);
    const paperShellRef = useRef<HTMLDivElement>(null);
    const turnLayerRef = useRef<HTMLDivElement>(null);
    const navRef = useRef<HTMLElement>(null);
    const closedBoardRef = useRef<HTMLDivElement>(null);
    const closedSpRibbonRef = useRef<HTMLDivElement>(null);
    const closedTailVisRef = useRef<HTMLSpanElement>(null);
    const animTokenRef = useRef(0);

    const activeIdx = chapterIndexForPath(pathname);
    const activeTheme = THEMES.find((item) => item.id === theme) ?? THEMES[0];
    const nextTheme = THEMES[(THEMES.indexOf(activeTheme) + 1) % THEMES.length];
    const currentProfileName = profiles.find((p) => p.id === workspace)!.name;

    useEffect(() => {
        const mql = window.matchMedia('(min-width: 1024px)');
        const onChange = (ev: MediaQueryListEvent) => {
            setIsPc(ev.matches);
            if (ev.matches) setPadSide('front');
        };
        mql.addEventListener('change', onChange);
        return () => mql.removeEventListener('change', onChange);
    }, []);

    useEffect(() => {
        const onHash = () => setCoverState('open');
        window.addEventListener('hashchange', onHash);
        return () => window.removeEventListener('hashchange', onHash);
    }, []);

    /**
     * Issues a fresh animation cancellation token and returns a predicate checking if it remains current.
     * @returns Token check callback.
     */
    const nextToken = useCallback(() => {
        flushActiveTurnCleanup();
        const my = ++animTokenRef.current;
        return () => animTokenRef.current === my;
    }, []);

    /**
     * Synchronously navigates to a chapter index so outgoing/incoming DOM snapshots align frame-accurately.
     * @param idx - Target chapter index.
     */
    const navigateSync = useCallback(
        (idx: number) => {
            const clamped = Math.max(0, Math.min(LINKS.length - 1, idx));
            flushSync(() => {
                setCoverState('open');
                navigate(LINKS[clamped].to);
            });
            if (!window.location.hash) window.history.replaceState(null, '', '#/');
        },
        [navigate],
    );

    /**
     * Opens the closed Front or Back cover smoothly to the chosen chapter.
     * @param targetIdx - Optional chapter index to reveal upon opening.
     */
    const openFromCover = useCallback(
        (targetIdx?: number) => {
            const resolvedIdx = targetIdx ?? (coverState === 'back' ? LINKS.length - 1 : activeIdx);
            runCoverOpenAnimation({
                isPc,
                coverState,
                isBm: bookmarkedIdx === resolvedIdx,
                resolvedIdx,
                stageEl: stageRef.current,
                closedBoardEl: closedBoardRef.current,
                closedSpRibbonEl: closedSpRibbonRef.current,
                closedTailVisEl: closedTailVisRef.current,
                turnLayerEl: turnLayerRef.current,
                nextToken,
                navigateSync,
            });
        },
        [activeIdx, bookmarkedIdx, coverState, isPc, navigateSync, nextToken],
    );

    /**
     * Closes the book to the Front or Back leather cover.
     * @param which - Target cover ('front' or 'back').
     */
    const closeToCover = useCallback(
        (which: 'front' | 'back') => {
            nextToken();
            setPadSide('front');
            setCoverState(which);
        },
        [nextToken],
    );

    /**
     * Turns smoothly from the current chapter to another chapter with flexible paper-curl physics.
     * @param nextIdx - Destination chapter index.
     */
    const turnToChapter = useCallback(
        (nextIdx: number) => {
            if (coverState !== 'open') {
                openFromCover(nextIdx);
                return;
            }
            if (nextIdx === activeIdx) {
                if (!isPc && padSide === 'back') setPadSide('front');
                return;
            }
            runChapterTurnAnimation({
                isPc,
                padSide,
                activeIdx,
                nextIdx,
                chapters: LINKS,
                paperShellEl: paperShellRef.current,
                turnLayerEl: turnLayerRef.current,
                navEl: navRef.current,
                nextToken,
                navigateSync,
            });
        },
        [activeIdx, coverState, isPc, navigateSync, nextToken, openFromCover, padSide],
    );

    /**
     * Flips the Tablet & Phone 18px 3D spiral notebook over between Front Side and Back Side.
     * @param dir - Flip direction (+1 left-to-right, -1 right-to-left).
     */
    const flipPadSide = useCallback(
        (dir: number) => {
            const toSide = padSide === 'front' ? 'back' : 'front';
            const turned = padSide === 'front' ? (coverState === 'front' ? 0 : activeIdx) : padTurnedCount;
            runPadFlipAnimation({
                stageEl: stageRef.current,
                dir,
                bothHaveRoll: turned > 0,
                nextToken,
                applyState: () => {
                    flushSync(() => {
                        if (toSide === 'back') {
                            setPadTurnedCount(turned);
                            setPadSide('back');
                            if (turned > 0) {
                                setCoverState('open');
                                navigate(LINKS[turned - 1].to);
                            }
                        } else {
                            setPadSide('front');
                            if (coverState !== 'front') {
                                setCoverState('open');
                                navigate(LINKS[Math.min(LINKS.length - 1, turned)].to);
                            }
                        }
                    });
                },
            });
        },
        [activeIdx, coverState, navigate, nextToken, padSide, padTurnedCount],
    );

    /**
     * Sets or clears the woven crimson silk bookmark ribbon chapter index.
     * @param next - Chapter index to bookmark, or null to clear.
     */
    const toggleBookmark = useCallback((next: number | null) => {
        setBookmarkedIdx(next);
        localStorage.setItem(BOOKMARK_KEY, next === null ? 'none' : String(next));
    }, []);

    /**
     * Replaces workspace data with sample entries from the in-book header Reset control.
     */
    const resetBookData = async () => {
        if (!window.confirm('Replace everything you have added with sample data?')) return;
        await api(`/data/sample?date=${localDate(new Date())}&replace=true`, 'POST');
        await reload();
        setDataVersion((v) => v + 1);
    };

    useEffect(() => {
        return bindInteractiveBookGestures({
            stageEl: stageRef.current,
            paperShellEl: paperShellRef.current,
            turnLayerEl: turnLayerRef.current,
            navEl: navRef.current,
            isPc,
            coverState,
            padSide,
            activeIdx,
            padTurnedCount,
            bookmarkedIdx,
            chapters: LINKS,
            nextToken,
            navigateSync,
            onOpenCover: openFromCover,
            onCloseCover: closeToCover,
            onFlipPadSide: flipPadSide,
            onToggleBookmark: toggleBookmark,
        });
    }, [
        activeIdx,
        bookmarkedIdx,
        closeToCover,
        coverState,
        flipPadSide,
        isPc,
        navigateSync,
        nextToken,
        openFromCover,
        padSide,
        padTurnedCount,
        toggleBookmark,
    ]);

    const effectiveTurnedCount = padSide === 'back' ? padTurnedCount : coverState === 'front' ? 0 : activeIdx;
    const hasPadRolledTop =
        !isPc && (padSide === 'front' ? coverState === 'open' && activeIdx > 0 : effectiveTurnedCount > 0);
    const showingPadCoverBoard = !isPc && (padSide === 'front' ? coverState !== 'open' : effectiveTurnedCount === 0);

    // PC Closed Hardcover view (spine-locked 50% right for Front Cover, 50% left for Back Cover)
    if (isPc && coverState !== 'open') {
        const isFront = coverState === 'front';
        const bmCh = bookmarkedIdx !== null ? LINKS[bookmarkedIdx] : null;
        const isBmOnActive = bookmarkedIdx === activeIdx;

        return (
            <CurrencyContext.Provider value={{ currency, reload }}>
                <div ref={stageRef} className="mx-auto max-w-[1400px] px-4 py-5">
                    <div
                        className={`closed-book-stage ${isFront ? 'closed-book-stage-front' : 'closed-book-stage-back'}`}
                    >
                        <div className="closed-book-wrap">
                            <div
                                className="relative flex min-w-0 flex-1"
                                style={{
                                    perspective: '2200px',
                                    perspectiveOrigin: isFront ? '0% 50%' : '100% 50%',
                                }}
                            >
                                <div
                                    aria-hidden
                                    className={`closed-paper-block ${isFront ? 'closed-paper-block-right' : 'closed-paper-block-left'}`}
                                />
                                {bmCh && (
                                    <>
                                        <button
                                            type="button"
                                            data-test="closed-ribbon"
                                            className="closed-ribbon-hit"
                                            style={isFront ? { left: '28px' } : { right: '28px' }}
                                            aria-label={`Open bookmarked page ${bmCh.label}`}
                                            title={`Pull or click silk bookmark to open ${bmCh.label}`}
                                            onClick={() => openFromCover(bookmarkedIdx!)}
                                        />
                                        {!isBmOnActive && (
                                            <span
                                                ref={closedTailVisRef}
                                                aria-hidden
                                                className="closed-ribbon-visual silk-ribbon-fabric"
                                                style={isFront ? { left: '34px' } : { right: '34px' }}
                                            />
                                        )}
                                    </>
                                )}
                                <div
                                    ref={closedSpRibbonRef}
                                    aria-hidden
                                    className={`${isBmOnActive ? 'spine-ribbon-laid' : 'spine-ribbon-pull'} silk-ribbon-fabric pointer-events-none`}
                                    style={
                                        isBmOnActive
                                            ? {
                                                  opacity: 1,
                                                  top: 'calc(100% - 4px)',
                                                  bottom: '-22px',
                                                  zIndex: 4,
                                                  ...(isFront
                                                      ? { left: '34px', transform: 'none' }
                                                      : { right: '34px', left: 'auto', transform: 'none' }),
                                              }
                                            : { opacity: 0, top: '14px' }
                                    }
                                />
                                <div
                                    className={`closed-under-shell ${isFront ? 'closed-under-shell-front' : 'closed-under-shell-back'}`}
                                >
                                    <div className="relative h-full w-full">
                                        <div
                                            className={`book-paper relative h-full w-full ${isFront ? 'rounded-r-xl' : 'rounded-l-xl'}`}
                                        />
                                        <nav
                                            ref={navRef}
                                            aria-label="Main"
                                            className="pc-tabs-overlay pc-tabs-under-cover"
                                        >
                                            {LINKS.map(({ to, label, icon: Icon, tabVar }, index) => (
                                                <NavLink
                                                    key={to}
                                                    to={to}
                                                    end={to === '/'}
                                                    data-test={`nav-${label.toLowerCase()}`}
                                                    data-tab-idx={index}
                                                    data-side={isFront ? 'right' : 'left'}
                                                    style={
                                                        {
                                                            '--tab-ink': tabVar,
                                                            '--tab-top': `${6 + index * 76}px`,
                                                            zIndex: LINKS.length - index,
                                                        } as CSSProperties
                                                    }
                                                    className="side-bookmark"
                                                    onClick={(ev) => {
                                                        ev.preventDefault();
                                                        openFromCover(index);
                                                    }}
                                                >
                                                    <Icon aria-hidden className="size-3.5 shrink-0" />
                                                    <span>{label}</span>
                                                </NavLink>
                                            ))}
                                        </nav>
                                    </div>
                                </div>
                                <div
                                    ref={closedBoardRef}
                                    className={`closed-cover-flipper ${isFront ? 'closed-cover-flipper-front' : 'closed-cover-flipper-back'}`}
                                >
                                    <div
                                        aria-hidden
                                        className={`closed-cover-edge ${isFront ? 'closed-cover-edge-right' : 'closed-cover-edge-left'}`}
                                    />
                                    <div className="closed-face-front">
                                        <ClosedCoverBoard
                                            which={coverState}
                                            isPc
                                            padSide="front"
                                            profileName={currentProfileName}
                                            activeTheme={activeTheme}
                                            nextThemeLabel={nextTheme.label}
                                            onCycleTheme={() => onTheme(nextTheme.id)}
                                            onOpen={() => openFromCover()}
                                        />
                                    </div>
                                    <div
                                        aria-hidden
                                        className={`closed-face-back-shell ${isFront ? 'closed-face-back-shell-front' : 'closed-face-back-shell-back'}`}
                                    >
                                        <div className="book-paper h-full w-full rounded-l-xl" />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </CurrencyContext.Provider>
        );
    }

    const leftStackShadow = isPc ? pcHalfPageStackShadow('left', activeIdx, LINKS.length) : 'none';
    const rightStackShadow = isPc ? pcHalfPageStackShadow('right', activeIdx, LINKS.length) : 'none';
    const combinedPcShadow =
        leftStackShadow === 'none'
            ? rightStackShadow
            : rightStackShadow === 'none'
              ? leftStackShadow
              : `${leftStackShadow}, ${rightStackShadow}`;

    /**
     * Intercepts NavLink clicks to play the smooth paper-curl or cover-open transition.
     * @param event - Click event on chapter tab.
     * @param index - Clicked chapter index.
     */
    const handleNavClick = (event: MouseEvent<HTMLAnchorElement>, index: number) => {
        /* istanbul ignore if -- browser modifier-key shortcut passthrough */
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        turnToChapter(index);
    };

    return (
        <CurrencyContext.Provider value={{ currency, reload }}>
            <div ref={stageRef} className="mx-auto max-w-[1400px] px-1 py-1.5 sm:px-4 sm:py-5">
                <div className={isPc ? '' : 'pad-3d-stage pt-1'}>
                    <div id={isPc ? undefined : 'pad-3d-flipper'} className={isPc ? '' : 'pad-3d-flipper'}>
                        <div className={isPc ? '' : 'pad-3d-live'}>
                            {!isPc && (
                                <div
                                    data-peel={hasPadRolledTop ? 'prev' : undefined}
                                    aria-hidden
                                    className={`turned-back-wrap ${hasPadRolledTop ? '' : 'pointer-events-none'}`}
                                >
                                    {hasPadRolledTop && <div className="turned-back-page" />}
                                </div>
                            )}
                            <div className="book-cover rounded-2xl px-1.5 pt-2 pb-2 sm:rounded-3xl sm:px-5 sm:pt-2.5 sm:pb-4 lg:px-12 lg:py-3.5">
                                {isPc ? (
                                    <>
                                        <div
                                            aria-hidden
                                            data-test="close-front-cover"
                                            className="cover-close-strip cover-close-strip-left"
                                            title="Close front cover"
                                            onClick={() => closeToCover('front')}
                                        />
                                        <div
                                            aria-hidden
                                            data-test="close-back-cover"
                                            className="cover-close-strip cover-close-strip-right"
                                            title="Close back cover"
                                            onClick={() => closeToCover('back')}
                                        />
                                    </>
                                ) : (
                                    <>
                                        <div
                                            aria-hidden
                                            data-test="pad-rim-left"
                                            data-pad-side-drag="1"
                                            className="pad-side-drag-strip pad-side-drag-left"
                                            title="Drag or tap left leather rim to turn notebook over"
                                            onClick={() => flipPadSide(1)}
                                        />
                                        <div
                                            aria-hidden
                                            data-test="pad-rim-right"
                                            data-pad-side-drag="-1"
                                            className="pad-side-drag-strip pad-side-drag-right"
                                            title="Drag or tap right leather rim to turn notebook over"
                                            onClick={() => flipPadSide(-1)}
                                        />
                                    </>
                                )}

                                {!isPc && (
                                    <div aria-hidden className="spiral-bar">
                                        {RINGS.map((ring) => (
                                            <span key={ring} className="spiral-ring" />
                                        ))}
                                    </div>
                                )}

                                <div className="relative flex flex-col">
                                    <div
                                        id={isPc ? 'pc-shell' : undefined}
                                        ref={paperShellRef}
                                        style={isPc ? { boxShadow: combinedPcShadow } : undefined}
                                        className={
                                            isPc
                                                ? 'book-paper pc-spread-surface relative z-20 flex min-h-[680px] min-w-0 flex-1 flex-col rounded-xl'
                                                : `pad-shell ${showingPadCoverBoard ? 'pad-shell-board min-h-[560px]' : 'book-paper sm:min-h-[580px]'} relative z-20 flex min-w-0 flex-1 flex-col rounded-t-xl rounded-b-md sm:rounded-t-2xl`
                                        }
                                    >
                                        {hasPadRolledTop && !showingPadCoverBoard && (
                                            <div aria-hidden className="pad-top-curl-shadow" />
                                        )}

                                        {isPc && (
                                            <button
                                                type="button"
                                                data-test="spine-ribbon"
                                                className={`${bookmarkedIdx === activeIdx ? 'spine-ribbon-laid' : 'spine-ribbon-pull'} silk-ribbon-fabric`}
                                                aria-label={
                                                    bookmarkedIdx === activeIdx
                                                        ? `Bookmarked on ${LINKS[activeIdx].label}. Click to remove bookmark`
                                                        : `Bookmark ${LINKS[activeIdx].label}`
                                                }
                                                title={
                                                    bookmarkedIdx === activeIdx
                                                        ? `Bookmarked: ${LINKS[activeIdx].label}`
                                                        : `Pull down or click to bookmark ${LINKS[activeIdx].label}`
                                                }
                                            />
                                        )}

                                        {showingPadCoverBoard ? (
                                            <ClosedCoverBoard
                                                which={padSide === 'back' ? 'back' : 'front'}
                                                isPc={false}
                                                padSide={padSide}
                                                profileName={currentProfileName}
                                                activeTheme={activeTheme}
                                                nextThemeLabel={nextTheme.label}
                                                onCycleTheme={() => onTheme(nextTheme.id)}
                                                onOpen={() => {
                                                    if (padSide === 'back') flipPadSide(1);
                                                    else openFromCover(activeIdx);
                                                }}
                                            />
                                        ) : (
                                            <>
                                                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--paper-border)] px-3 pt-4 pb-2.5 sm:px-6 lg:pt-3.5">
                                                    <div className="flex items-center gap-2">
                                                        <span
                                                            aria-hidden
                                                            className="inline-flex size-6 items-center justify-center rounded-md bg-[var(--accent)] text-xs font-bold text-white"
                                                        >
                                                            D
                                                        </span>
                                                        <span className="font-serif text-lg font-bold tracking-tight text-[var(--ink)]">
                                                            Daybook
                                                        </span>
                                                    </div>
                                                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                                        <button
                                                            type="button"
                                                            data-test="theme-toggle"
                                                            aria-label={`Book theme: ${activeTheme.label}. Switch to ${nextTheme.label}`}
                                                            title={`Switch to ${nextTheme.label} theme`}
                                                            className="inline-flex h-8 w-[106px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--paper-border)] bg-[var(--paper-card)] px-2.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--paper-left)]"
                                                            onClick={() => onTheme(nextTheme.id)}
                                                        >
                                                            <span aria-hidden>{activeTheme.icon}</span>
                                                            <span>{activeTheme.label}</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            data-test="reset-book-data"
                                                            aria-label="Reset sample data"
                                                            title="Replace with sample data"
                                                            className={`${QUIET_COMPACT} inline-flex h-8 items-center gap-1 px-2.5 text-xs font-semibold`}
                                                            onClick={() => void resetBookData()}
                                                        >
                                                            <RotateCcw aria-hidden className="size-3.5" />
                                                            <span className="hidden sm:inline">Reset</span>
                                                        </button>
                                                        <WorkspaceSwitcher
                                                            workspace={workspace}
                                                            profiles={profiles}
                                                            onSwitch={onSwitch}
                                                            onCreate={onCreate}
                                                        />
                                                    </div>
                                                </header>

                                                {!isPc && padSide === 'back' && (
                                                    <div className="mx-3 mt-3 flex items-center justify-between gap-2 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-1.5 text-xs text-[var(--accent-ink)] sm:mx-6">
                                                        <span className="truncate font-semibold">
                                                            Turned page on back:{' '}
                                                            <strong>{LINKS[activeIdx].label}</strong>
                                                        </span>
                                                        <button
                                                            type="button"
                                                            data-test="pad-bring-front"
                                                            className="shrink-0 cursor-pointer rounded-md bg-[var(--accent)] px-2.5 py-0.5 text-[11px] font-bold text-white"
                                                            onClick={() => setPadSide('front')}
                                                        >
                                                            ← Open on Front
                                                        </button>
                                                    </div>
                                                )}

                                                <main className="min-w-0 flex-1 p-2.5 sm:p-6 lg:p-7">
                                                    {!settings && error && (
                                                        <p
                                                            role="alert"
                                                            data-test="currency-error"
                                                            className="mb-4 rounded-lg bg-[var(--error-bg)] px-3 py-2 text-[var(--error-ink)]"
                                                        >
                                                            Your currency could not be read, so amounts are shown in
                                                            rupees.
                                                        </p>
                                                    )}
                                                    {ready && <BookPages key={dataVersion} />}
                                                </main>
                                            </>
                                        )}

                                        {isPc ? (
                                            <>
                                                <div
                                                    aria-hidden
                                                    data-peel="prev"
                                                    className={`corner-peel corner-peel-pc-left ${activeIdx > 0 ? '' : 'corner-peel-cover-only'}`}
                                                />
                                                <div
                                                    aria-hidden
                                                    data-peel="next"
                                                    className={`corner-peel corner-peel-pc-right ${activeIdx < LINKS.length - 1 ? '' : 'corner-peel-cover-only'}`}
                                                />
                                            </>
                                        ) : (
                                            <>
                                                {hasPadRolledTop && (
                                                    <div
                                                        aria-hidden
                                                        data-peel="prev"
                                                        className="corner-peel corner-peel-pad-top"
                                                    />
                                                )}
                                                {!showingPadCoverBoard && (
                                                    <div
                                                        aria-hidden
                                                        data-peel="next"
                                                        className="corner-peel corner-peel-pad-bottom"
                                                    />
                                                )}
                                            </>
                                        )}

                                        <div
                                            ref={turnLayerRef}
                                            aria-hidden
                                            className={`curl-layer ${isPc ? 'curl-pc-layer' : 'curl-pad-layer'}`}
                                        />
                                    </div>

                                    <nav
                                        ref={navRef}
                                        aria-label="Main"
                                        className={
                                            isPc
                                                ? 'pc-tabs-overlay'
                                                : `pad-bottom-tabs ${coverState === 'front' && padSide === 'front' ? 'pad-tabs-under-cover' : ''}`
                                        }
                                    >
                                        {LINKS.map(({ to, label, icon: Icon, tabVar }, index) => {
                                            const isLeftPc = isPc && index < activeIdx;
                                            const isTopLeftPc = isLeftPc && index === activeIdx - 1;
                                            const hideOnPad =
                                                !isPc && padSide === 'back' && index >= effectiveTurnedCount;
                                            const spacing = 78;
                                            return (
                                                <NavLink
                                                    key={to}
                                                    to={to}
                                                    end={to === '/'}
                                                    data-test={`nav-${label.toLowerCase()}`}
                                                    data-tab-idx={index}
                                                    data-side={isPc ? (isLeftPc ? 'left' : 'right') : undefined}
                                                    style={
                                                        {
                                                            '--tab-ink': tabVar,
                                                            '--tab-top': `${14 + index * spacing}px`,
                                                            '--tab-h': '82px',
                                                            zIndex: isPc
                                                                ? isLeftPc
                                                                    ? index + 1
                                                                    : LINKS.length - index
                                                                : undefined,
                                                        } as CSSProperties
                                                    }
                                                    className={
                                                        isPc
                                                            ? `side-bookmark ${isTopLeftPc ? 'is-top-left' : ''}`
                                                            : `bottom-bookmark ${hideOnPad ? 'is-hidden-slot' : ''}`
                                                    }
                                                    onClick={(event) => handleNavClick(event, index)}
                                                >
                                                    <Icon aria-hidden className="size-3 shrink-0 sm:size-3.5" />
                                                    <span className="max-w-full truncate">{label}</span>
                                                </NavLink>
                                            );
                                        })}
                                    </nav>
                                </div>
                            </div>
                        </div>
                        {!isPc && <div aria-hidden className="pad-3d-rig" />}
                    </div>
                </div>
            </div>
        </CurrencyContext.Provider>
    );
}

/**
 * @returns The app: an interactive hardcover book & spiral-pad shell, theme & profile switchers, and chapters.
 */
export function App() {
    const [workspace, setWorkspace] = useState(readWorkspace);
    const [profiles, setProfiles] = useState<Profile[]>(() => loadProfiles(workspace));
    const [theme, setTheme] = useState<BookTheme | ''>(readTheme);

    useEffect(() => {
        if (theme) document.documentElement.dataset.theme = theme;
        else delete document.documentElement.dataset.theme;
    }, [theme]);

    /**
     * Switches the active book cover theme and saves it in localStorage.
     * @param next - Book theme to apply.
     */
    const chooseTheme = (next: BookTheme) => {
        localStorage.setItem(THEME_KEY, next);
        setTheme(next);
    };

    /**
     * Switches the active profile workspace and reloads the shell cleanly.
     * @param id - Workspace id to activate.
     */
    const switchWorkspace = (id: string) => {
        writeWorkspace(id);
        setWorkspace(id);
    };

    /**
     * Creates a new profile workspace with a unique slug and activates it.
     * @param name - Display name for the new profile.
     */
    const createWorkspace = (name: string) => {
        const id = slugifyProfile(
            name,
            profiles.map((profile) => profile.id),
        );
        const next = [...profiles, { id, name }];
        saveProfiles(next);
        setProfiles(next);
        switchWorkspace(id);
    };

    return (
        <HashRouter>
            <AppShell
                key={workspace}
                workspace={workspace}
                profiles={profiles}
                theme={theme}
                onTheme={chooseTheme}
                onSwitch={switchWorkspace}
                onCreate={createWorkspace}
            />
        </HashRouter>
    );
}

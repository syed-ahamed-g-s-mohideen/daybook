import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import type { Due } from '../../shared/budget';
import { addMonths, localDate } from '../../shared/dates';
import type { Currency } from '../../shared/money';
import { api } from './api';
import { BookModal, type ModalRequest } from './BookModal';
import { ConfirmDialog, type Question } from './ConfirmDialog';
import {
    bindInteractiveBookGestures,
    flushActiveTurnCleanup,
    runChapterTurnAnimation,
    runCoverCloseAnimation,
    runCoverOpenAnimation,
    runPadCoverCloseAnimation,
    runPadFlipAnimation,
    runSubPageTurnAnimation,
    type BookMoves,
    type ChapterMeta,
} from './bookPhysics';
import {
    ProfileDropdown,
    MONEY_PAGES,
    TODAY_PAGES,
    useChapterSpread,
    type DashRange,
    type SubPageKey,
    type SubPagesState,
    type ViewportMode,
} from './BookSpreads';
import { pcHalfPageStackShadow } from './foldGeometry';
import { holdRowFocus } from './focus';
import { useBook } from './useBook';
import {
    loadProfiles,
    loadWorkspaceMeta,
    readWorkspace,
    saveProfiles,
    saveWorkspaceMeta,
    slugifyProfile,
    writeWorkspace,
    type Profile,
    type WorkspaceMeta,
} from './profiles';

export const CHAPTERS: ChapterMeta[] = [
    { to: '/', label: 'Today', num: '01', icon: '☀️', tabVar: 'var(--tab-0)' },
    { to: '/dashboard', label: 'Dashboard', num: '02', icon: '📊', tabVar: 'var(--tab-1)' },
    { to: '/schedule', label: 'Schedule', num: '03', icon: '📅', tabVar: 'var(--tab-2)' },
    { to: '/notes', label: 'Notes', num: '04', icon: '📌', tabVar: 'var(--tab-3)' },
    { to: '/money', label: 'Money', num: '05', icon: '💳', tabVar: 'var(--tab-4)' },
];

/** Chapters with pages that have their own address, by where the chapter is in the book. */
const ADDRESSED: Record<number, { key: 'today' | 'moneyPage'; pages: { to: string; label: string }[] }> = {
    0: { key: 'today', pages: TODAY_PAGES },
    4: { key: 'moneyPage', pages: MONEY_PAGES },
};

/**
 * Finds the page an address belongs to.
 * @param path - Address after the "#".
 * @returns Position of the chapter, or -1 when there is none, and which of its pages it is.
 */
function placeOf(path: string) {
    for (const [idx, { key, pages }] of Object.entries(ADDRESSED)) {
        const page = pages.findIndex(({ to }) => to === path);
        if (page >= 0) return { idx: Number(idx), sub: { [key]: page } };
    }
    return { idx: CHAPTERS.findIndex(({ to }) => to === path), sub: {} };
}

/**
 * Finds which page of a chapter is open.
 * @param idx - Position of the chapter.
 * @param subPages - The page that each chapter was left at.
 * @returns Its address and label.
 */
function pageAt(idx: number, subPages: SubPagesState) {
    const place = ADDRESSED[idx];
    return place ? place.pages[subPages[place.key]] : CHAPTERS[idx];
}

type BookTheme = 'forest' | 'espresso' | 'midnight';
type CoverState = 'front' | 'open' | 'back';

const THEME_CYCLE: { id: BookTheme; label: string; icon: string }[] = [
    { id: 'forest', label: 'Forest', icon: '🌿' },
    { id: 'espresso', label: 'Espresso', icon: '☕' },
    { id: 'midnight', label: 'Midnight', icon: '🌙' },
];

const THEME_KEY = 'daybook:theme';
const BOOKMARK_KEY = 'daybook:bookmark';
const LAST_PAGE_KEY = 'daybook:last-page';

/**
 * Loads the theme that was picked, or the one that suits the device.
 * @returns Valid book theme id.
 */
function loadTheme(): BookTheme {
    const saved = localStorage.getItem(THEME_KEY);
    const picked = THEME_CYCLE.find(({ id }) => id === saved);
    // Until the person picks one, the book is dark where the device is.
    return picked?.id ?? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'midnight' : 'forest');
}

/**
 * Loads the persisted silk-ribbon bookmarked chapter index (defaults to 0 = Today).
 * @returns Chapter index or null when unplaced.
 */
function loadBookmark(): number | null {
    const raw = localStorage.getItem(BOOKMARK_KEY);
    if (raw === null) return 0;
    if (raw === 'none') return null;
    // It was a number before it was an address.
    const idx = CHAPTERS.findIndex(({ to }, index) => raw === to || raw === String(index));
    return Math.max(0, idx);
}

/**
 * Says whether a form lets the person choose an account. Without the list it would offer to make a new one, so it opens
 * once the accounts are there.
 * @param request - What was asked for.
 * @returns Whether it waits for the accounts.
 */
function needsAccounts(request: ModalRequest): boolean {
    return request.type === 'tx' || request.type === 'bill';
}

/**
 * Resolves viewport layout mode from window innerWidth.
 * @returns 'pc' (>= 1024px), 'tablet' (640..1023px), or 'phone' (< 640px).
 */
function detectViewportMode(): ViewportMode {
    if (window.innerWidth >= 1024) return 'pc';
    return window.innerWidth >= 640 ? 'tablet' : 'phone';
}

/**
 * Renders the PC vertical chapter bookmark tabs along the left or right outer margin.
 * @param props - Side, active chapter index, and click handler.
 * @returns Accessible navigation column of 5 die-cut chapter tabs.
 */
function PcSideTabs({
    side,
    highlightIdx,
    onSelectTab,
}: {
    side: 'left' | 'right';
    highlightIdx: number;
    onSelectTab: (idx: number) => void;
}) {
    const isLeft = side === 'left';
    return (
        <nav
            className={`diary-tabs-col ${isLeft ? 'diary-tabs-col-left' : 'diary-tabs-col-right'}`}
            aria-label={isLeft ? 'Turned chapter tabs' : 'Upcoming chapter tabs'}
        >
            {CHAPTERS.map((ch, idx) => {
                const visible = isLeft ? idx < highlightIdx : idx >= highlightIdx;
                const isActive = !isLeft && idx === highlightIdx;
                const isTopLeft = isLeft && idx === highlightIdx - 1;
                const topPx = 16 + idx * 105;
                const zIdx = isLeft ? idx + 1 : CHAPTERS.length - idx;
                return (
                    <button
                        key={`${side}-${ch.to}`}
                        type="button"
                        data-tab={idx}
                        data-tab-side={side}
                        data-test={visible ? `pc-tab-${ch.label.toLowerCase()}` : undefined}
                        aria-current={isActive ? 'page' : undefined}
                        aria-hidden={!visible}
                        tabIndex={visible ? 0 : -1}
                        className={`side-bookmark ${isLeft ? 'side-bookmark-left' : 'side-bookmark-right'} ${isActive ? 'active' : ''} ${isTopLeft ? 'is-top-left' : ''} ${visible ? '' : 'is-hidden-slot'}`}
                        style={{
                            ['--tab-ink' as string]: ch.tabVar,
                            top: `${topPx}px`,
                            zIndex: zIdx,
                        }}
                        onClick={() => onSelectTab(idx)}
                    >
                        <span className="tab-icon" aria-hidden>
                            {ch.icon}
                        </span>
                        <span>{ch.label}</span>
                    </button>
                );
            })}
        </nav>
    );
}

/**
 * Renders the Open-Book Hardcover Spread (PC) and 3D Top-Spiral Notebook Pad (Tablet & Phone).
 * @param props - Active workspace, profiles, and profile management callbacks.
 * @returns Complete interactive book shell.
 */
function BookShell({
    workspace,
    profiles,
    onSwitchProfile,
    onCreateProfile,
}: {
    workspace: string;
    profiles: Profile[];
    onSwitchProfile: (id: string) => void;
    onCreateProfile: (name: string, icon: string) => void;
}) {
    const location = useLocation();
    const navigate = useNavigate();

    const [mode, setMode] = useState<ViewportMode>(detectViewportMode);
    const [theme, setTheme] = useState<BookTheme>(loadTheme);
    const [bookmarkedIdx, setBookmarkedIdx] = useState<number | null>(loadBookmark);
    const [coverState, setCoverState] = useState<CoverState>(() =>
        window.location.hash === '' || window.location.hash === '#' ? 'front' : 'open',
    );
    const [padSide, setPadSide] = useState<'front' | 'back'>('front');
    const [padBackIdx, setPadBackIdx] = useState(0);

    const today = localDate(new Date());
    const { data, parts, error, setError, refresh, showAgendaFrom } = useBook();
    const [agendaFrom, setAgendaFrom] = useState('');
    const errorRef = useRef<HTMLDivElement | null>(null);
    const [meta, setMeta] = useState<WorkspaceMeta>(() => loadWorkspaceMeta(workspace));
    const [openProfileDd, setOpenProfileDd] = useState(location.state === 'settings'); // the profile menu holds them
    const [modalReq, setModalReq] = useState<ModalRequest | null>(null);
    const [question, setQuestion] = useState<Question | null>(null);
    const [notice, setNotice] = useState('');
    const runningRef = useRef(new Set<string>());

    // Chapter filter & sub-page states
    const [subPages, setSubPages] = useState<SubPagesState>(() => ({
        today: 0,
        schedule: 0,
        pinnedNotes: 0,
        notes: 0,
        money: 0,
        moneyPage: 0,
        ...placeOf(location.pathname).sub,
    }));
    const [selectedAccount, setSelectedAccount] = useState('all');
    const [dashRange, setDashRange] = useState<DashRange>('month');
    const [dashFrom, setDashFrom] = useState(() => `${addMonths(today, -1).slice(0, 7)}-01`);
    const [dashTo, setDashTo] = useState(today);
    const [moneyMonth, setMoneyMonth] = useState(() => today.slice(0, 7));
    const [moneyKind, setMoneyKind] = useState('all');
    const [moneyCategory, setMoneyCategory] = useState('all');
    const [noteSearch, setNoteSearch] = useState('');

    const stageRef = useRef<HTMLDivElement | null>(null);
    const paperShellRef = useRef<HTMLDivElement | null>(null);
    const turnLayerRef = useRef<HTMLDivElement | null>(null);
    const padNavRef = useRef<HTMLElement | null>(null);
    const closedBoardRef = useRef<HTMLDivElement | null>(null);
    const closedSpRibbonRef = useRef<HTMLDivElement | null>(null);
    const closedTailVisRef = useRef<HTMLSpanElement | null>(null);
    const animTokenRef = useRef(0);

    const isPc = mode === 'pc';
    const isPhone = mode === 'phone';
    const [syncRouteIdx, setSyncRouteIdx] = useState(() => placeOf(location.pathname).idx);
    const [lastPathname, setLastPathname] = useState(location.pathname);
    if (location.pathname !== lastPathname) {
        setLastPathname(location.pathname);
        const { idx, sub } = placeOf(location.pathname);
        if (idx >= 0) setSyncRouteIdx(idx);
        setSubPages((prev) => ({ ...prev, ...sub }));
    }
    const frontIdx = syncRouteIdx;
    const padTurnedCount = coverState === 'back' ? CHAPTERS.length : coverState === 'front' ? 0 : frontIdx;
    const safeBackIdx = padTurnedCount > 0 ? Math.min(padBackIdx, padTurnedCount - 1) : 0;
    const displayedIdx = !isPc && padSide === 'back' ? safeBackIdx : frontIdx;

    const activeProfile = profiles.find((p) => p.id === workspace)!;
    const curThemeObj = THEME_CYCLE.find((t) => t.id === theme)!;
    const nextThemeObj = THEME_CYCLE[(THEME_CYCLE.indexOf(curThemeObj) + 1) % THEME_CYCLE.length];

    const nextAnimToken = () => {
        flushActiveTurnCleanup();
        animTokenRef.current += 1;
        const tok = animTokenRef.current;
        return () => animTokenRef.current === tok;
    };

    useEffect(() => {
        const onResize = () => setMode(detectViewportMode());
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    useEffect(() => {
        const onHashChange = () => {
            if (window.location.hash !== '' && window.location.hash !== '#') {
                setCoverState('open');
                setPadSide('front');
            }
        };
        window.addEventListener('hashchange', onHashChange);
        return () => window.removeEventListener('hashchange', onHashChange);
    }, []);

    useEffect(() => {
        document.documentElement.dataset.theme = theme;
    }, [theme]);

    useEffect(() => {
        document.title = coverState === 'open' ? `${pageAt(displayedIdx, subPages).label} · Daybook` : 'Daybook';
    }, [displayedIdx, coverState, subPages]);

    useEffect(() => {
        if (coverState === 'open') sessionStorage.setItem(LAST_PAGE_KEY, location.pathname);
    }, [coverState, location.pathname]);

    const updateMeta = (updater: (prev: WorkspaceMeta) => WorkspaceMeta) => {
        setMeta((prev) => {
            const next = updater(prev);
            saveWorkspaceMeta(workspace, next);
            return next;
        });
    };

    const cycleTheme = () => {
        const next = nextThemeObj.id;
        setTheme(next);
        localStorage.setItem(THEME_KEY, next);
    };

    const saveBookmark = (next: number | null) => {
        setBookmarkedIdx(next);
        localStorage.setItem(BOOKMARK_KEY, next === null ? 'none' : CHAPTERS[next].to);
    };

    const showChapter = (targetIdx: number) => {
        const clamped = Math.max(0, Math.min(CHAPTERS.length - 1, targetIdx));
        flushSync(() => {
            setCoverState('open');
            if (!isPc && padSide === 'back') {
                setPadBackIdx(clamped);
            } else {
                setSyncRouteIdx(clamped);
            }
        });
    };

    const addressOf = (idx: number) => pageAt(idx, subPages).to;

    /**
     * Shows a chapter and gives it its address.
     * @param idx - Position of the chapter.
     * @param isSameTurn - Whether it is a further page of one turn, which is one step for the Back button.
     */
    const navigateSync = (idx: number, isSameTurn?: boolean) => {
        showChapter(idx);
        if (isPc || padSide !== 'back') void navigate(addressOf(idx), { replace: isSameTurn });
    };

    const showCover = (state: CoverState) => {
        flushSync(() => {
            setPadSide('front');
            setCoverState(state);
        });
    };

    // A control that has gone, such as the tab of a turned page, leaves the focus nowhere. The open tab or the button
    // of the closed cover takes it.
    const isKeyboardUsed = useRef(false);
    const keepFocus = () => {
        if (!isKeyboardUsed.current || !document.activeElement!.matches('body, .is-hidden-slot')) return;
        // A closed book shows its tabs as well, so its button is looked for first.
        const next = ['[data-cover-action]:not(.curl-layer *)', '[data-tab][aria-current="page"]'];
        const found = next.map((selector) => stageRef.current!.querySelector<HTMLElement>(selector));
        found.find(Boolean)!.focus({ preventScroll: true });
    };

    const openFromCover = (targetIdx?: number, startDeg = 0) => {
        const fallback = coverState === 'front' ? 0 : CHAPTERS.length - 1;
        const resolved = Math.max(0, Math.min(CHAPTERS.length - 1, targetIdx ?? fallback));
        setOpenProfileDd(false);
        runCoverOpenAnimation({
            isPc,
            coverState,
            isBm: bookmarkedIdx === resolved,
            resolvedIdx: resolved,
            startDeg,
            stageEl: stageRef.current,
            closedBoardEl: closedBoardRef.current,
            closedSpRibbonEl: closedSpRibbonRef.current,
            closedTailVisEl: closedTailVisRef.current,
            turnLayerEl: turnLayerRef.current,
            chapters: CHAPTERS,
            nextToken: nextAnimToken,
            navigateSync: (idx) => {
                flushSync(() => {
                    setPadSide('front');
                    setCoverState('open');
                    setSyncRouteIdx(idx);
                });
                void navigate(addressOf(idx));
            },
        });
    };

    const closeToCover = (which: 'front' | 'back') => {
        flushActiveTurnCleanup();
        setOpenProfileDd(false);
        if (isPc) {
            runCoverCloseAnimation({
                paperShellEl: paperShellRef.current,
                which,
                profileName: activeProfile.name,
                profileIcon: activeProfile.icon,
                themeLabel: curThemeObj.label,
                themeIcon: curThemeObj.icon,
                activeIdx: frontIdx,
                isBm: bookmarkedIdx === frontIdx,
                chapters: CHAPTERS,
                nextToken: nextAnimToken,
                commitClose: () => showCover(which),
            });
            return;
        }
        runPadCoverCloseAnimation({
            stageEl: stageRef.current,
            which,
            activeIdx: frontIdx,
            chapters: CHAPTERS,
            nextToken: nextAnimToken,
            commitClose: () => showCover(which),
        });
    };

    const selectChapter = (nextIdx: number) => {
        setOpenProfileDd(false);
        if (coverState !== 'open') {
            openFromCover(nextIdx);
            return;
        }
        if (!isPc && padSide === 'back') {
            if (nextIdx === safeBackIdx) {
                runPadFlipAnimation({
                    stageEl: stageRef.current,
                    dir: 1,
                    bothHaveRoll: padTurnedCount > 0 && padTurnedCount < CHAPTERS.length,
                    nextToken: nextAnimToken,
                    applyState: () => {
                        flushSync(() => {
                            setPadSide('front');
                            setCoverState('open');
                            void navigate(addressOf(nextIdx));
                        });
                    },
                });
                return;
            }
            runChapterTurnAnimation({
                isPc: false,
                padSide: 'back',
                activeIdx: safeBackIdx,
                nextIdx,
                chapters: CHAPTERS,
                stageEl: stageRef.current,
                paperShellEl: paperShellRef.current,
                turnLayerEl: turnLayerRef.current,
                navEl: padNavRef.current,
                nextToken: nextAnimToken,
                navigateSync,
                onTurned: keepFocus,
            });
            return;
        }
        if (nextIdx === frontIdx) return;
        runChapterTurnAnimation({
            isPc,
            padSide: 'front',
            activeIdx: frontIdx,
            nextIdx,
            chapters: CHAPTERS,
            stageEl: stageRef.current,
            paperShellEl: paperShellRef.current,
            turnLayerEl: turnLayerRef.current,
            navEl: padNavRef.current,
            nextToken: nextAnimToken,
            navigateSync,
            onTurned: keepFocus,
        });
    };

    const showOtherPadSide = () => {
        flushSync(() => {
            setPadSide(padSide === 'front' ? 'back' : 'front');
            if (padSide === 'front' && padTurnedCount > 0) setPadBackIdx(padTurnedCount - 1);
        });
    };

    const flipPadOver = (dir: number) => {
        setOpenProfileDd(false);
        runPadFlipAnimation({
            stageEl: stageRef.current,
            dir,
            bothHaveRoll: padTurnedCount > 0 && padTurnedCount < CHAPTERS.length,
            nextToken: nextAnimToken,
            applyState: showOtherPadSide,
        });
    };

    const handleSubPageTurn = (key: SubPageKey, delta: number) => {
        const forward = delta > 0;
        runSubPageTurnAnimation({
            isPc,
            forward,
            activeIdx: displayedIdx,
            chapters: CHAPTERS,
            stageEl: stageRef.current,
            paperShellEl: paperShellRef.current,
            turnLayerEl: turnLayerRef.current,
            nextToken: nextAnimToken,
            applySubPage: () => {
                const page = Math.max(0, subPages[key] + delta);
                flushSync(() => {
                    setSubPages((prev) => ({ ...prev, [key]: page }));
                });
                // A page on the back of the pad has no address, since the address belongs to the front.
                if (key === ADDRESSED[displayedIdx]?.key && (isPc || padSide === 'front')) {
                    void navigate(pageAt(displayedIdx, { ...subPages, [key]: page }).to);
                }
            },
        });
    };

    // What a drag calls. It is read at that moment, so the drag handlers need not be put on again at every render.
    const book = useRef<BookMoves>(null!);
    useLayoutEffect(() => {
        book.current = {
            nextToken: nextAnimToken,
            navigateSync,
            onShowChapter: showChapter,
            onOpenCover: openFromCover,
            onCoverState: (state) => {
                setOpenProfileDd(false);
                showCover(state);
            },
            onCloseCover: closeToCover,
            onTurnPadOver: showOtherPadSide,
            onToggleBookmark: saveBookmark,
        };
    });

    const { name: profileName, icon: profileIcon } = activeProfile;
    const { label: themeLabel, icon: themeIcon } = curThemeObj;
    useEffect(
        () =>
            bindInteractiveBookGestures({
                stageEl: stageRef.current,
                paperShellEl: paperShellRef.current,
                turnLayerEl: turnLayerRef.current,
                navEl: padNavRef.current,
                closedBoardEl: closedBoardRef.current,
                closedSpRibbonEl: closedSpRibbonRef.current,
                closedTailVisEl: closedTailVisRef.current,
                isPc,
                coverState,
                padSide,
                activeIdx: displayedIdx,
                padTurnedCount,
                bookmarkedIdx,
                chapters: CHAPTERS,
                book,
                profileName,
                profileIcon,
                themeLabel,
                themeIcon,
            }),
        [
            isPc,
            coverState,
            padSide,
            displayedIdx,
            padTurnedCount,
            bookmarkedIdx,
            profileName,
            profileIcon,
            themeLabel,
            themeIcon,
        ],
    );

    // A page that is turned to starts at its top.
    useLayoutEffect(() => {
        stageRef.current!.querySelectorAll('#pc-left, #pc-right, #pad-live').forEach((page) => {
            page.scrollTop = 0;
        });
    }, [displayedIdx, padSide, subPages]);

    // A failure is told at the top of the page, which can be scrolled away.
    useEffect(() => {
        if (error) errorRef.current!.scrollIntoView({ block: 'nearest' });
    }, [error]);

    const wasMoved = useRef(false);
    useEffect(() => {
        if (wasMoved.current) keepFocus();
        wasMoved.current = true;
    }, [coverState, padSide]);

    // CRUD action handlers
    /**
     * Saves a change and loads the pages again, also when it was refused, since another window may have been first.
     * A second press on the same thing is ignored until that is done.
     * @param key - What is being changed.
     * @param change - Sends the change.
     * @param done - What to say afterwards.
     * @returns Whether it was saved.
     */
    const runAction = async (key: string, change: () => Promise<unknown>, done = '') => {
        if (runningRef.current.has(key)) return false;
        runningRef.current.add(key);
        setNotice('');
        const keepRow = holdRowFocus();
        let failure = '';
        try {
            await change();
        } catch (err) {
            failure = (err as Error).message;
        }
        await refresh(failure);
        // Drawn at once, because the focus can move only to what is there.
        flushSync(() => setNotice(failure ? '' : done));
        if (isKeyboardUsed.current) keepRow();
        runningRef.current.delete(key);
        return !failure;
    };

    const sampleDataPath = () => `/data/sample?date=${localDate(new Date())}`;

    // Without "replace" the server refuses when another window has added something in the meantime.
    const handleLoadSample = () => {
        void runAction('data', () => api(sampleDataPath(), 'POST'));
    };

    const handleResetSample = () => {
        setQuestion({
            text: 'Replace everything in this journal with sample data?',
            yes: 'Replace everything',
            no: 'Cancel',
            onYes: () => void runAction('data', () => api(`${sampleDataPath()}&replace=true`, 'POST')),
        });
    };

    const handleClearWorkspace = () => {
        setOpenProfileDd(false);
        setQuestion({
            text: `Delete everything in ${activeProfile.name}?`,
            yes: 'Delete everything',
            no: 'Cancel',
            onYes: () => void runAction('data', () => api('/data', 'DELETE'), 'Everything was deleted'),
        });
    };

    const handleChangeCurrency = (currency: Currency) => {
        setOpenProfileDd(false);
        void runAction('currency', () => api('/settings', 'PUT', { currency }));
    };

    const handleMarkBillPaid = (bill: Due) => {
        void runAction(`pay ${bill.recurringId} ${bill.due}`, () =>
            api('/transactions', 'POST', {
                date: localDate(new Date()),
                kind: bill.kind,
                amount: bill.amount,
                accountId: bill.accountId,
                category: bill.category,
                note: bill.name,
                recurringId: bill.recurringId,
                due: bill.due,
            }),
        );
    };

    const handleReorderNote = (draggedId: string, targetId: string | null, targetPinned: boolean) => {
        const dragged = data.notes.find((n) => n.id === draggedId);
        if (!dragged) return;
        const orderIndex = new Map(meta.noteOrder.map((id, i) => [id, i]));
        const ids = [...data.notes]
            .sort((a, b) => (orderIndex.get(a.id) ?? 9999) - (orderIndex.get(b.id) ?? 9999))
            .map((n) => n.id)
            .filter((id) => id !== draggedId);
        if (targetId && ids.includes(targetId)) {
            ids.splice(ids.indexOf(targetId), 0, draggedId);
        } else {
            ids.push(draggedId);
        }
        updateMeta((m) => ({ ...m, noteOrder: ids }));
        if (dragged.pinned !== targetPinned) {
            void runAction(`pin ${dragged.id}`, () => api(`/notes/${dragged.id}`, 'PATCH', { pinned: targetPinned }));
        }
    };

    const spread = useChapterSpread({
        tabIndex: displayedIdx,
        mode,
        data,
        parts,
        onRetry: () => void refresh(),
        meta,
        profileName: activeProfile.name,
        subPages,
        onSubPageTurn: handleSubPageTurn,
        agendaFrom,
        onChangeAgendaFrom: (iso) => {
            const from = iso === today ? '' : iso;
            setAgendaFrom(from);
            setSubPages((prev) => ({ ...prev, schedule: 0 }));
            showAgendaFrom(from);
        },
        onOpenModal: (req) => {
            setOpenProfileDd(false);
            if (needsAccounts(req) && parts.accounts === 'failed') {
                setError('Your accounts could not be loaded. Press Retry, then try again.');
                return;
            }
            setModalReq(req);
        },
        onLoadSample: handleLoadSample,
        onMarkBillPaid: handleMarkBillPaid,
        onDeleteRecurring: (id) => void runAction(`delete ${id}`, () => api(`/recurring/${id}`, 'DELETE')),
        onToggleTask: (todo) =>
            void runAction(`tick ${todo.id}`, () => api(`/todos/${todo.id}`, 'PATCH', { done: !todo.done })),
        onDeleteTask: (id) => void runAction(`delete ${id}`, () => api(`/todos/${id}`, 'DELETE')),
        onSave: runAction,
        onDeleteEvent: (id) => void runAction(`delete ${id}`, () => api(`/events/${id}`, 'DELETE')),
        onToggleNotePin: (note) =>
            void runAction(`pin ${note.id}`, () => api(`/notes/${note.id}`, 'PATCH', { pinned: !note.pinned })),
        onDeleteNote: (id) => void runAction(`delete ${id}`, () => api(`/notes/${id}`, 'DELETE')),
        onReorderNote: handleReorderNote,
        onDeleteTransaction: (id) => void runAction(`delete ${id}`, () => api(`/transactions/${id}`, 'DELETE')),
        selectedAccount,
        onSelectAccount: setSelectedAccount,
        dashRange,
        onChangeDashRange: setDashRange,
        dashFrom,
        dashTo,
        onChangeDashFrom: setDashFrom,
        onChangeDashTo: setDashTo,
        moneyMonth,
        onChangeMoneyMonth: (ym) => {
            setMoneyMonth(ym);
            setSubPages((s) => ({ ...s, money: 0 }));
        },
        moneyKind,
        onChangeMoneyKind: (k) => {
            setMoneyKind(k);
            setSubPages((s) => ({ ...s, money: 0 }));
        },
        moneyCategory,
        onChangeMoneyCategory: (c) => {
            setMoneyCategory(c);
            setSubPages((s) => ({ ...s, money: 0 }));
        },
        noteSearch,
        onChangeNoteSearch: (q) => {
            setNoteSearch(q);
            setSubPages((s) => ({ ...s, pinnedNotes: 0, notes: 0 }));
        },
    });

    const activeCh = CHAPTERS[displayedIdx];

    const themeButton = (
        <button
            type="button"
            data-test="theme-toggle"
            title={`Switch to ${nextThemeObj.label} theme`}
            aria-label={`Book theme: ${curThemeObj.label}. Switch to ${nextThemeObj.label}`}
            className="book-dd-trigger shrink-0 justify-center whitespace-nowrap text-xs sm:min-w-[118px] sm:text-sm"
            onClick={cycleTheme}
        >
            <span aria-hidden>{curThemeObj.icon}</span>
            <span className="hidden sm:inline">{curThemeObj.label}</span>
        </button>
    );

    const resetButton = (
        <button
            type="button"
            data-test="reset-data"
            title="Reset journal to sample data"
            aria-label="Reset journal to sample data"
            className="book-dd-trigger shrink-0 text-xs sm:text-sm"
            onClick={handleResetSample}
        >
            <span aria-hidden>↺</span>
            <span className="hidden md:inline">Reset</span>
        </button>
    );

    const profileDropdown = (
        <ProfileDropdown
            profiles={profiles}
            workspace={workspace}
            currency={data.settings.currency}
            isOpen={openProfileDd}
            onToggle={() => setOpenProfileDd((v) => !v)}
            onSwitchProfile={(id) => {
                setOpenProfileDd(false);
                onSwitchProfile(id);
            }}
            onChangeCurrency={handleChangeCurrency}
            onNewProfile={() => {
                setOpenProfileDd(false);
                setModalReq({ type: 'profile' });
            }}
            onClearWorkspace={handleClearWorkspace}
        />
    );

    const noticeLine = (
        <p
            role="status"
            data-test="status"
            className={
                notice
                    ? 'mb-2.5 rounded-xl bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)]'
                    : ''
            }
        >
            {notice}
        </p>
    );

    const errorBanner = error ? (
        <div
            ref={errorRef}
            role="alert"
            data-test="error"
            className="mb-2.5 flex items-center justify-between gap-2 rounded-xl bg-[var(--error-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--error-ink)]"
        >
            <span>{error}</span>
            <button
                type="button"
                data-test="retry-load"
                className="shrink-0 cursor-pointer underline"
                onClick={() => void refresh()}
            >
                Try again
            </button>
        </div>
    ) : null;

    const renderStaticPill = (icon: string, label: string, extraClass = '') => (
        <span className={`book-dd-trigger pointer-events-none shrink-0 text-xs sm:text-sm ${extraClass}`} aria-hidden>
            <span className="flex min-w-0 items-center gap-1.5 truncate">
                <span className="shrink-0">{icon}</span>
                <span className="truncate">{label}</span>
            </span>
        </span>
    );

    const renderStaticProfilePill = () => (
        <span
            className="book-dd-trigger pointer-events-none w-full max-w-[150px] text-xs sm:max-w-[205px] sm:text-sm"
            aria-hidden
        >
            <span className="flex min-w-0 items-center gap-1.5 truncate">
                <span className="shrink-0">{activeProfile.icon}</span>
                <span className="truncate">{activeProfile.name}</span>
            </span>
            <svg
                className="dd-chev h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
            >
                <path d="m6 9 6 6 6-6" />
            </svg>
        </span>
    );

    const renderPcLeftHalf = (interactive: boolean) => (
        <>
            <div className="mb-3 flex shrink-0 flex-nowrap items-center justify-between gap-2 border-b border-[var(--paper-border)] pb-2">
                <div className="flex shrink-0 items-center gap-2">
                    <span
                        className="inline-flex h-6 w-6 items-center justify-center rounded-md text-xs font-bold text-white shadow-xs"
                        style={{ background: 'var(--accent-btn)' }}
                        aria-hidden
                    >
                        D
                    </span>
                    {interactive ? (
                        <h1 className="font-serif text-base font-bold tracking-tight">Daybook</h1>
                    ) : (
                        <span className="font-serif text-base font-bold tracking-tight">Daybook</span>
                    )}
                    <span className="font-mono text-[11px] tracking-widest uppercase opacity-60">
                        · Ch {activeCh.num}
                    </span>
                </div>
                <div className="flex min-w-0 items-center gap-1.5">
                    {interactive ? profileDropdown : renderStaticProfilePill()}
                </div>
            </div>
            {interactive && noticeLine}
            {interactive && errorBanner}
            <div className="flex min-h-0 flex-1 flex-col">{spread.left}</div>
        </>
    );

    const renderPcRightHalf = (interactive: boolean) => (
        <>
            <div className="mb-3 flex shrink-0 flex-nowrap items-center justify-between gap-2 border-b border-[var(--paper-border)] pb-2">
                <span className="truncate font-mono text-[11px] tracking-widest uppercase text-[var(--ink-muted)]">
                    {activeCh.label} · {activeProfile.name}
                </span>
                <div className="flex shrink-0 items-center gap-1.5">
                    {interactive
                        ? themeButton
                        : renderStaticPill(
                              curThemeObj.icon,
                              curThemeObj.label,
                              'justify-center whitespace-nowrap sm:min-w-[118px]',
                          )}
                    {interactive ? resetButton : renderStaticPill('↺', 'Reset')}
                    <span className="rounded border border-[var(--paper-border)] bg-[var(--paper-card)] px-1.5 py-0.5 font-mono text-[11px] whitespace-nowrap text-[var(--ink-muted)]">
                        p. {Number(activeCh.num) * 2 - 1}–{Number(activeCh.num) * 2}
                    </span>
                </div>
            </div>
            <div className="flex min-h-0 flex-1 flex-col">{spread.right}</div>
        </>
    );

    const extraCategories = [
        ...new Set([...Object.keys(meta.categoryIcons), ...data.transactions.map((t) => t.category)]),
    ];

    // -------------------------------------------------------------------------
    // RENDER: PC CLOSED HARDCOVER (FRONT OR BACK)
    // -------------------------------------------------------------------------
    const renderPcClosedStage = (which: 'front' | 'back') => {
        const isFront = which === 'front';
        const bmCh = bookmarkedIdx !== null ? CHAPTERS[bookmarkedIdx] : null;
        const isBmOnPreview = bookmarkedIdx === frontIdx;
        const underSide = isFront ? 'right' : 'left';
        const swingSide = isFront ? 'left' : 'right';

        return (
            <main className={`closed-book-stage ${isFront ? 'closed-book-stage-front' : 'closed-book-stage-back'}`}>
                <div className="closed-book-wrap">
                    <div
                        className="relative flex min-w-0 flex-1"
                        style={{ perspective: '2200px', perspectiveOrigin: isFront ? '0% 50%' : '100% 50%' }}
                    >
                        <div
                            className={`closed-paper-block ${isFront ? 'closed-paper-block-right' : 'closed-paper-block-left'}`}
                            aria-hidden
                        />

                        {bmCh && (
                            <>
                                <button
                                    type="button"
                                    data-test="closed-ribbon"
                                    className="closed-ribbon-hit"
                                    style={isFront ? { left: '28px' } : { right: '28px' }}
                                    aria-label={`Pull crimson silk bookmark ribbon to open ${bmCh.label}`}
                                    title={`Pull or click silk bookmark to open ${bmCh.label}`}
                                    onClick={() => {
                                        // eslint-disable-next-line react-hooks/refs -- event handler reads DOM refs only on click
                                        openFromCover(bookmarkedIdx!);
                                    }}
                                />
                                {!isBmOnPreview && (
                                    <span
                                        ref={closedTailVisRef}
                                        className="closed-ribbon-visual silk-ribbon-fabric"
                                        style={isFront ? { left: '34px' } : { right: '34px' }}
                                        aria-hidden
                                    />
                                )}
                                <span
                                    className="closed-ribbon-tip"
                                    style={isFront ? { left: '14px' } : { right: '14px' }}
                                    aria-hidden
                                >
                                    🔖 {bmCh.label}
                                </span>
                            </>
                        )}

                        {isBmOnPreview ? (
                            <div
                                ref={closedSpRibbonRef}
                                id="pc-closed-spine-ribbon"
                                className="spine-ribbon-laid silk-ribbon-fabric pointer-events-none"
                                style={{
                                    opacity: 1,
                                    top: 'calc(100% - 4px)',
                                    bottom: '-22px',
                                    zIndex: 4,
                                    ...(isFront
                                        ? { left: '34px', transform: 'none' }
                                        : { right: '34px', left: 'auto', transform: 'none' }),
                                }}
                                aria-hidden
                            />
                        ) : (
                            <div
                                ref={closedSpRibbonRef}
                                id="pc-closed-spine-ribbon"
                                className="spine-ribbon-pull silk-ribbon-fabric pointer-events-none"
                                style={{
                                    opacity: 0,
                                    top: '14px',
                                    ...(isFront
                                        ? { left: '0', transform: 'translate3d(-50%, 0, 2.5px)' }
                                        : { right: '0', left: 'auto', transform: 'translate3d(50%, 0, 2.5px)' }),
                                }}
                                aria-hidden
                            />
                        )}

                        <div
                            className={`closed-under-shell ${isFront ? 'closed-under-shell-front' : 'closed-under-shell-back'}`}
                        >
                            <div className="relative h-full w-full">
                                {/* The cover hides the page, but not its tabs, which open the book at their chapter. */}
                                <div
                                    id="pc-closed-under"
                                    aria-hidden
                                    inert
                                    className={`flex h-full w-full flex-col overflow-hidden p-5 xl:p-6 ${isFront ? 'paper-sheet-right rounded-r-lg' : 'paper-sheet-left rounded-l-lg'}`}
                                    style={{
                                        boxShadow: pcHalfPageStackShadow(underSide, frontIdx, CHAPTERS.length),
                                    }}
                                >
                                    {isFront ? renderPcRightHalf(false) : renderPcLeftHalf(false)}
                                </div>
                                <PcSideTabs side={underSide} highlightIdx={frontIdx} onSelectTab={openFromCover} />
                            </div>
                        </div>

                        <div
                            ref={closedBoardRef}
                            id="pc-closed-board"
                            data-test={`closed-cover-${which}`}
                            className={`closed-cover-flipper ${isFront ? 'closed-cover-flipper-front' : 'closed-cover-flipper-back'}`}
                        >
                            <div
                                className={`closed-cover-edge ${isFront ? 'closed-cover-edge-right' : 'closed-cover-edge-left'}`}
                                aria-hidden
                            />
                            <div className="closed-face-front">
                                <div
                                    className={`closed-cover-board ${isFront ? 'closed-cover-front' : 'closed-cover-back'}`}
                                    onClick={() => openFromCover()}
                                >
                                    {isFront ? (
                                        <>
                                            <div className="cover-spine-ridge cover-spine-ridge-left" aria-hidden />
                                            <div className="relative z-10 flex items-center justify-between gap-2">
                                                <span
                                                    className="font-mono text-[11px] font-semibold tracking-[0.22em] uppercase"
                                                    style={{ color: 'var(--cover-emboss-muted)' }}
                                                >
                                                    Est. 2026 · Hardcover
                                                </span>
                                                <button
                                                    type="button"
                                                    data-test="theme-toggle"
                                                    className="cover-action-btn !px-3 !py-1 !text-xs"
                                                    title="Switch cover leather theme"
                                                    onClick={(ev) => {
                                                        ev.stopPropagation();
                                                        cycleTheme();
                                                    }}
                                                >
                                                    <span aria-hidden>{curThemeObj.icon}</span>
                                                    <span>{curThemeObj.label}</span>
                                                </button>
                                            </div>
                                            <div className="cover-emboss-frame relative z-10 my-auto text-center">
                                                <div
                                                    className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border font-serif text-2xl font-bold shadow-inner"
                                                    style={{
                                                        borderColor: 'var(--cover-stitch)',
                                                        background: 'rgba(255, 255, 255, 0.08)',
                                                        color: 'var(--cover-emboss)',
                                                    }}
                                                >
                                                    D
                                                </div>
                                                <h1
                                                    className="font-serif text-4xl font-bold tracking-tight"
                                                    style={{ color: 'var(--cover-emboss)' }}
                                                >
                                                    Daybook
                                                </h1>
                                                <p
                                                    className="mt-2 font-mono text-xs tracking-[0.24em] uppercase"
                                                    style={{ color: 'var(--cover-emboss-muted)' }}
                                                >
                                                    Ledger · Schedule · Sticky Notes
                                                </p>
                                                <div
                                                    className="mx-auto my-6 h-px w-24"
                                                    style={{ background: 'var(--cover-stitch)' }}
                                                />
                                                <div
                                                    className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold"
                                                    style={{
                                                        borderColor: 'var(--cover-stitch)',
                                                        background: 'rgba(0, 0, 0, 0.14)',
                                                        color: 'var(--cover-emboss)',
                                                    }}
                                                >
                                                    <span aria-hidden>{activeProfile.icon}</span>
                                                    <span>{activeProfile.name}</span>
                                                </div>
                                                <div className="mt-7">
                                                    <button
                                                        type="button"
                                                        data-cover-action
                                                        data-test="open-journal-btn"
                                                        className="cover-action-btn"
                                                        onClick={(ev) => {
                                                            ev.stopPropagation();
                                                            openFromCover(0);
                                                        }}
                                                    >
                                                        <span>Open Journal</span>
                                                        <span aria-hidden>→</span>
                                                    </button>
                                                </div>
                                            </div>
                                            <div
                                                className="relative z-10 flex items-center justify-between font-mono text-[11px]"
                                                style={{ color: 'var(--cover-emboss-muted)' }}
                                            >
                                                <span>5 Chapters · 10 Pages</span>
                                                <span>Drag right edge or click cover</span>
                                            </div>
                                        </>
                                    ) : (
                                        <>
                                            <div className="cover-spine-ridge cover-spine-ridge-right" aria-hidden />
                                            <div className="relative z-10 flex items-center justify-between gap-2">
                                                <button
                                                    type="button"
                                                    data-test="theme-toggle"
                                                    className="cover-action-btn !px-3 !py-1 !text-xs"
                                                    title="Switch cover leather theme"
                                                    onClick={(ev) => {
                                                        ev.stopPropagation();
                                                        cycleTheme();
                                                    }}
                                                >
                                                    <span aria-hidden>{curThemeObj.icon}</span>
                                                    <span>{curThemeObj.label}</span>
                                                </button>
                                                <span
                                                    className="font-mono text-[11px] font-semibold tracking-[0.22em] uppercase"
                                                    style={{ color: 'var(--cover-emboss-muted)' }}
                                                >
                                                    Back Cover
                                                </span>
                                            </div>
                                            <div className="cover-emboss-frame relative z-10 my-auto text-center">
                                                <div
                                                    className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border font-serif text-xl font-bold"
                                                    style={{
                                                        borderColor: 'var(--cover-stitch)',
                                                        background: 'rgba(255, 255, 255, 0.06)',
                                                        color: 'var(--cover-emboss)',
                                                    }}
                                                >
                                                    D
                                                </div>
                                                <h1
                                                    className="font-serif text-2xl font-bold tracking-tight"
                                                    style={{ color: 'var(--cover-emboss)' }}
                                                >
                                                    {activeProfile.name}
                                                </h1>
                                                <p
                                                    className="mt-1.5 font-mono text-xs tracking-[0.2em] uppercase"
                                                    style={{ color: 'var(--cover-emboss-muted)' }}
                                                >
                                                    End of Chapters · 2026
                                                </p>
                                                <div className="mt-7">
                                                    <button
                                                        type="button"
                                                        data-cover-action
                                                        data-test="reopen-journal-btn"
                                                        className="cover-action-btn"
                                                        onClick={(ev) => {
                                                            ev.stopPropagation();
                                                            openFromCover(CHAPTERS.length - 1);
                                                        }}
                                                    >
                                                        <span aria-hidden>←</span>
                                                        <span>Reopen Journal</span>
                                                    </button>
                                                </div>
                                            </div>
                                            <div
                                                className="relative z-10 flex items-center justify-between font-mono text-[11px]"
                                                style={{ color: 'var(--cover-emboss-muted)' }}
                                            >
                                                <span>Drag left edge or click cover</span>
                                                <span>Daybook Edition</span>
                                            </div>
                                        </>
                                    )}
                                </div>
                            </div>

                            <div
                                aria-hidden
                                inert
                                className={`closed-face-back-shell ${isFront ? 'closed-face-back-shell-front' : 'closed-face-back-shell-back'}`}
                            >
                                <div className="relative h-full w-full">
                                    <div
                                        id="pc-closed-back-page"
                                        className={`flex h-full w-full flex-col overflow-hidden p-5 xl:p-6 ${isFront ? 'paper-sheet-left rounded-l-lg' : 'paper-sheet-right rounded-r-lg'}`}
                                        style={{
                                            boxShadow: pcHalfPageStackShadow(swingSide, frontIdx, CHAPTERS.length),
                                        }}
                                    >
                                        {isFront ? renderPcLeftHalf(false) : renderPcRightHalf(false)}
                                    </div>
                                    <div id="pc-closed-swing-tabs">
                                        <PcSideTabs
                                            side={swingSide}
                                            highlightIdx={frontIdx}
                                            onSelectTab={openFromCover}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </main>
        );
    };

    // -------------------------------------------------------------------------
    // RENDER: TABLET & PHONE SPIRAL PAD (FRONT, BACK, & CLOSED COVERS)
    // -------------------------------------------------------------------------
    const renderSpiralPad = () => {
        const ringCount = isPhone ? 7 : 12;
        const hasRolledTop =
            padSide === 'front'
                ? coverState === 'open'
                    ? frontIdx > 0
                    : coverState === 'back'
                : padTurnedCount > 0 && padTurnedCount < CHAPTERS.length;
        const padCanPullDown =
            padSide === 'front'
                ? coverState === 'open' || coverState === 'back'
                : padTurnedCount > 0 && padTurnedCount < CHAPTERS.length;
        const padCanPullUp = padSide === 'front' ? coverState === 'front' || coverState === 'open' : padTurnedCount > 0;
        const showingBoard = padSide === 'front' ? coverState !== 'open' : padTurnedCount === 0;
        const underClosedFront = padSide === 'front' && coverState === 'front';

        // The rolled page at the top and the corner under it do the same.
        const pullTopDown = () => {
            if (padSide === 'front') {
                if (coverState === 'back') openFromCover(CHAPTERS.length - 1);
                else if (frontIdx > 0) selectChapter(frontIdx - 1);
                else closeToCover('front');
            } else if (safeBackIdx + 1 < padTurnedCount) {
                selectChapter(safeBackIdx + 1);
            }
        };

        const renderPadClosedBoard = (which: 'front' | 'back', withOverhang: boolean) => {
            const isFrontBoard = which === 'front';
            const topLabel = isFrontBoard
                ? 'Spiral Edition · Front Cover'
                : padSide === 'back'
                  ? 'Back Cover'
                  : 'Inside Back Cover';
            const subHint = isFrontBoard
                ? 'Pull bottom cover up, tap a peeking tab, or click cover'
                : padSide === 'back'
                  ? 'No chapters folded to the back yet'
                  : 'All 5 chapters rolled over to the back side';
            const btnText = isFrontBoard
                ? 'Open Journal ↑'
                : padSide === 'back'
                  ? '← Turn Notebook Over'
                  : 'Pull Last Page Down ↓';

            const handleBoardClick = () => {
                if (isFrontBoard) openFromCover(0);
                else if (padSide === 'back') flipPadOver(1);
                else openFromCover(CHAPTERS.length - 1);
            };

            return (
                <div
                    data-test={`closed-cover-${which}`}
                    className={`${withOverhang ? 'pad-front-cover-overhang' : 'relative z-10 flex-1'} flex min-h-0 cursor-pointer flex-col justify-between rounded-t-xl rounded-b-lg p-6 text-center sm:rounded-t-2xl sm:rounded-b-xl sm:p-10`}
                    style={{
                        background: 'var(--cover-bg)',
                        color: 'var(--cover-emboss)',
                        boxShadow: 'inset 0 0 0 1.5px var(--cover-stitch), 0 8px 18px -6px rgba(15, 23, 42, 0.42)',
                    }}
                    onClick={handleBoardClick}
                >
                    <div className="flex items-center justify-between gap-2">
                        <span
                            className="font-mono text-[10.5px] tracking-[0.2em] uppercase"
                            style={{ color: 'var(--cover-emboss-muted)' }}
                        >
                            {topLabel}
                        </span>
                        <button
                            type="button"
                            data-test="theme-toggle"
                            className="cover-action-btn !px-2.5 !py-1 !text-[11px]"
                            onClick={(ev) => {
                                ev.stopPropagation();
                                cycleTheme();
                            }}
                        >
                            {curThemeObj.icon} {curThemeObj.label}
                        </button>
                    </div>
                    <div className="cover-emboss-frame my-auto">
                        <div
                            className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border font-serif text-xl font-bold"
                            style={{ borderColor: 'var(--cover-stitch)', background: 'rgba(255,255,255,0.08)' }}
                        >
                            D
                        </div>
                        <h1 className="font-serif text-3xl font-bold tracking-tight">Daybook</h1>
                        <p
                            className="mt-1.5 font-mono text-[11px] tracking-[0.2em] uppercase"
                            style={{ color: 'var(--cover-emboss-muted)' }}
                        >
                            {activeProfile.icon} {activeProfile.name}
                        </p>
                        <p className="mt-4 text-xs" style={{ color: 'var(--cover-emboss-muted)' }}>
                            {subHint}
                        </p>
                        <div className="mt-5">
                            <button
                                type="button"
                                data-cover-action
                                data-test={isFrontBoard ? 'open-journal-btn' : 'pad-cover-action'}
                                className="cover-action-btn"
                                onClick={(ev) => {
                                    ev.stopPropagation();
                                    handleBoardClick();
                                }}
                            >
                                <span>{btnText}</span>
                            </button>
                        </div>
                    </div>
                    <div
                        className="flex items-center justify-between font-mono text-[10.5px]"
                        style={{ color: 'var(--cover-emboss-muted)' }}
                    >
                        <span>5 Chapters</span>
                        <span>Drag side rim to turn pad over</span>
                    </div>
                </div>
            );
        };

        return (
            <main className="pad-3d-stage mx-auto max-w-[860px] pt-2">
                <div id="pad-3d-flipper" className="pad-3d-flipper">
                    <div className="pad-3d-live">
                        <button
                            type="button"
                            data-peel={hasRolledTop ? 'prev' : undefined}
                            data-test="rolled-page"
                            disabled={!hasRolledTop}
                            aria-label="Pull rolled page down"
                            aria-hidden={!hasRolledTop}
                            className={`turned-back-wrap block w-auto ${hasRolledTop ? '' : 'pointer-events-none'}`}
                            onClick={pullTopDown}
                        >
                            {hasRolledTop && <span className="turned-back-page" />}
                        </button>

                        <div className="book-cover rounded-2xl px-3.5 pt-2 pb-3 sm:rounded-3xl sm:px-5 sm:pt-2.5 sm:pb-4">
                            <button
                                type="button"
                                aria-label="Turn the notebook over by its left edge"
                                className="pad-side-drag-strip pad-side-drag-left"
                                data-pad-side-drag="1"
                                data-test="pad-flip-left"
                                title="Drag or click left leather rim to turn notebook over"
                                onClick={() => {
                                    flipPadOver(1);
                                }}
                            />
                            <button
                                type="button"
                                aria-label="Turn the notebook over by its right edge"
                                className="pad-side-drag-strip pad-side-drag-right"
                                data-pad-side-drag="-1"
                                data-test="pad-flip-right"
                                title="Drag or click right leather rim to turn notebook over"
                                onClick={() => {
                                    flipPadOver(-1);
                                }}
                            />

                            <div className="spiral-bar" aria-hidden>
                                {Array.from({ length: ringCount }, (_, i) => (
                                    <span key={i} className="spiral-ring" />
                                ))}
                            </div>

                            <div className="flex flex-col">
                                <div
                                    ref={paperShellRef}
                                    className={`pad-shell ${showingBoard ? 'pad-shell-board' : ''} relative flex h-[640px] min-w-0 flex-col overflow-visible rounded-t-xl rounded-b-md sm:h-[660px] sm:rounded-t-2xl`}
                                >
                                    {hasRolledTop && !showingBoard && (
                                        <div className="pad-top-curl-shadow" aria-hidden />
                                    )}

                                    {padSide === 'front' ? (
                                        coverState === 'front' ? (
                                            renderPadClosedBoard('front', true)
                                        ) : coverState === 'back' ? (
                                            renderPadClosedBoard('back', false)
                                        ) : (
                                            <section
                                                id="pad-live"
                                                className={`paper-sheet-single relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto rounded-t-xl rounded-b-md sm:rounded-t-2xl ${isPhone ? 'p-3 pt-6' : 'p-4 pt-7'} pb-0`}
                                            >
                                                <div className="mb-3 flex shrink-0 flex-nowrap items-center justify-between gap-1 border-b border-[var(--paper-border)] pb-2">
                                                    <div className="flex min-w-0 shrink-0 items-center gap-1.5">
                                                        <span
                                                            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold text-white shadow-xs sm:h-7 sm:w-7 sm:rounded-lg"
                                                            style={{ background: 'var(--accent-btn)' }}
                                                            aria-hidden
                                                        >
                                                            D
                                                        </span>
                                                        <div className="leading-tight">
                                                            <h1 className="inline font-serif text-sm font-bold tracking-tight sm:text-base">
                                                                Daybook
                                                            </h1>
                                                            {!isPhone && (
                                                                <span className="ml-1.5 font-mono text-[10.5px] text-[var(--ink-muted)]">
                                                                    {activeCh.label}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <div className="flex min-w-0 items-center gap-1 sm:gap-1.5">
                                                        {themeButton}
                                                        {resetButton}
                                                        {profileDropdown}
                                                    </div>
                                                </div>
                                                {noticeLine}
                                                {errorBanner}
                                                <div
                                                    className={`flex min-h-0 flex-1 flex-col ${isPhone ? 'gap-3' : 'gap-4'}`}
                                                >
                                                    <div className="flex shrink-0 flex-col">{spread.left}</div>
                                                    <div className="flex min-h-0 flex-1 flex-col border-t border-[var(--paper-border)] pt-3">
                                                        {spread.right}
                                                        {/* Keeps the last row clear of the page corner, also when the page scrolls. */}
                                                        <div className="h-9 shrink-0" />
                                                    </div>
                                                </div>
                                            </section>
                                        )
                                    ) : padTurnedCount === 0 ? (
                                        renderPadClosedBoard('back', true)
                                    ) : (
                                        <section
                                            id="pad-live"
                                            className={`paper-sheet-single relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto rounded-t-xl rounded-b-md sm:rounded-t-2xl ${isPhone ? 'p-3 pt-6' : 'p-4 pt-7'} pb-0`}
                                        >
                                            <div className="mb-3 flex shrink-0 flex-nowrap items-center justify-between gap-1 border-b border-[var(--paper-border)] pb-2">
                                                <div className="flex min-w-0 shrink-0 items-center gap-1.5">
                                                    <span
                                                        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold text-white shadow-xs sm:h-7 sm:w-7 sm:rounded-lg"
                                                        style={{ background: 'var(--accent-btn)' }}
                                                        aria-hidden
                                                    >
                                                        D
                                                    </span>
                                                    <div className="leading-tight">
                                                        <h1 className="inline font-serif text-sm font-bold tracking-tight sm:text-base">
                                                            Daybook
                                                        </h1>
                                                        {!isPhone && (
                                                            <span className="ml-1.5 font-mono text-[10.5px] text-[var(--ink-muted)]">
                                                                Turned · {activeCh.label}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="flex min-w-0 items-center gap-1 sm:gap-1.5">
                                                    {themeButton}
                                                    {resetButton}
                                                    {profileDropdown}
                                                </div>
                                            </div>
                                            <div
                                                data-test="pad-back-banner"
                                                className="mb-2.5 flex items-center justify-between gap-2 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 py-1.5 text-xs text-[var(--accent-ink)]"
                                            >
                                                <span className="truncate font-semibold">
                                                    Turned page on back:{' '}
                                                    <strong>
                                                        {activeCh.icon} {activeCh.label}
                                                    </strong>
                                                </span>
                                                <button
                                                    type="button"
                                                    data-test="pad-bring-front"
                                                    className="shrink-0 cursor-pointer rounded-md px-2.5 py-0.5 text-[11px] font-bold text-white"
                                                    style={{ background: 'var(--accent-btn)' }}
                                                    onClick={() => selectChapter(safeBackIdx)}
                                                >
                                                    ← Open on Front
                                                </button>
                                            </div>
                                            {noticeLine}
                                            {errorBanner}
                                            <div
                                                className={`flex min-h-0 flex-1 flex-col ${isPhone ? 'gap-3' : 'gap-4'}`}
                                            >
                                                <div className="flex shrink-0 flex-col">{spread.left}</div>
                                                <div className="flex min-h-0 flex-1 flex-col border-t border-[var(--paper-border)] pt-3">
                                                    {spread.right}
                                                    {/* Keeps the last row clear of the page corner, also when the page scrolls. */}
                                                    <div className="h-9 shrink-0" />
                                                </div>
                                            </div>
                                        </section>
                                    )}

                                    {padCanPullDown && (
                                        <button
                                            type="button"
                                            data-peel="prev"
                                            data-test="peel-prev"
                                            aria-label="Pull down from top"
                                            className="corner-peel corner-peel-pad-top"
                                            onClick={pullTopDown}
                                        />
                                    )}
                                    {padCanPullUp && (
                                        <button
                                            type="button"
                                            data-peel="next"
                                            data-test="peel-next"
                                            aria-label="Pull bottom edge up"
                                            className={`corner-peel corner-peel-pad-bottom ${showingBoard ? 'corner-peel-cover-only' : ''}`}
                                            style={underClosedFront ? { zIndex: 34 } : undefined}
                                            onClick={() => {
                                                if (padSide === 'front') {
                                                    if (coverState === 'front') openFromCover(0);
                                                    else if (frontIdx < CHAPTERS.length - 1)
                                                        selectChapter(frontIdx + 1);
                                                    else closeToCover('back');
                                                } else if (safeBackIdx > 0) {
                                                    selectChapter(safeBackIdx - 1);
                                                }
                                            }}
                                        />
                                    )}
                                    <div
                                        ref={turnLayerRef}
                                        id="turn-layer"
                                        aria-hidden
                                        inert
                                        className="curl-layer curl-pad-layer"
                                    />
                                </div>

                                <nav
                                    ref={padNavRef}
                                    className={`pad-bottom-tabs ${underClosedFront ? 'pad-tabs-under-cover' : ''}`}
                                    aria-label="Diary section index tabs"
                                >
                                    {CHAPTERS.map((ch, idx) => {
                                        const onThisSide =
                                            padSide === 'front' ? idx >= padTurnedCount : idx < padTurnedCount;
                                        const isActive =
                                            onThisSide &&
                                            (padSide === 'front'
                                                ? coverState === 'open' && idx === frontIdx
                                                : idx === safeBackIdx);
                                        return (
                                            <button
                                                key={ch.to}
                                                type="button"
                                                data-tab={idx}
                                                data-test={onThisSide ? `pad-tab-${ch.label.toLowerCase()}` : undefined}
                                                aria-current={isActive ? 'page' : undefined}
                                                aria-hidden={!onThisSide}
                                                tabIndex={onThisSide ? 0 : -1}
                                                className={`bottom-bookmark ${isActive ? 'active' : ''} ${onThisSide ? '' : 'is-hidden-slot'}`}
                                                style={{ ['--tab-ink' as string]: ch.tabVar }}
                                                onClick={() => {
                                                    selectChapter(idx);
                                                }}
                                            >
                                                <span className="tab-icon" aria-hidden>
                                                    {ch.icon}
                                                </span>
                                                <span className="truncate">{ch.label}</span>
                                            </button>
                                        );
                                    })}
                                </nav>
                            </div>
                        </div>
                    </div>
                    <div className="pad-3d-rig pointer-events-none" aria-hidden inert />
                </div>
            </main>
        );
    };

    const canPrev = frontIdx > 0;
    const canNext = frontIdx < CHAPTERS.length - 1;
    const isLaidBookmark = bookmarkedIdx === frontIdx;

    return (
        <div
            ref={stageRef}
            id="book-stage"
            onKeyDownCapture={() => {
                isKeyboardUsed.current = true;
            }}
            onPointerDownCapture={() => {
                isKeyboardUsed.current = false;
            }}
            data-theme={theme}
            className="desk-surface min-h-screen px-2 py-3 sm:px-5 sm:py-6"
            onClick={() => {
                if (openProfileDd) setOpenProfileDd(false);
            }}
        >
            <div id="device-frame" data-mode={mode} className="mx-auto max-w-[max(1380px,150dvh)]">
                {isPc ? (
                    coverState === 'front' || coverState === 'back' ? (
                        renderPcClosedStage(coverState)
                    ) : (
                        <main className="book-cover rounded-3xl px-12 py-3.5" style={{ perspective: '2200px' }}>
                            <div
                                data-cover-close="front"
                                data-test="close-front-strip"
                                aria-hidden
                                className="cover-close-strip cover-close-strip-left"
                                title="Drag right or click to close front cover"
                                onClick={() => {
                                    closeToCover('front');
                                }}
                            />
                            <div
                                data-cover-close="back"
                                data-test="close-back-strip"
                                aria-hidden
                                className="cover-close-strip cover-close-strip-right"
                                title="Drag left or click to close back cover"
                                onClick={() => {
                                    closeToCover('back');
                                }}
                            />
                            <div className="diary-body">
                                <div
                                    ref={paperShellRef}
                                    id="pc-shell"
                                    className="pc-book-shell relative z-20 grid h-[var(--book-height)] min-w-0 flex-1 grid-cols-2 overflow-visible rounded-lg"
                                >
                                    <PcSideTabs side="left" highlightIdx={frontIdx} onSelectTab={selectChapter} />
                                    <PcSideTabs side="right" highlightIdx={frontIdx} onSelectTab={selectChapter} />

                                    <div className="center-spine-line" aria-hidden />

                                    <button
                                        type="button"
                                        data-test="spine-ribbon"
                                        className={`${isLaidBookmark ? 'spine-ribbon-laid' : 'spine-ribbon-pull'} silk-ribbon-fabric`}
                                        aria-label={
                                            isLaidBookmark
                                                ? `Bookmarked on ${activeCh.label} — click to remove bookmark`
                                                : `Bookmark ${activeCh.label}`
                                        }
                                        title={
                                            isLaidBookmark
                                                ? `Bookmarked: ${activeCh.label} (click to remove)`
                                                : `Click or pull down to bookmark ${activeCh.label}`
                                        }
                                        onClick={() => {
                                            saveBookmark(isLaidBookmark ? null : frontIdx);
                                        }}
                                    />

                                    <section
                                        id="pc-left"
                                        aria-label={`${activeCh.label} left page`}
                                        className="paper-sheet-left flex min-w-0 flex-col overflow-y-auto rounded-l-lg p-5 xl:p-6"
                                        style={{
                                            boxShadow: pcHalfPageStackShadow('left', frontIdx, CHAPTERS.length),
                                        }}
                                    >
                                        {renderPcLeftHalf(true)}
                                    </section>

                                    <section
                                        id="pc-right"
                                        aria-label={`${activeCh.label} right page`}
                                        className="paper-sheet-right flex min-w-0 flex-col overflow-y-auto rounded-r-lg p-5 xl:p-6"
                                        style={{
                                            boxShadow: pcHalfPageStackShadow('right', frontIdx, CHAPTERS.length),
                                        }}
                                    >
                                        {renderPcRightHalf(true)}
                                    </section>

                                    <button
                                        type="button"
                                        data-peel="prev"
                                        data-test="peel-prev"
                                        aria-label={canPrev ? 'Previous chapter' : 'Close front cover'}
                                        title={canPrev ? 'Previous chapter' : 'Close front cover'}
                                        className={`corner-peel corner-peel-pc-left ${canPrev ? '' : 'corner-peel-cover-only'}`}
                                        onClick={() => {
                                            if (canPrev) selectChapter(frontIdx - 1);
                                            else closeToCover('front');
                                        }}
                                    />
                                    <button
                                        type="button"
                                        data-peel="next"
                                        data-test="peel-next"
                                        aria-label={canNext ? 'Next chapter' : 'Close back cover'}
                                        title={canNext ? 'Next chapter' : 'Close back cover'}
                                        className={`corner-peel corner-peel-pc-right ${canNext ? '' : 'corner-peel-cover-only'}`}
                                        onClick={() => {
                                            if (canNext) selectChapter(frontIdx + 1);
                                            else closeToCover('back');
                                        }}
                                    />

                                    <div
                                        ref={turnLayerRef}
                                        id="turn-layer"
                                        aria-hidden
                                        inert
                                        className="curl-layer curl-pc-layer"
                                    />
                                </div>
                            </div>
                        </main>
                    )
                ) : (
                    // eslint-disable-next-line react-hooks/refs -- renderSpiralPad binds refs and only reads .current inside event handlers
                    renderSpiralPad()
                )}
            </div>

            {modalReq && (parts.accounts === 'ready' || !needsAccounts(modalReq)) && (
                <BookModal
                    request={modalReq}
                    accounts={data.accounts}
                    extraCategories={extraCategories}
                    meta={meta}
                    onUpdateMeta={updateMeta}
                    onCreateProfile={onCreateProfile}
                    onSaved={async (createdDate) => {
                        if (createdDate) setMoneyMonth(createdDate.slice(0, 7));
                        await refresh();
                    }}
                    onClose={() => setModalReq(null)}
                />
            )}
            {question && <ConfirmDialog question={question} onClose={() => setQuestion(null)} />}
        </div>
    );
}

/**
 * The cover is for the first visit of a browser session. A later visit without a page in its address goes on where the
 * last one was.
 */
function reopenLastPage() {
    const last = sessionStorage.getItem(LAST_PAGE_KEY);
    if (last && window.location.hash.length < 2) window.history.replaceState(null, '', `#${last}`);
}

/**
 * Root Daybook application mounting the 5-chapter Open-Book & Spiral-Pad routes and workspace profile switcher.
 * @returns Daybook React root tree.
 */
export function App() {
    useState(reopenLastPage);
    const [workspace, setWorkspace] = useState(readWorkspace);
    const [profiles, setProfiles] = useState(() => loadProfiles(workspace));

    const switchProfile = (id: string) => {
        writeWorkspace(id);
        setWorkspace(id);
    };

    const createProfile = (name: string, icon: string) => {
        const id = slugifyProfile(
            name,
            profiles.map((p) => p.id),
        );
        const updated = [...profiles, { id, name, icon }];
        saveProfiles(updated);
        setProfiles(updated);
        switchProfile(id);
    };

    return (
        <HashRouter>
            <Routes>
                {[...CHAPTERS.slice(1), ...TODAY_PAGES, ...MONEY_PAGES.slice(1)].map(({ to }) => (
                    <Route
                        key={to}
                        path={to}
                        element={
                            <BookShell
                                key={workspace}
                                workspace={workspace}
                                profiles={profiles}
                                onSwitchProfile={switchProfile}
                                onCreateProfile={createProfile}
                            />
                        }
                    />
                ))}
                {/* Addresses of pages that now belong to another one. */}
                <Route path="/money/transactions" element={<Navigate to="/money" replace />} />
                <Route path="/settings" element={<Navigate to="/" replace state="settings" />} />
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </HashRouter>
    );
}

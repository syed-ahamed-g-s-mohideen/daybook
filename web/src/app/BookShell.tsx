import {
    BOOKMARK_KEY,
    type BookTheme,
    LAST_PAGE_KEY,
    THEME_CYCLE,
    THEME_KEY,
    loadBookmark,
    loadTheme,
} from './settings';
import { BookModal } from '../modal/BookModal';
import type { BookView } from './bookView';
import { ErrorBanner } from './ErrorBanner';
import { CHAPTERS, type CoverState, pageAt, placeOf } from './chapters';
import { ConfirmDialog, type Question } from '../ConfirmDialog';
import type { ModalRequest } from '../modal/types';
import { type Profile, type WorkspaceMeta, loadWorkspaceMeta, saveWorkspaceMeta } from '../profiles';
import type { SubPagesState, ViewportMode } from '../book/types';
import { detectViewportMode, needsAccounts } from './viewport';
import { headerParts } from './headerParts';
import { localDate } from '../../../shared/dates';
import { pcOpenBook } from './pcOpenBook';
import { renderPcClosedStage } from './pcClosedStage';
import { renderSpiralPad } from './spiralPad';
import { useBook } from '../useBook';
import { useBookActions } from './useBookActions';
import { useBookSpread } from './useBookSpread';
import { useBookTurns } from './useBookTurns';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Renders the Open-Book Hardcover Spread (PC) and 3D Top-Spiral Notebook Pad (Tablet & Phone).
 * @param props - Active workspace, profiles, and profile management callbacks.
 * @param props.workspace - Id of the open profile.
 * @param props.profiles - All profiles.
 * @param props.onSwitchProfile - Opens another one.
 * @param props.onCreateProfile - Makes one.
 * @returns Complete interactive book shell.
 */
export function BookShell({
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
    const errorRef = useRef<HTMLDivElement | null>(null);
    const [meta, setMeta] = useState<WorkspaceMeta>(() => loadWorkspaceMeta(workspace));
    const [openProfileDd, setOpenProfileDd] = useState(location.state === 'settings'); // the profile menu holds them
    const [modalReq, setModalReq] = useState<ModalRequest | null>(null);
    const [question, setQuestion] = useState<Question | null>(null);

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

    useEffect(() => {
        /**
         * Follows the width of the window.
         * @returns Nothing.
         */
        const onResize = () => setMode(detectViewportMode());
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    useEffect(() => {
        /**
         * Shows the chapter of an address typed or gone back to.
         */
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

    /**
     * Changes what this profile stores in the browser, and saves it.
     * @param updater - Gives the new settings from the old.
     */
    const updateMeta = (updater: (prev: WorkspaceMeta) => WorkspaceMeta) => {
        setMeta((prev) => {
            const next = updater(prev);
            saveWorkspaceMeta(workspace, next);
            return next;
        });
    };

    /**
     * Takes the next colour theme.
     */
    const cycleTheme = () => {
        const next = nextThemeObj.id;
        setTheme(next);
        localStorage.setItem(THEME_KEY, next);
    };

    /**
     * Lays the ribbon in a chapter, or lifts it.
     * @param next - The chapter, or null.
     */
    const saveBookmark = (next: number | null) => {
        setBookmarkedIdx(next);
        localStorage.setItem(BOOKMARK_KEY, next === null ? 'none' : CHAPTERS[next].to);
    };

    const turns = useBookTurns({
        isPc,
        coverState,
        setCoverState,
        padSide,
        setPadSide,
        setPadBackIdx,
        setSyncRouteIdx,
        frontIdx,
        safeBackIdx,
        displayedIdx,
        padTurnedCount,
        bookmarkedIdx,
        saveBookmark,
        subPages,
        setSubPages,
        setOpenProfileDd,
        activeProfile,
        curThemeObj,
    });
    const { stageRef, isKeyboardUsedRef, handleSubPageTurn } = turns;

    // A failure is told at the top of the page, which can be scrolled away.
    useEffect(() => {
        if (error) errorRef.current!.scrollIntoView({ block: 'nearest' });
    }, [error]);

    const actions = useBookActions({
        refresh,
        isKeyboardUsedRef,
        setOpenProfileDd,
        setQuestion,
        activeProfile,
        data,
        meta,
        updateMeta,
    });
    const { spread, setMoneyMonth } = useBookSpread({
        ...actions,
        tabIndex: displayedIdx,
        mode,
        data,
        parts,
        meta,
        subPages,
        onSubPageTurn: handleSubPageTurn,
        activeProfile,
        today,
        refresh,
        showAgendaFrom,
        setSubPages,
        setOpenProfileDd,
        setError,
        setModalReq,
    });

    const view: BookView = {
        ...turns,
        ...headerParts({
            ...actions,
            cycleTheme,
            curThemeObj,
            nextThemeObj,
            profiles,
            workspace,
            data,
            openProfileDd,
            setOpenProfileDd,
            onSwitchProfile,
            setModalReq,
            activeProfile,
        }),
        isPhone,
        coverState,
        padSide,
        frontIdx,
        safeBackIdx,
        padTurnedCount,
        bookmarkedIdx,
        saveBookmark,
        cycleTheme,
        curThemeObj,
        activeProfile,
        activeCh: CHAPTERS[displayedIdx],
        spread,
        errorBanner: error ? <ErrorBanner ref={errorRef} error={error} onRetry={() => void refresh()} /> : null,
    };

    const extraCategories = [
        ...new Set([...Object.keys(meta.categoryIcons), ...data.transactions.map((t) => t.category)]),
    ];

    return (
        <div
            ref={stageRef}
            id="book-stage"
            onKeyDownCapture={() => {
                isKeyboardUsedRef.current = true;
            }}
            onPointerDownCapture={() => {
                isKeyboardUsedRef.current = false;
            }}
            data-theme={theme}
            className="desk-surface min-h-screen px-2 py-3 sm:px-5 sm:py-6"
            onClick={() => {
                if (openProfileDd) setOpenProfileDd(false);
            }}
        >
            <div id="device-frame" data-mode={mode} className="mx-auto max-w-[max(1380px,150dvh)]">
                {isPc
                    ? coverState === 'front' || coverState === 'back'
                        ? renderPcClosedStage(view, coverState)
                        : pcOpenBook(view)
                    : renderSpiralPad(view)}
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

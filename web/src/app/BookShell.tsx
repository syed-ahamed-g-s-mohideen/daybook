import {
    type BookTheme,
    LAST_PAGE_KEY,
    THEMES,
    THEME_KEY,
    applyTheme,
    loadBookmark,
    storeBookmark,
    loadTheme,
} from './settings';
import { scoped } from '../scope';
import { BookModal } from '../modal/BookModal';
import type { BookView } from './bookView';
import { ErrorBanner } from './ErrorBanner';
import { ADDRESSED, CHAPTERS, partStartsOf, type CoverState, pageAt, placeOf } from './chapters';
import { ConfirmDialog, type Question } from '../ConfirmDialog';
import type { ModalRequest } from '../modal/types';
import { type Profile, type WorkspaceMeta, loadWorkspaceMeta, saveWorkspaceMeta } from '../profiles';
import type { SubPagesState, ViewportMode } from '../book/types';
import { detectViewportMode, padPageHeight, needsAccounts } from './viewport';
import type { BackPlace } from './bookView';
import { headerParts } from './headerParts';
import { localDate } from '../../../shared/dates';
import { buildBook, chapterStarts, markAt, spreadIndex, SECTIONS } from '../utils/bookSpreads';
import { bookLists, rightLists } from '../book/bookLists';
import { useBookFilters } from './useBookFilters';
import { pcOpenBook } from './pcOpenBook';
import { renderPcClosedStage } from './pcClosedStage';
import { renderSpiralPad } from './spiralPad';
import { useBook } from '../useBook';
import { useDayPage } from '../journal/useDayPage';
import { useBookActions } from './useBookActions';
import { useBookSpread } from './useBookSpread';
import { useBookTurns } from './useBookTurns';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { watchPages } from '../physics/drape';
import { printAhead } from '../physics/pcSheet';
import { useLocation } from 'react-router-dom';

/**
 * Whether what a form adds is listed on the right half of its section: a new note, event or money entry.
 * @param request - What the form was opened for.
 * @returns True when it is.
 */
const isListedOverleaf = (request: ModalRequest) =>
    !('editing' in request && request.editing) && ['note', 'ev', 'tx'].includes(request.type);

/**
 * The open book and the spiral pad.
 * @param props - The profiles and their actions.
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
    const [mark, setMark] = useState(loadBookmark);
    const [coverState, setCoverState] = useState<CoverState>(() =>
        window.location.hash === '' || window.location.hash === '#' ? 'front' : 'open',
    );
    const [padSide, setPadSide] = useState<'front' | 'back'>('front');
    const [padBackIdx, setPadBackIdx] = useState(0);

    const today = localDate(new Date());
    const book = useBook();
    const { data, parts, error, setError, refresh, showAgendaFrom } = book;
    const journal = useDayPage(workspace, book);
    const errorRef = useRef<HTMLDivElement | null>(null);
    const [meta, setMeta] = useState<WorkspaceMeta>(() => loadWorkspaceMeta(workspace));
    const [openProfileDd, setOpenProfileDd] = useState(location.state === 'settings');
    const [modalReq, setModalReq] = useState<ModalRequest | null>(null);
    const [question, setQuestion] = useState<Question | null>(null);

    const [subPages, setSubPages] = useState<SubPagesState>(() => ({
        today: 0,
        moneyPage: 0,
        ...placeOf(location.pathname).sub,
    }));

    const [padHeight, setPadHeight] = useState(padPageHeight);
    const isPc = mode === 'pc';
    const isPhone = mode === 'phone';
    const [syncRouteIdx, setSyncRouteIdx] = useState(() => placeOf(location.pathname).idx);
    const [lastPathname, setLastPathname] = useState(location.pathname);
    const [sheetPage, setSheetPage] = useState(0); // Spread within the open section.
    const [backPlace, setBackPlace] = useState<BackPlace | null>(null); // Page open on the back of the pad.
    if (location.pathname !== lastPathname) {
        setLastPathname(location.pathname);
        const { idx, sub } = placeOf(location.pathname);
        // A place reached by its address starts at its first page. A page turned to is already open.
        const isElsewhere =
            idx !== syncRouteIdx ||
            Object.entries(sub).some(([key, page]) => subPages[key as keyof SubPagesState] !== page);
        if (isElsewhere) setSheetPage(0);
        if (idx >= 0) setSyncRouteIdx(idx);
        setSubPages((prev) => ({ ...prev, ...sub }));
    }
    const frontIdx = syncRouteIdx;
    const activeProfile = profiles.find((p) => p.id === workspace)!;
    const curThemeObj = THEMES.find((t) => t.id === theme)!;

    // The book is one run of spreads, and the open place is one of them. A spread of the pad is one page.
    const filters = useBookFilters(today);
    const spreads = buildBook(
        bookLists({ data, meta, mode, padHeight, ...filters }),
        isPc ? 2 : 1,
        rightLists(filters.todoFilter),
    );
    /**
     * Finds a page of a chapter.
     * @param idx - Position of the chapter.
     * @param page - Spread within its open section.
     * @returns Position in the book.
     */
    const spreadOf = (idx: number, page: number) => {
        const key = ADDRESSED[idx]?.key;
        return spreadIndex(spreads, idx, key ? subPages[key] : 0, page);
    };
    const spreadNow = spreadOf(frontIdx, sheetPage);
    const isBack = !isPc && padSide === 'back';
    const starts = chapterStarts(spreads);
    const partStarts = partStartsOf(spreads);
    const markedSpread = mark ? spreadIndex(spreads, mark.chapter, mark.sub, mark.page) : null;
    // On the back of the pad lie the chapters whose first page has been turned.
    const turned = starts.filter((start) => start < spreadNow).length;
    const padTurnedCount = { front: 0, open: turned, back: CHAPTERS.length }[coverState];
    const safeBackIdx = padTurnedCount > 0 ? Math.min(padBackIdx, padTurnedCount - 1) : 0;
    const displayedIdx = isBack ? safeBackIdx : frontIdx;
    // The back has a place of its own, and shows any other chapter from its first page.
    const back = backPlace?.idx === safeBackIdx ? backPlace : { sub: 0, page: 0 };
    const sheet = spreads[isBack ? spreadIndex(spreads, safeBackIdx, back.sub, back.page) : spreadNow];
    const key = ADDRESSED[displayedIdx]?.key;
    const shownSubPages = isBack && key ? { ...subPages, [key]: SECTIONS[sheet.section].sub } : subPages;
    const pageLabel = pageAt(displayedIdx, shownSubPages).label;
    // A pager of the pad moves among the pages of its own half: from where that half begins to where the next does.
    const section = spreads.filter((spread) => spread.section === sheet.section);
    const halfStart = section.slice(0, sheet.page + 1).findLast(({ half }) => half)?.page ?? 0;
    const nextHalf = section.find(({ half, page }) => half && page > sheet.page)?.page ?? section.length;
    const sheetCount = nextHalf - halfStart;
    const nextThemeObj = THEMES[(THEMES.indexOf(curThemeObj) + 1) % THEMES.length];

    useEffect(() => {
        /**
         * Follows the width of the window.
         */
        const onResize = () => {
            setMode(detectViewportMode());
            setPadHeight(padPageHeight());
        };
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
        applyTheme(theme);
    }, [theme]);

    useEffect(() => {
        document.title = coverState === 'open' ? `${pageLabel} · Daybook` : 'Daybook';
    }, [pageLabel, coverState]);

    useEffect(() => {
        if (coverState === 'open') sessionStorage.setItem(scoped(LAST_PAGE_KEY), location.pathname);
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
     * Takes a colour theme, and keeps it for the next visit.
     * @param next - The theme.
     */
    const chooseTheme = (next: BookTheme) => {
        setTheme(next);
        localStorage.setItem(THEME_KEY, next);
    };

    /**
     * Takes the next colour theme.
     */
    const cycleTheme = () => {
        chooseTheme(nextThemeObj.id);
    };

    /**
     * Lays the ribbon in a page, or lifts it.
     * @param next - Position of the page in the book, or null.
     */
    const saveBookmark = (next: number | null) => {
        const marked = next === null ? null : markAt(spreads, next);
        setMark(marked);
        storeBookmark(marked);
    };

    const turns = useBookTurns({
        isPc,
        coverState,
        setCoverState,
        padSide,
        setPadSide,
        setPadBackIdx,
        setSyncRouteIdx,
        setSheetPage,
        setBackPlace,
        spreads,
        spreadNow,
        sheet,
        frontIdx,
        safeBackIdx,
        displayedIdx,
        padTurnedCount,
        markedSpread,
        saveBookmark,
        subPages,
        setSubPages,
        setOpenProfileDd,
        activeProfile,
        curThemeObj,
    });
    const { stageRef, isKeyboardUsedRef, handleSubPageTurn } = turns;

    // The pages of the hardcover are curved, and what they hold is laid on the curve.
    useLayoutEffect(() => {
        if (!isPc) return undefined;
        return watchPages(stageRef.current!, () => {
            const shell = stageRef.current?.querySelector<HTMLElement>('.pc-book-shell');
            if (shell) printAhead(shell);
        });
    }, [isPc, coverState, stageRef]);

    // The page can be scrolled away from a failure.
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
    const spread = useBookSpread({
        ...actions,
        ...filters,
        sheet: { ...sheet, page: sheet.page - halfStart },
        sheetCount,
        tabIndex: displayedIdx,
        mode,
        data,
        parts,
        journal,
        meta,
        subPages: shownSubPages,
        onSubPageTurn: handleSubPageTurn,
        activeProfile,
        today,
        refresh,
        showAgendaFrom,
        setOpenProfileDd,
        setError,
        setModalReq,
    });

    const rightHalf = spreads.findIndex(({ section, half }) => section === sheet.section && half === 'right');

    const view: BookView = {
        ...turns,
        subPages: shownSubPages,
        onSubPageTurn: handleSubPageTurn,
        ...headerParts({
            ...actions,
            cycleTheme,
            curThemeObj,
            nextThemeObj,
            chooseTheme,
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
        padHeight,
        backPages: section.length,
        coverState,
        padSide,
        frontIdx,
        safeBackIdx,
        padTurnedCount,
        markedSpread,
        markedChapter: mark?.chapter ?? null,
        saveBookmark,
        cycleTheme,
        curThemeObj,
        activeProfile,
        activeCh: CHAPTERS[displayedIdx],
        spread,
        sheet,
        spreadNow,
        spreadCount: spreads.length,
        chapterStarts: starts,
        partStarts,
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
            data-scheme={curThemeObj.scheme}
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
                        if (createdDate) filters.setMoneyMonth(createdDate.slice(0, 7));
                        await refresh();
                        // A page of the pad lists these overleaf from where they are added, so it turns to them.
                        if (sheet.half === 'left' && isListedOverleaf(modalReq)) turns.turnToSpread(rightHalf);
                    }}
                    onClose={() => setModalReq(null)}
                />
            )}
            {question && <ConfirmDialog question={question} onClose={() => setQuestion(null)} />}
        </div>
    );
}

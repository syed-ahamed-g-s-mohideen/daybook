import { ADDRESSED, CHAPTERS, type CoverState, pageAt } from './chapters';
import type { BookMoves } from '../physics/types';
import { useEffect, useLayoutEffect, useRef } from 'react';
import type { SubPageKey } from '../book/types';
import type { TurnState } from './bookView';
import { bindInteractiveBookGestures } from '../physics/gestures/bindGestures';
import { flushActiveTurnCleanup } from '../physics/motion';
import { flushSync } from 'react-dom';
import { runChapterTurnAnimation, runSubPageTurnAnimation } from '../physics/pageTurns';
import { runCoverCloseAnimation } from '../physics/pcCoverClose';
import { runCoverOpenAnimation } from '../physics/coverOpen';
import { runPadCoverCloseAnimation } from '../physics/padCoverClose';
import { runPadFlipAnimation } from '../physics/padFlip';
import { useNavigate } from 'react-router-dom';

/**
 * Turns the pages and covers, by click and by drag, and keeps the focus with the reader.
 * @param state - Where the book is open and how to change that.
 * @returns The elements to bind, and what turns the book.
 */
export function useBookTurns(state: TurnState) {
    const { isPc, coverState, setCoverState, padSide, setPadSide, setPadBackIdx, setSyncRouteIdx } = state;
    const { frontIdx, safeBackIdx, displayedIdx, padTurnedCount, bookmarkedIdx, saveBookmark } = state;
    const { subPages, setSubPages, setOpenProfileDd, activeProfile, curThemeObj } = state;
    const navigate = useNavigate();

    const stageRef = useRef<HTMLDivElement | null>(null);
    const paperShellRef = useRef<HTMLDivElement | null>(null);
    const turnLayerRef = useRef<HTMLDivElement | null>(null);
    const padNavRef = useRef<HTMLElement | null>(null);
    const closedBoardRef = useRef<HTMLDivElement | null>(null);
    const closedSpRibbonRef = useRef<HTMLDivElement | null>(null);
    const closedTailVisRef = useRef<HTMLSpanElement | null>(null);
    const animTokenRef = useRef(0);

    /**
     * Ends the running transition and claims the book for a new one.
     * @returns Says whether the new transition is still the latest one.
     */
    const nextAnimToken = () => {
        flushActiveTurnCleanup();
        animTokenRef.current += 1;
        const tok = animTokenRef.current;
        return () => animTokenRef.current === tok;
    };

    /**
     * Draws the open book at a chapter at once, without giving it an address.
     * @param targetIdx - Position of the chapter, held within the book.
     */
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

    /**
     * Address of a chapter at the sub-page that is open in it.
     * @param idx - Position of the chapter.
     * @returns The path of the route.
     */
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

    /**
     * Shows a closed or open book at once, with the front of the pad up.
     * @param state - Which cover lies on top, or open.
     */
    const showCover = (state: CoverState) => {
        flushSync(() => {
            setPadSide('front');
            setCoverState(state);
        });
    };

    // A control that has gone, such as the tab of a turned page, leaves the focus nowhere. The open tab or the button
    // of the closed cover takes it.
    const isKeyboardUsedRef = useRef(false);
    /**
     * Gives the focus back after a turn made with the keyboard removed the control that had it.
     */
    const keepFocus = () => {
        if (!isKeyboardUsedRef.current || !document.activeElement!.matches('body, .is-hidden-slot')) return;
        // A closed book shows its tabs as well, so its button is looked for first.
        const next = ['[data-cover-action]:not(.curl-layer *)', '[data-tab][aria-current="page"]'];
        const found = next.map((selector) => stageRef.current!.querySelector<HTMLElement>(selector));
        found.find(Boolean)!.focus({ preventScroll: true });
    };

    /**
     * Opens the closed book.
     * @param targetIdx - Chapter to open at. Without one, the first from the front and the last from the back.
     * @param startDeg - Angle at which a drag left the cover.
     */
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
            /**
             * Opens the book at the chapter the cover opened on, and gives it its address.
             * @param idx - Position of the chapter.
             */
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

    /**
     * Closes the book, as the screen size does it.
     * @param which - Which cover ends on top.
     */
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
                /**
                 * Draws the closed book once the cover is down.
                 * @returns Nothing.
                 */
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
            /**
             * Draws the closed pad once the cover is down.
             * @returns Nothing.
             */
            commitClose: () => showCover(which),
        });
    };

    /**
     * Goes to a chapter from its tab, by opening, flipping or turning.
     * @param nextIdx - Position of the chapter.
     */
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
                    /**
                     * Shows the front of the pad at the chosen chapter.
                     */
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

    /**
     * Shows the other side of the pad, the back at its last turned page.
     */
    const showOtherPadSide = () => {
        flushSync(() => {
            setPadSide(padSide === 'front' ? 'back' : 'front');
            if (padSide === 'front' && padTurnedCount > 0) setPadBackIdx(padTurnedCount - 1);
        });
    };

    /**
     * Flips the pad over.
     * @param dir - Which way it turns, 1 or -1.
     */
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

    /**
     * Turns to the next or the previous page within a chapter.
     * @param key - Which list of pages.
     * @param delta - How many pages forward, or back when negative.
     */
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
            /**
             * Shows the page turned to, and gives it its address where it has one.
             */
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
            /**
             * Closes or opens the book where a drag left it.
             * @param state - Which cover lies on top, or open.
             */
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

    const wasMoved = useRef(false);
    useEffect(() => {
        if (wasMoved.current) keepFocus();
        wasMoved.current = true;
    }, [coverState, padSide]);

    return {
        stageRef,
        paperShellRef,
        turnLayerRef,
        padNavRef,
        closedBoardRef,
        closedSpRibbonRef,
        closedTailVisRef,
        isKeyboardUsedRef,
        openFromCover,
        closeToCover,
        selectChapter,
        flipPadOver,
        handleSubPageTurn,
    };
}

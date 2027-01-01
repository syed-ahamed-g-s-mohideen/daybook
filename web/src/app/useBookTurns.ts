import { ADDRESSED, CHAPTERS, type CoverState, pageAt } from './chapters';
import { spreadIndex } from '../utils/bookSpreads';
import { useSpreadTurns } from './useSpreadTurns';
import { useEffect, useLayoutEffect, useRef } from 'react';
import type { SubPageKey } from '../book/types';
import type { TurnState } from './bookView';
import { useBookGestures } from './useBookGestures';
import { flushActiveTurnCleanup } from '../physics/motion';
import { flushSync } from 'react-dom';
import { runChapterTurnAnimation, runSubPageTurnAnimation } from '../physics/pageTurns';
import { runCoverCloseAnimation } from '../physics/pcCoverClose';
import { runCoverOpenAnimation } from '../physics/coverOpen';
import { runPadCoverCloseAnimation } from '../physics/padCoverClose';
import { runPadFlipAnimation } from '../physics/padFlip';
import { useNavigate } from 'react-router-dom';

/**
 * Turns pages and covers.
 * @param state - The open position.
 * @returns Refs and turn actions.
 */
export function useBookTurns(state: TurnState) {
    const { isPc, coverState, setCoverState, padSide, setPadSide, setPadBackIdx, setSyncRouteIdx } = state;
    const { frontIdx, safeBackIdx, displayedIdx, padTurnedCount, bookmarkedIdx, saveBookmark } = state;
    const { subPages, setSubPages, setOpenProfileDd, activeProfile, curThemeObj } = state;
    const { spreads, spreadNow } = state;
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
     * @returns Whether the claim holds.
     */
    const nextAnimToken = () => {
        flushActiveTurnCleanup();
        animTokenRef.current += 1;
        const tok = animTokenRef.current;
        return () => animTokenRef.current === tok;
    };

    /**
     * Shows a chapter without navigating.
     * @param targetIdx - Chapter position.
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
     * @param isSameTurn - Replaces the history entry.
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

    // A removed control hands focus to the open tab or cover button.
    const isKeyboardUsedRef = useRef(false);
    /**
     * Restores focus after a keyboard turn.
     */
    const keepFocus = () => {
        if (!isKeyboardUsedRef.current || !document.activeElement!.matches('body, .is-hidden-slot')) return;
        // The cover button comes first on a closed book.
        const next = ['[data-cover-action]:not(.curl-layer *)', '[data-tab][aria-current="page"]'];
        const found = next.map((selector) => stageRef.current!.querySelector<HTMLElement>(selector));
        found.find(Boolean)!.focus({ preventScroll: true });
    };

    const { starts, showSpread, navigateSpread, turnToSpread } = useSpreadTurns(state, {
        paperShellRef,
        turnLayerRef,
        nextToken: nextAnimToken,
        onTurned: keepFocus,
    });

    /**
     * Opens the closed book.
     * @param targetIdx - Chapter to open at.
     * @param startDeg - Angle at which a drag left the cover.
     */
    const openFromCover = (targetIdx?: number, startDeg = 0) => {
        const fallback = coverState === 'front' ? 0 : CHAPTERS.length - 1;
        const resolved = Math.max(0, Math.min(CHAPTERS.length - 1, targetIdx ?? fallback));
        setOpenProfileDd(false);
        const isLastSpread = targetIdx === undefined && coverState === 'back';
        const spreadTo = isLastSpread ? spreads.length - 1 : starts[resolved];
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
             * Opens and navigates to the chapter.
             * @param idx - Position of the chapter.
             */
            navigateSync: (idx) => {
                if (isPc) {
                    navigateSpread(spreadTo);
                    return;
                }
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
                isBm: bookmarkedIdx === frontIdx,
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
        if (isPc) {
            turnToSpread(starts[nextIdx]);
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
     * @param delta - Pages to move.
     */
    const handleSubPageTurn = (key: SubPageKey, delta: number) => {
        const forward = delta > 0;
        if (isPc) {
            // A page of Today or Money is a section of its own; any other pager moves within its section.
            const isSection = key === ADDRESSED[frontIdx]?.key;
            turnToSpread(isSection ? spreadIndex(spreads, frontIdx, subPages[key] + delta, 0) : spreadNow + delta);
            return;
        }
        runSubPageTurnAnimation({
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
                // Back-of-pad pages have no address.
                if (key === ADDRESSED[displayedIdx]?.key && padSide === 'front') {
                    void navigate(pageAt(displayedIdx, { ...subPages, [key]: page }).to);
                }
            },
        });
    };

    useBookGestures(
        {
            isPc,
            coverState,
            padSide,
            activeIdx: displayedIdx,
            spread: spreadNow,
            spreads: spreads.length,
            starts,
            padTurnedCount,
            bookmarkedIdx,
            profileName: activeProfile.name,
            profileIcon: activeProfile.icon,
            themeLabel: curThemeObj.label,
            themeIcon: curThemeObj.icon,
        },
        {
            stageRef,
            paperShellRef,
            turnLayerRef,
            padNavRef,
            closedBoardRef,
            closedSpRibbonRef,
            closedTailVisRef,
        },
        {
            nextToken: nextAnimToken,
            navigateSync,
            onShowChapter: showChapter,
            navigateSpread,
            onShowSpread: showSpread,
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
        },
    );

    // A turned-to page starts at its top.
    useLayoutEffect(() => {
        stageRef.current!.querySelectorAll('#pc-left, #pc-right, #pad-live').forEach((page) => {
            page.scrollTop = 0;
        });
    }, [displayedIdx, padSide, subPages, spreadNow]);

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
        turnToSpread,
        flipPadOver,
        handleSubPageTurn,
    };
}

import { ADDRESSED, CHAPTERS, partStartsOf, type CoverState } from './chapters';
import { SECTIONS, backSheet, spreadIndex, tabsBetween } from '../utils/bookSpreads';
import { useSpreadTurns } from './useSpreadTurns';
import { useEffect, useLayoutEffect, useRef } from 'react';
import type { SubPageKey } from '../book/types';
import type { TurnState } from './bookView';
import { useBookGestures } from './useBookGestures';
import { flushActiveTurnCleanup } from '../physics/motion';
import { flushSync } from 'react-dom';
import { riffleEnd, runPadTurnAnimation, runSubPageTurnAnimation } from '../physics/pageTurns';
import { runCoverCloseAnimation } from '../physics/pcCoverClose';
import { runCoverOpenAnimation } from '../physics/coverOpen';
import { runPadCoverCloseAnimation } from '../physics/padCoverClose';
import { runPadFlipAnimation } from '../physics/padFlip';

/**
 * Turns pages and covers.
 * @param state - The open position.
 * @returns Refs and turn actions.
 */
export function useBookTurns(state: TurnState) {
    const { isPc, coverState, setCoverState, padSide, setPadSide, setPadBackIdx, setBackPlace } = state;
    const { frontIdx, safeBackIdx, displayedIdx, padTurnedCount, markedSpread, saveBookmark } = state;
    const { subPages, setOpenProfileDd, activeProfile, curThemeObj } = state;
    const { spreads, spreadNow, sheet } = state;
    const isBack = !isPc && padSide === 'back';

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
     * Shows a chapter on the back of the pad, which has no addresses.
     * @param targetIdx - Chapter position.
     */
    const showChapter = (targetIdx: number) => {
        const clamped = Math.max(0, Math.min(CHAPTERS.length - 1, targetIdx));
        flushSync(() => {
            setCoverState('open');
            setPadBackIdx(clamped);
        });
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
        // The cover button comes first on a closed book. The open chapter has a tab only on its first page, so the
        // turn-over button and the corners stand in for it.
        const next = [
            '[data-cover-action]:not(.curl-layer *)',
            '[data-tab][aria-current="page"]',
            '[data-test="pad-flip-icon"]',
            '.corner-peel:not([hidden])',
        ];
        const found = next.map((selector) => stageRef.current!.querySelector<HTMLElement>(selector));
        found.find(Boolean)?.focus({ preventScroll: true });
    };

    const { starts, showSpread, layOpenAt, navigateSpread, turnToSpread } = useSpreadTurns(state, {
        paperShellRef,
        turnLayerRef,
        padNavRef,
        nextToken: nextAnimToken,
        onTurned: keepFocus,
    });

    /**
     * Opens the closed book.
     * @param targetIdx - Chapter to open at.
     * @param startDeg - Angle at which a drag left the cover.
     * @param toSpread - Page to open at, when it is not the first of the chapter.
     */
    const openFromCover = (targetIdx?: number, startDeg = 0, toSpread?: number) => {
        const fallback = coverState === 'front' ? 0 : CHAPTERS.length - 1;
        const resolved = Math.max(0, Math.min(CHAPTERS.length - 1, targetIdx ?? fallback));
        setOpenProfileDd(false);
        const isLastSpread = targetIdx === undefined && coverState === 'back';
        const spreadTo = toSpread ?? (isLastSpread ? spreads.length - 1 : starts[resolved]);
        if (isPc && coverState !== 'open') {
            flushActiveTurnCleanup();
            layOpenAt(spreadTo);
        }
        runCoverOpenAnimation({
            isPc,
            coverState,
            isBm: markedSpread === spreadTo,
            resolvedIdx: resolved,
            lifted: tabsBetween(starts, spreadTo, spreads.length),
            startDeg,
            stageEl: stageRef.current,
            closedBoardEl: closedBoardRef.current,
            closedSpRibbonEl: closedSpRibbonRef.current,
            closedTailVisEl: closedTailVisRef.current,
            turnLayerEl: turnLayerRef.current,
            chapters: CHAPTERS,
            nextToken: nextAnimToken,
            /**
             * Opens the book at the chapter, or at its last page from the back.
             * @returns Nothing.
             */
            navigateSync: () => navigateSpread(spreadTo),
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
                isBm: markedSpread === spreadNow,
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
            lifted: tabsBetween(starts, spreadNow, spreads.length),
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
        // The back of a shut book is still the back: its tabs turn its pages.
        if (coverState !== 'open' && !isBack) {
            openFromCover(nextIdx);
            return;
        }
        if (!isBack) {
            turnToSpread(starts[nextIdx]);
            return;
        }
        // The tab of the chapter that the back shows goes to its first page. A tab never turns the pad over.
        if (nextIdx === safeBackIdx) {
            setBackPlace(null);
            return;
        }
        const step = nextIdx > safeBackIdx ? 1 : -1;
        runPadTurnAnimation({
            path: Array.from({ length: Math.abs(nextIdx - safeBackIdx) + 1 }, (_, i) => safeBackIdx + i * step),
            /**
             * Describes the sheet of one step of the turn.
             * @param from - Where the step starts.
             * @param to - Where it ends.
             * @returns The sheet.
             */
            sheetOf: (from, to) => backSheet(from, to, CHAPTERS.length),
            chapters: CHAPTERS,
            paperShellEl: paperShellRef.current,
            turnLayerEl: turnLayerRef.current,
            navEl: padNavRef.current,
            nextToken: nextAnimToken,
            navigateSync: showChapter,
            onTurned: keepFocus,
        });
    };

    /**
     * Shows the other side of the pad, the back at its last turned page.
     */
    const showOtherPadSide = () => {
        flushSync(() => {
            setPadSide(padSide === 'front' ? 'back' : 'front');
            setBackPlace(null);
            if (padSide === 'front' && padTurnedCount > 0) setPadBackIdx(padTurnedCount - 1);
        });
    };

    /**
     * Turns the pad over to its front, open at the page that the back shows.
     */
    const bringToFront = () => {
        // Pages may still be going by towards a chapter that was picked, and that is the one to show.
        const heading = riffleEnd();
        const shown = heading === undefined ? spreads.indexOf(sheet) : starts[heading];
        setOpenProfileDd(false);
        runPadFlipAnimation({
            stageEl: stageRef.current,
            dir: 1,
            bothHaveRoll: coverState === 'open' && padTurnedCount > 0,
            nextToken: nextAnimToken,
            /**
             * Shows the front of the pad at that page.
             * @returns Nothing.
             */
            applyState: () => navigateSpread(shown),
            onTurned: keepFocus,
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
            bothHaveRoll: coverState === 'open' && padTurnedCount > 0,
            nextToken: nextAnimToken,
            applyState: showOtherPadSide,
            onTurned: keepFocus,
        });
    };

    /**
     * Turns the back of the pad to another page of its chapter.
     * @param target - Position of the page in the book.
     * @param forward - Whether it comes after the open one.
     */
    const turnBackTo = (target: number, forward: boolean) => {
        const { section, page } = spreads[target];
        runSubPageTurnAnimation({
            forward,
            activeIdx: displayedIdx,
            chapters: CHAPTERS,
            stageEl: stageRef.current,
            paperShellEl: paperShellRef.current,
            turnLayerEl: turnLayerRef.current,
            nextToken: nextAnimToken,
            /**
             * Shows the page turned to.
             * @returns Nothing.
             */
            applySubPage: () => flushSync(() => setBackPlace({ idx: displayedIdx, sub: SECTIONS[section].sub, page })),
        });
    };

    /**
     * Steps through the chapter on the back, whose corners go to other chapters.
     * @param delta - Pages to move.
     * @returns Nothing.
     */
    const turnBackPage = (delta: number) => turnBackTo(spreads.indexOf(sheet) + delta, delta > 0);

    /**
     * Turns to the next or the previous page of a list, or to another page of a chapter.
     * @param key - Which list of pages.
     * @param delta - Pages to move.
     */
    const handleSubPageTurn = (key: SubPageKey, delta: number) => {
        // A page of Today or Money is a section of its own; any other pager moves within its section.
        const place = ADDRESSED[displayedIdx];
        const section = place?.key === key ? place.key : null;
        if (!isBack) {
            turnToSpread(section ? spreadIndex(spreads, frontIdx, subPages[section] + delta, 0) : spreadNow + delta);
            return;
        }
        // The tab of the part that is open goes back to the part's first page, as on the front.
        if (!delta) {
            setBackPlace({ idx: displayedIdx, sub: SECTIONS[sheet.section].sub, page: 0 });
            return;
        }
        const target = section
            ? spreadIndex(spreads, displayedIdx, SECTIONS[sheet.section].sub + delta, 0)
            : spreads.indexOf(sheet) + delta;
        turnBackTo(target, delta > 0);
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
            partStarts: partStartsOf(spreads),
            padTurnedCount,
            markedSpread,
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
            onShowChapter: showChapter,
            navigateSpread,
            onShowSpread: showSpread,
            onLayOpenAt: layOpenAt,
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
    }, [displayedIdx, padSide, subPages, spreadNow, sheet.section, sheet.page]);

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
        bringToFront,
        turnBackPage,
        handleSubPageTurn,
    };
}

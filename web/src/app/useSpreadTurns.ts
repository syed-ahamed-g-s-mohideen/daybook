import { useEffect, useRef } from 'react';
import { ADDRESSED, CHAPTERS, pageAt } from './chapters';
import { SECTIONS, chapterStarts, padSheet, pagesPassed } from '../utils/bookSpreads';
import type { RefObject } from 'react';
import type { TurnState } from './bookView';
import { flushSync } from 'react-dom';
import { runPadTurnAnimation, runSpreadTurnAnimation } from '../physics/pageTurns';
import { useNavigate } from 'react-router-dom';

/**
 * Turns the open book from spread to spread: two pages on a computer, one on the front of the pad.
 * @param state - The open position.
 * @param book - Elements and actions of the book.
 * @param book.paperShellRef - The paper of the book.
 * @param book.turnLayerRef - Layer for moving copies.
 * @param book.padNavRef - Row of tabs of the pad.
 * @param book.nextToken - Claims the book.
 * @param book.onTurned - Runs when a turn has landed.
 * @returns The chapter starts and the turns.
 */
export function useSpreadTurns(
    state: TurnState,
    {
        paperShellRef,
        turnLayerRef,
        padNavRef,
        nextToken,
        onTurned,
    }: {
        paperShellRef: RefObject<HTMLDivElement | null>;
        turnLayerRef: RefObject<HTMLDivElement | null>;
        padNavRef: RefObject<HTMLElement | null>;
        nextToken: () => () => boolean;
        onTurned: () => void;
    },
) {
    const { setCoverState, setPadSide, setSyncRouteIdx, setSubPages, setSheetPage, setOpenProfileDd } = state;
    const { isPc, subPages, spreads, spreadNow } = state;
    const starts = chapterStarts(spreads);
    const navigate = useNavigate();

    /**
     * Sub-pages with a spread's section open.
     * @param index - Position in the book.
     * @returns The sub-pages and the chapter.
     */
    const placeAt = (index: number) => {
        const { chapter, sub } = SECTIONS[spreads[index].section];
        const key = ADDRESSED[chapter]?.key;
        return { chapter, pages: key ? { ...subPages, [key]: sub } : subPages };
    };

    /**
     * Opens the book at a spread, without navigating.
     * @param index - Position in the book.
     */
    const showSpread = (index: number) => {
        const clamped = Math.max(0, Math.min(spreads.length - 1, index));
        const { chapter, pages } = placeAt(clamped);
        flushSync(() => {
            setPadSide('front');
            setCoverState('open');
            setSyncRouteIdx(chapter);
            setSubPages(pages);
            setSheetPage(spreads[clamped].page);
        });
    };

    /**
     * Lays a closed book open at a spread, so that its cover lifts off the page that it opens to.
     * @param index - Position in the book.
     */
    const layOpenAt = (index: number) => {
        const clamped = Math.max(0, Math.min(spreads.length - 1, index));
        const { chapter, pages } = placeAt(clamped);
        flushSync(() => {
            setSyncRouteIdx(chapter);
            setSubPages(pages);
            setSheetPage(spreads[clamped].page);
        });
    };

    /**
     * Opens a spread and gives it the address of its section.
     * @param index - Position in the book.
     * @param isSameTurn - Replaces the history entry.
     */
    const navigateSpread = (index: number, isSameTurn?: boolean) => {
        const { chapter, pages } = placeAt(index);
        const { to } = pageAt(chapter, pages);
        showSpread(index);
        if (to !== window.location.hash.slice(1)) void navigate(to, { replace: isSameTurn });
    };

    // Whether the pages of a long jump are still going by, short of where it ends.
    const isRiffling = useRef(false);

    // An address typed or gone back to ends the turn: pages still going by would write over it.
    useEffect(() => {
        /**
         * Claims the book from whatever is turning.
         */
        const stopTurning = () => {
            nextToken();
        };
        window.addEventListener('hashchange', stopTurning);
        return () => window.removeEventListener('hashchange', stopTurning);
    }, [nextToken]);

    /**
     * Turns to a spread.
     * @param index - Position in the book.
     */
    const turnToSpread = (index: number) => {
        setOpenProfileDd(false);
        if (index === spreadNow) return;
        // A corner pressed while pages riffle would turn from whichever one is passing, and strand the book there.
        const isStep = Math.abs(index - spreadNow) === 1;
        if (isRiffling.current && isStep && turnLayerRef.current?.childElementCount) return;
        if (!isPc) {
            const address = window.location.hash;
            runPadTurnAnimation({
                path: pagesPassed(starts, spreadNow, index),
                /**
                 * Describes the sheet of one step of the turn.
                 * @param from - Where the step starts.
                 * @param to - Where it ends.
                 * @returns The sheet.
                 */
                sheetOf: (from, to) => padSheet(starts, from, to),
                chapters: CHAPTERS,
                paperShellEl: paperShellRef.current,
                turnLayerEl: turnLayerRef.current,
                navEl: padNavRef.current,
                nextToken,
                /**
                 * Opens a page. Only the first new address of a turn adds to the history.
                 * @param page - The page.
                 */
                navigateSync: (page) => {
                    isRiffling.current = page !== index;
                    navigateSpread(page, window.location.hash !== address);
                },
                onTurned,
            });
            return;
        }
        runSpreadTurnAnimation({
            from: spreadNow,
            to: index,
            paperShellEl: paperShellRef.current,
            turnLayerEl: turnLayerRef.current,
            nextToken,
            navigateSpread,
            onTurned,
        });
    };

    return { starts, showSpread, layOpenAt, navigateSpread, turnToSpread };
}

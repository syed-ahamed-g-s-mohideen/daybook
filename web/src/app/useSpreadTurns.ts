import { ADDRESSED, pageAt } from './chapters';
import { SECTIONS, chapterStarts } from '../utils/bookSpreads';
import type { RefObject } from 'react';
import type { TurnState } from './bookView';
import { flushSync } from 'react-dom';
import { runSpreadTurnAnimation } from '../physics/pageTurns';
import { useNavigate } from 'react-router-dom';

/**
 * Turns the open book of a computer from spread to spread.
 * @param state - The open position.
 * @param book - Elements and actions of the book.
 * @param book.paperShellRef - The paper of the book.
 * @param book.turnLayerRef - Layer for moving copies.
 * @param book.nextToken - Claims the book.
 * @param book.onTurned - Runs when a turn has landed.
 * @returns The chapter starts and the turns.
 */
export function useSpreadTurns(
    state: TurnState,
    {
        paperShellRef,
        turnLayerRef,
        nextToken,
        onTurned,
    }: {
        paperShellRef: RefObject<HTMLDivElement | null>;
        turnLayerRef: RefObject<HTMLDivElement | null>;
        nextToken: () => () => boolean;
        onTurned: () => void;
    },
) {
    const { setCoverState, setPadSide, setSyncRouteIdx, setSubPages, setSheetPage, setOpenProfileDd } = state;
    const { subPages, spreads, spreadNow } = state;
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
     * Opens a spread and gives it the address of its section.
     * @param index - Position in the book.
     */
    const navigateSpread = (index: number) => {
        const { chapter, pages } = placeAt(index);
        const { to } = pageAt(chapter, pages);
        showSpread(index);
        if (to !== (window.location.hash.slice(1) || '/')) void navigate(to);
    };

    /**
     * Turns to a spread.
     * @param index - Position in the book.
     */
    const turnToSpread = (index: number) => {
        setOpenProfileDd(false);
        if (index === spreadNow) return;
        runSpreadTurnAnimation({
            from: spreadNow,
            to: index,
            total: spreads.length,
            starts,
            paperShellEl: paperShellRef.current,
            turnLayerEl: turnLayerRef.current,
            nextToken,
            navigateSpread,
            onTurned,
        });
    };

    return { starts, showSpread, navigateSpread, turnToSpread };
}

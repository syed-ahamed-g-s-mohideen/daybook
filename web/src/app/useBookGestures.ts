import type { BookMoves } from '../physics/types';
import { CHAPTERS } from './chapters';
import type { GestureOptions } from '../physics/gestures/context';
import { type RefObject, useLayoutEffect, useRef } from 'react';
import { bindInteractiveBookGestures } from '../physics/gestures/bindGestures';

/**
 * The position that the drags start from.
 */
type Position = Pick<
    GestureOptions,
    'isPc' | 'coverState' | 'padSide' | 'activeIdx' | 'spread' | 'spreads' | 'starts' | 'partStarts' | 'padTurnedCount'
> &
    Pick<GestureOptions, 'markedSpread' | 'profileName' | 'profileIcon' | 'themeLabel' | 'themeIcon'>;

/**
 * The elements of the book.
 */
type Elements = Record<
    | 'stageRef'
    | 'paperShellRef'
    | 'turnLayerRef'
    | 'padNavRef'
    | 'closedBoardRef'
    | 'closedSpRibbonRef'
    | 'closedTailVisRef',
    RefObject<HTMLElement | null>
>;

/**
 * Binds the drags of the book, again whenever its position changes.
 * @param position - Where the book lies open.
 * @param elements - What can be grabbed and moved.
 * @param moves - What a drag can do.
 */
export function useBookGestures(position: Position, elements: Elements, moves: BookMoves) {
    // Read when a drag starts, so handlers need no rebinding.
    const book = useRef<BookMoves>(null!);
    useLayoutEffect(() => {
        book.current = moves;
    });

    const { isPc, coverState, padSide, activeIdx, spread, spreads, padTurnedCount, markedSpread } = position;
    const { profileName, profileIcon, themeLabel, themeIcon } = position;
    const starts = position.starts.join();
    const partStarts = JSON.stringify(position.partStarts);
    const { stageRef, paperShellRef, turnLayerRef, padNavRef } = elements;
    const { closedBoardRef, closedSpRibbonRef, closedTailVisRef } = elements;
    // Before the book is first seen: bound any later, a page that is grabbed at once would not follow.
    useLayoutEffect(
        () =>
            bindInteractiveBookGestures({
                stageEl: stageRef.current!,
                paperShellEl: paperShellRef.current,
                turnLayerEl: turnLayerRef.current,
                navEl: padNavRef.current,
                closedBoardEl: closedBoardRef.current,
                closedSpRibbonEl: closedSpRibbonRef.current,
                closedTailVisEl: closedTailVisRef.current,
                isPc,
                coverState,
                padSide,
                activeIdx,
                spread,
                spreads,
                starts: starts.split(',').map(Number),
                partStarts: JSON.parse(partStarts) as Record<string, number[]>,
                padTurnedCount,
                markedSpread,
                chapters: CHAPTERS,
                book,
                profileName,
                profileIcon,
                themeLabel,
                themeIcon,
            }),
        [
            stageRef,
            paperShellRef,
            turnLayerRef,
            padNavRef,
            closedBoardRef,
            closedSpRibbonRef,
            closedTailVisRef,
            isPc,
            coverState,
            padSide,
            activeIdx,
            spread,
            spreads,
            starts,
            partStarts,
            padTurnedCount,
            markedSpread,
            profileName,
            profileIcon,
            themeLabel,
            themeIcon,
        ],
    );
}

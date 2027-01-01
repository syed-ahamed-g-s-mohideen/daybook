/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

import type { BookMoves, ChapterMeta } from '../types';

/**
 * What the drag handlers know.
 */
export type GestureOptions = {
    book: { current: BookMoves }; // Always the latest.
    stageEl: HTMLElement | null;
    paperShellEl: HTMLElement | null;
    turnLayerEl: HTMLElement | null;
    navEl: HTMLElement | null;
    closedBoardEl: HTMLElement | null;
    closedSpRibbonEl: HTMLElement | null;
    closedTailVisEl: HTMLElement | null;
    isPc: boolean;
    coverState: 'front' | 'open' | 'back';
    padSide: 'front' | 'back';
    activeIdx: number;
    spread: number; // Open spread of a computer.
    spreads: number;
    starts: number[]; // First spread of each chapter.
    partStarts: Record<string, number[]>; // First spread of each part of the chapters that have parts.
    padTurnedCount: number;
    markedSpread: number | null;
    chapters: ChapterMeta[];
    profileName?: string;
    profileIcon?: string;
    themeLabel?: string;
    themeIcon?: string;
};

/**
 * Options with defaults, and the press binder.
 */
export type Gesture = GestureOptions & {
    stageEl: HTMLElement;
    profileName: string;
    profileIcon: string;
    themeLabel: string;
    themeIcon: string;
    listen: (el: Element | null, handler: (ev: PointerEvent) => void) => void;
    suppressNextClick: () => void;
};

/**
 * Swallows the click that the browser sends at the end of a drag.
 */
export const suppressNextClick = () => {
    /**
     * Stops one click before anything hears it.
     * @param ev - The click.
     */
    const swallow = (ev: Event) => {
        ev.preventDefault();
        ev.stopPropagation();
    };
    window.addEventListener('click', swallow, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 260);
};

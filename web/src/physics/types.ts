/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

export type ChapterMeta = {
    to: string;
    label: string;
    num: string;
    icon: string;
    tabVar: string;
};

export type CurlSession = {
    W: number;
    H: number;
    cx: number;
    cy: number;
    update: (x: number, y: number, anchorX?: number) => void;
    cleanup: () => void;
};

/**
 * What the book can be told to do.
 */
export type BookMoves = {
    nextToken: () => () => boolean;
    onShowChapter: (idx: number) => void; // Back of the pad.
    navigateSpread: (index: number) => void;
    onLayOpenAt: (index: number) => void;
    /**
     * Shows a spread with the book open.
     */
    onShowSpread: (index: number) => void; // No new address while held.
    onOpenCover: (targetIdx?: number, startDeg?: number, toSpread?: number) => void;
    onCoverState: (state: 'front' | 'open' | 'back') => void;
    onCloseCover: (which: 'front' | 'back') => void;
    onTurnPadOver: () => void;
    onToggleBookmark: (next: number | null) => void;
};

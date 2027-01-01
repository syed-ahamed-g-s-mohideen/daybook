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
    navigateSync: (idx: number) => void;
    onShowChapter: (idx: number) => void; // No new address while held.
    navigateSpread: (index: number) => void;
    onShowSpread: (index: number) => void; // No new address while held.
    onOpenCover: (targetIdx?: number, startDeg?: number) => void;
    onCoverState: (state: 'front' | 'open' | 'back') => void;
    onCloseCover: (which: 'front' | 'back') => void;
    onTurnPadOver: () => void;
    onToggleBookmark: (next: number | null) => void;
};

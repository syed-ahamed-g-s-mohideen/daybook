import type { SubPageKey } from '../book/types';
import type { Dispatch, ReactNode, SetStateAction } from 'react';
import type { BookSpread } from '../utils/bookSpreads';
import type { ChapterMeta } from '../physics/types';
import type { CoverState } from './chapters';
import type { Profile } from '../profiles';
import type { Spread } from '../book/chapter';
import type { SubPagesState } from '../book/types';
import { headerParts } from './headerParts';
import { useBookTurns } from './useBookTurns';

/**
 * What the book is drawn from, on a computer and on the pad.
 */
export type BookView = ReturnType<typeof useBookTurns> &
    ReturnType<typeof headerParts> & {
        isPhone: boolean;
        padHeight: number;
        backPages: number; // Pages of the chapter that the back of the pad shows.
        backPage: number; // The open one of them, from 0.
        coverState: CoverState;
        padSide: 'front' | 'back';
        frontIdx: number;
        safeBackIdx: number;
        padTurnedCount: number;
        markedSpread: number | null;
        markedChapter: number | null;
        saveBookmark: (next: number | null) => void;
        cycleTheme: () => void;
        curThemeObj: { label: string; icon: string };
        activeProfile: Profile;
        activeCh: ChapterMeta;
        spread: Spread;
        subPages: SubPagesState; // The part that each chapter with parts is open at.
        onSubPageTurn: (key: SubPageKey, delta: number) => void;
        sheet: BookSpread; // What is open.
        spreadNow: number; // Open spread of the book, or page of the front of the pad.
        spreadCount: number;
        chapterStarts: number[];
        partStarts: Record<keyof SubPagesState, number[]>; // First spread of each part.
        errorBanner: ReactNode;
    };

/**
 * What the turns of the book are decided by.
 */
export type BackPlace = { idx: number; sub: number; page: number };

export type TurnState = {
    isPc: boolean;
    coverState: CoverState;
    setCoverState: Dispatch<SetStateAction<CoverState>>;
    padSide: 'front' | 'back';
    setPadSide: Dispatch<SetStateAction<'front' | 'back'>>;
    setPadBackIdx: Dispatch<SetStateAction<number>>;
    setSyncRouteIdx: Dispatch<SetStateAction<number>>;
    setSheetPage: Dispatch<SetStateAction<number>>;
    setBackPlace: Dispatch<SetStateAction<BackPlace | null>>;
    spreads: BookSpread[];
    spreadNow: number;
    sheet: BookSpread;
    frontIdx: number;
    safeBackIdx: number;
    displayedIdx: number;
    padTurnedCount: number;
    markedSpread: number | null;
    saveBookmark: (next: number | null) => void;
    subPages: SubPagesState;
    setSubPages: Dispatch<SetStateAction<SubPagesState>>;
    setOpenProfileDd: Dispatch<SetStateAction<boolean>>;
    activeProfile: Profile;
    curThemeObj: { label: string; icon: string };
};

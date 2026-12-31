import type { ReactNode } from 'react';
import type { ChapterMeta } from '../physics/types';
import type { CoverState } from './chapters';
import type { Profile } from '../profiles';
import type { Spread } from '../book/chapter';
import { headerParts } from './headerParts';
import { useBookTurns } from './useBookTurns';

/**
 * What the book is drawn from, on a computer and on the pad.
 */
export type BookView = ReturnType<typeof useBookTurns> &
    ReturnType<typeof headerParts> & {
        isPhone: boolean;
        coverState: CoverState;
        padSide: 'front' | 'back';
        frontIdx: number;
        safeBackIdx: number;
        padTurnedCount: number;
        bookmarkedIdx: number | null;
        saveBookmark: (next: number | null) => void;
        cycleTheme: () => void;
        curThemeObj: { label: string; icon: string };
        activeProfile: Profile;
        activeCh: ChapterMeta;
        spread: Spread;
        errorBanner: ReactNode;
    };

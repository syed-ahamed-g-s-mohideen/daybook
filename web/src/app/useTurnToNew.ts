import type { BookData } from '../book/types';
import { takeMade } from '../api';
import type { BookSpread, PageList, Slice } from '../utils/bookSpreads';
import { useEffect, useLayoutEffect, useRef } from 'react';

/**
 * Where the book is open, and how to turn it.
 */
export type OpenPlace = {
    spreads: BookSpread[];
    sheet: BookSpread;
    lists: PageList[][];
    rightLists: (string[] | null)[];
    isBack: boolean; // The back of the pad is up.
    turnToSpread: (target: number) => void;
    turnBackPage: (delta: number) => void;
};

/**
 * Finds the spread of a section that shows an item.
 * @param spreads - The book.
 * @param lists - The lists of every section.
 * @param section - The section to look in.
 * @param id - Name of the item.
 * @param rightLists - Lists of the right half of each section.
 * @returns Position in the book, or -1 where the section does not list it.
 */
function spreadShowing(
    spreads: BookSpread[],
    lists: PageList[][],
    section: number,
    id: string,
    rightLists: (string[] | null)[],
): number {
    for (const { key, ids } of lists[section]) {
        const index = ids?.indexOf(id) ?? -1;
        if (index < 0) continue;
        /**
         * Whether a part of the list holds the item.
         * @param slice - The part.
         * @returns True when it does.
         */
        const holds = (slice?: Slice | null) => !!slice && index >= slice.from && index < slice.to;

        return spreads.findIndex(
            (spread) =>
                spread.section === section &&
                ([spread.left, spread.right].some((page) => page?.key === key && holds(page)) ||
                    (holds(spread.first[key]) &&
                        (!spread.half || (spread.half === 'right') === rightLists[section]!.includes(key)))), // Halves mean lists.
        );
    }
    return -1;
}

/**
 * Turns the book to what has just been made in this window, where the open chapter page lists it on another leaf.
 * What another window made turns nothing.
 * @param data - The book.
 * @param isReady - Whether all of it is loaded.
 * @param place - Where the book is open.
 */
export function useTurnToNew(data: BookData, isReady: boolean, place: OpenPlace) {
    const latest = useRef(place);
    useLayoutEffect(() => {
        latest.current = place;
    });

    // The new thing whose page is still looked for: it is listed only once the book has loaded it again, and some
    // lists are loaded after the record they are made from. The search ends after a short while.
    const sought = useRef<{ id: string; until: number } | null>(null);
    useEffect(() => {
        if (!isReady) return;
        const id = takeMade();
        if (id) sought.current = { id, until: Date.now() + 5000 };
        if (!sought.current || Date.now() > sought.current.until) return;

        const { spreads, sheet, lists, rightLists, isBack, turnToSpread, turnBackPage } = latest.current;
        const target = spreadShowing(spreads, lists, sheet.section, sought.current.id, rightLists);
        if (target < 0) return;
        sought.current = null;
        if (target === spreads.indexOf(sheet)) return;
        if (isBack) turnBackPage(target - spreads.indexOf(sheet));
        else turnToSpread(target);
    }, [data, isReady]);
}

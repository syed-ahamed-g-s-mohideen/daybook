import type { BookData } from '../book/types';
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
                        (!spread.half || (spread.half === 'right') === !!rightLists[section]?.includes(key)))),
        );
    }
    return -1;
}

/**
 * Turns the book to what has just been written into it, where the open chapter page lists it on another leaf.
 * @param data - The book.
 * @param isReady - Whether all of it is loaded.
 * @param journal - The journal that is open, whose entries are no news.
 * @param place - Where the book is open.
 */
export function useTurnToNew(data: BookData, isReady: boolean, journal: string, place: OpenPlace) {
    const latest = useRef(place);
    useLayoutEffect(() => {
        latest.current = place;
    });

    const known = useRef<{ journal: string; ids: Set<string> } | null>(null);
    // The new thing whose page is still looked for: some lists are loaded after the record they are made from.
    const sought = useRef<{ id: string; looks: number } | null>(null);
    useEffect(() => {
        if (!isReady) return;
        const lists = [data.todos, data.events, data.notes, data.transactions, data.recurring, data.accounts];
        const ids = [...lists, data.checklists].flatMap((list) => list.map(({ id }) => id));
        const before = known.current;
        known.current = { journal, ids: new Set(ids) };
        if (before?.journal !== journal) return;
        // Only one new thing was written here; many at once were loaded.
        const added = ids.filter((id) => !before.ids.has(id));
        if (added.length === 1) sought.current = { id: added[0], looks: 3 };
        if (!sought.current || sought.current.looks === 0) return;
        sought.current.looks -= 1;

        const { spreads, sheet, lists: listed, rightLists, isBack, turnToSpread, turnBackPage } = latest.current;
        const target = spreadShowing(spreads, listed, sheet.section, sought.current.id, rightLists);
        if (target < 0) return;
        sought.current = null;
        if (target === spreads.indexOf(sheet)) return;
        if (isBack) turnBackPage(target - spreads.indexOf(sheet));
        else turnToSpread(target);
    }, [data, isReady, journal]);
}

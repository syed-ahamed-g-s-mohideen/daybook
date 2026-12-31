import type { Chapter, Spread } from '../book/chapter';
import { allNotesZone } from './allNotesZone';
import { notesLists } from './notesLists';
import { pinnedNotesZone } from './pinnedNotesZone';

/**
 * Draws Notes: the pinned ones beside all the others.
 * @param chapter - The book and what the pages need of it.
 * @returns What it shows.
 */
export function notesChapter(chapter: Chapter): Spread {
    const lists = notesLists(chapter);

    return { left: pinnedNotesZone(chapter, lists), right: allNotesZone(chapter, lists) };
}

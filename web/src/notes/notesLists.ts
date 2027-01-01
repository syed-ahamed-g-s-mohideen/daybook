import type { Chapter } from '../book/chapter';
import type { Note } from '../../../shared/schemas';
import { STICKY_COLORS } from '../utils/labels';

/**
 * Finds the notes that the search matches, in the order they were put in.
 * @param chapter - The notes, their order and the search.
 * @returns The search, the pinned notes and the other ones.
 */
export function sortNotes(chapter: Pick<Chapter, 'data' | 'meta' | 'noteSearch'>) {
    const { data, meta, noteSearch } = chapter;
    const orderIndex = new Map(meta.noteOrder.map((id, i) => [id, i]));
    const orderedNotes = [...data.notes].sort(
        (a, b) => (orderIndex.get(a.id) ?? 9999) - (orderIndex.get(b.id) ?? 9999),
    );
    const q = noteSearch.trim().toLowerCase();
    const matchingNotes = q
        ? orderedNotes.filter((n) => n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q))
        : orderedNotes;

    return {
        q,
        pinnedNotes: matchingNotes.filter((n) => n.pinned),
        otherNotes: matchingNotes.filter((n) => !n.pinned),
    };
}

/**
 * Sorts, searches and pages the notes, and says how to move one.
 * @param chapter - The book and what the pages need of it.
 * @returns What it shows.
 */
export function notesLists(
    chapter: Pick<Chapter, 'data' | 'meta' | 'mode' | 'subPages' | 'noteSearch' | 'onReorderNote'>,
) {
    const { meta, mode, subPages, onReorderNote } = chapter;
    const { q, pinnedNotes, otherNotes } = sortNotes(chapter);

    const pinnedPerPage = mode === 'pc' ? 4 : mode === 'tablet' ? 2 : 1;
    const otherPerPage = mode === 'pc' ? 4 : mode === 'tablet' ? 4 : 2;
    const pPages = Math.max(1, Math.ceil(pinnedNotes.length / pinnedPerPage));
    const oPages = Math.max(1, Math.ceil(otherNotes.length / otherPerPage));
    const safeP = Math.min(subPages.pinnedNotes, pPages - 1);
    const safeO = Math.min(subPages.notes, oPages - 1);
    const visiblePinned = pinnedNotes.slice(safeP * pinnedPerPage, (safeP + 1) * pinnedPerPage);
    const visibleOther = otherNotes.slice(safeO * otherPerPage, (safeO + 1) * otherPerPage);

    // The default colour follows the id, so it stays.
    /**
     * Colour of a note, as chosen or else by its id.
     * @param note - The note.
     * @returns Its place among the colours.
     */
    const colorFor = (note: Note) =>
        meta.noteColors[note.id] ??
        [...note.id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % STICKY_COLORS.length;

    // Moving swaps a note with its neighbour.
    /**
     * Moves a note one place within the pinned or the other notes.
     * @param note - The note.
     * @param step - Back or on.
     */
    const moveNote = (note: Note, step: -1 | 1) => {
        const zone = note.pinned ? pinnedNotes : otherNotes;
        const neighbour = zone[zone.indexOf(note) + step] as Note | undefined;
        if (!neighbour) return;
        const [first, second] = step < 0 ? [note, neighbour] : [neighbour, note];
        onReorderNote(first.id, second.id, note.pinned);
    };

    return {
        q,
        pinnedNotes,
        otherNotes,
        pPages,
        oPages,
        safeP,
        safeO,
        visiblePinned,
        visibleOther,
        colorFor,
        moveNote,
    };
}

/**
 * What both halves of the Notes chapter are drawn from.
 */
export type NoteLists = ReturnType<typeof notesLists>;

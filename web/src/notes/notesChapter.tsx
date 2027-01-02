import { type Chapter, type Spread, addButton, laterSpread } from '../book/chapter';
import { STICKY_COLORS } from '../utils/labels';
import { InlinePager } from '../book/InlinePager';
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

    const { sheet, sheetCount, onSubPageTurn } = chapter;
    const later = laterSpread(
        chapter,
        'Notes',
        <InlinePager
            pageKey="notes"
            safePage={sheet.page}
            pages={sheetCount}
            label="notes page"
            onSubPageTurn={onSubPageTurn}
        />,
        (page) => (page.key === 'pinned' ? pinnedNotesZone(chapter, lists, page) : allNotesZone(chapter, lists, page)),
        addButton('open-note-modal', '+ Stick Note', () =>
            chapter.onOpenModal({ type: 'note', colorIdx: chapter.data.notes.length % STICKY_COLORS.length }),
        ),
    );
    return later ?? { left: pinnedNotesZone(chapter, lists), right: allNotesZone(chapter, lists) };
}

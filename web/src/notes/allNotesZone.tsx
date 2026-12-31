import type { Chapter } from '../book/chapter';
import { InlinePager } from '../book/InlinePager';
import type { NoteLists } from './notesLists';
import { StickyNoteCard } from './StickyNoteCard';

/**
 * The notes that are not pinned, with the search.
 * @param chapter - The book and what the pages need of it.
 * @param lists - The notes, sorted and paged.
 * @returns What it shows.
 */
export function allNotesZone(chapter: Chapter, lists: NoteLists) {
    const {
        waitFor,
        noteSearch,
        onChangeNoteSearch,
        draggedNoteId,
        setDraggedNoteId,
        onSubPageTurn,
        onOpenModal,
        onReorderNote,
        onToggleNotePin,
        onDeleteNote,
    } = chapter;
    const { q, otherNotes, oPages, safeO, visibleOther, colorFor, moveNote } = lists;
    return (
        <div
            data-test="all-notes-zone"
            className="flex flex-1 flex-col"
            onDragOver={(ev) => ev.preventDefault()}
            onDrop={() => {
                if (draggedNoteId) onReorderNote(draggedNoteId, null, false);
            }}
        >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-serif text-base font-bold">All Notes ({otherNotes.length})</h3>
                <div className="flex items-center gap-1.5">
                    <input
                        type="search"
                        data-test="note-search"
                        aria-label="Search notes"
                        placeholder="Search notes…"
                        value={noteSearch}
                        onChange={(e) => onChangeNoteSearch(e.target.value)}
                        className="w-28 rounded-lg border border-[var(--paper-border)] bg-[var(--paper-card)] px-2 py-0.5 text-xs text-[var(--ink)] sm:w-36"
                    />
                    <InlinePager
                        pageKey="notes"
                        safePage={safeO}
                        pages={oPages}
                        label="notes page"
                        onSubPageTurn={onSubPageTurn}
                    />
                </div>
            </div>
            {waitFor('notes') ? (
                waitFor('notes')
            ) : visibleOther.length > 0 ? (
                <div className="grid auto-rows-fr gap-2.5 px-0.5 pt-1 sm:grid-cols-2">
                    {visibleOther.map((n) => (
                        <StickyNoteCard
                            key={n.id}
                            note={n}
                            colorIdx={colorFor(n)}
                            onTogglePin={onToggleNotePin}
                            onEdit={(item, cIdx) => onOpenModal({ type: 'note', editing: item, colorIdx: cIdx })}
                            onDelete={onDeleteNote}
                            onDragStart={setDraggedNoteId}
                            onMove={moveNote}
                            onDropOnNote={(targetId, targetPinned) => {
                                if (draggedNoteId) onReorderNote(draggedNoteId, targetId, targetPinned);
                            }}
                        />
                    ))}
                </div>
            ) : (
                <p className="rounded-xl border border-dashed border-[var(--paper-border)] p-5 text-center text-xs text-[var(--ink-muted)]">
                    {q ? 'No matching notes found.' : 'All your notes are pinned — click + Stick Note to add more.'}
                </p>
            )}
        </div>
    );
}

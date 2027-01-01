import { type Chapter, onFirst, ruled } from '../book/chapter';
import type { ListPage } from '../utils/bookSpreads';
import { InlinePager } from '../book/InlinePager';
import type { NoteLists } from './notesLists';
import { STICKY_COLORS } from '../utils/labels';
import { StickyNoteCard } from './StickyNoteCard';

/**
 * The pinned notes, which a note can be dropped on.
 * @param chapter - The book and what the pages need of it.
 * @param lists - The notes, sorted and paged.
 * @param page - Their part on a later page.
 * @returns What it shows.
 */
export function pinnedNotesZone(chapter: Chapter, lists: NoteLists, page?: ListPage) {
    const {
        data,
        waitFor,
        draggedNoteId,
        setDraggedNoteId,
        onSubPageTurn,
        onOpenModal,
        onReorderNote,
        onToggleNotePin,
        onDeleteNote,
        sheet,
    } = chapter;
    const { pinnedNotes, pPages, safeP, colorFor, moveNote } = lists;
    const visiblePinned = page
        ? pinnedNotes.slice(page.from, page.to)
        : onFirst(chapter, 'pinned', pinnedNotes, lists.visiblePinned);
    return (
        <div
            data-test="pinned-notes-zone"
            className={`flex flex-1 flex-col ${ruled(chapter, 'pinned')}`}
            onDragOver={(ev) => ev.preventDefault()}
            onDrop={() => {
                if (draggedNoteId) onReorderNote(draggedNoteId, null, true);
            }}
        >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-serif text-base font-bold">Pinned Notes ({pinnedNotes.length})</h3>
                <div className="flex items-center gap-1.5">
                    {!sheet && (
                        <InlinePager
                            pageKey="pinnedNotes"
                            safePage={safeP}
                            pages={pPages}
                            label="pinned notes page"
                            onSubPageTurn={onSubPageTurn}
                        />
                    )}
                    {!page && (
                        <button
                            type="button"
                            data-test="open-note-modal"
                            className="cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold text-white shadow-xs fill-accent"
                            onClick={() =>
                                onOpenModal({ type: 'note', colorIdx: data.notes.length % STICKY_COLORS.length })
                            }
                        >
                            + Stick Note
                        </button>
                    )}
                </div>
            </div>
            {waitFor('notes') ? (
                waitFor('notes')
            ) : visiblePinned.length > 0 ? (
                <div className="grid auto-rows-fr gap-2.5 px-0.5 pt-1 sm:grid-cols-2">
                    {visiblePinned.map((n) => (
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
                <p className="ink-box p-5 text-center text-xs text-[var(--ink-muted)]">
                    Click the pin icon on any sticker to keep it here.
                </p>
            )}
        </div>
    );
}

import { EditIcon, MoveIcon, PinIcon, TrashIcon } from '../icons';
import type { Note } from '../../../shared/schemas';
import { STICKY_COLORS } from '../utils/labels';
import { flushSync } from 'react-dom';
import { holdRowFocus } from '../focus';
import { useCallback, useState } from 'react';

/**
 * Pastel sticky-note card with washi tape, pushpin button, edit/delete actions, and drag-reorder support.
 * @param props - Note item, resolved color index, and interaction callbacks.
 * @param props.note - The note.
 * @param props.colorIdx - Place of its colour.
 * @param props.onTogglePin - Pins or unpins it.
 * @param props.onEdit - Opens its form.
 * @param props.onDelete - Removes it.
 * @param props.onDragStart - Notes that it is being dragged.
 * @param props.onDropOnNote - Drops the dragged note before this one.
 * @param props.onMove - Moves it one place, by keyboard or button.
 * @returns Sticky note article.
 */
export function StickyNoteCard({
    note,
    colorIdx,
    onTogglePin,
    onEdit,
    onDelete,
    onDragStart,
    onDropOnNote,
    onMove,
}: {
    note: Note;
    colorIdx: number;
    onTogglePin: (note: Note) => void;
    onEdit: (note: Note, colorIdx: number) => void;
    onDelete: (id: string) => void;
    onDragStart: (id: string) => void;
    onDropOnNote: (targetId: string, targetPinned: boolean) => void;
    onMove: (note: Note, step: -1 | 1) => void;
}) {
    const color = STICKY_COLORS[colorIdx % STICKY_COLORS.length];
    const [isOpen, setIsOpen] = useState(false);
    const [isCut, setIsCut] = useState(false);

    // Whether the text is cut depends on the width of the card, which changes with the window.
    const watchText = useCallback((text: HTMLParagraphElement) => {
        const watcher = new ResizeObserver(() => setIsCut(text.scrollHeight > text.clientHeight + 1));
        watcher.observe(text);
        return () => watcher.disconnect();
    }, []);

    return (
        <article
            draggable
            data-test="sticky-note"
            data-note-id={note.id}
            onDragStart={() => onDragStart(note.id)}
            onDragOver={(ev) => ev.preventDefault()}
            onDrop={(ev) => {
                ev.preventDefault();
                ev.stopPropagation();
                onDropOnNote(note.id, note.pinned);
            }}
            className="sticker flex min-w-0 cursor-grab flex-col p-3 active:cursor-grabbing"
            style={{
                background: color.bg,
                border: `1.5px solid ${color.border}`,
                color: color.ink,
                transform: `rotate(${color.tilt})`,
            }}
        >
            <span className="washi-tape" aria-hidden />
            <div className="mb-1 flex items-start justify-between gap-1.5">
                <h4 className="min-w-0 truncate font-serif text-[13px] leading-snug font-bold">{note.title}</h4>
                <button
                    type="button"
                    data-test={`pin-note-${note.id}`}
                    aria-label={`Pin ${note.title}`}
                    aria-pressed={note.pinned}
                    title={note.pinned ? 'Pinned — click to unpin' : 'Pin to top'}
                    className={`pin-tack shrink-0 ${note.pinned ? 'is-pinned' : 'is-unpinned'}`}
                    onClick={() => onTogglePin(note)}
                >
                    <PinIcon pinned={note.pinned} />
                </button>
            </div>
            <p
                key={note.body}
                ref={watchText}
                className={`sticker-body text-xs leading-snug break-words whitespace-pre-line opacity-90 ${isOpen ? 'is-open' : ''}`}
            >
                {note.body}
            </p>
            <div className="mb-2">
                {(isCut || isOpen) && (
                    <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-label={`${isOpen ? 'Show less of' : 'Read more of'} ${note.title}`}
                        className="min-h-6 cursor-pointer text-[12px] font-bold underline"
                        onClick={() => setIsOpen(!isOpen)}
                    >
                        {isOpen ? 'Show less' : 'Read more'}
                    </button>
                )}
            </div>
            <div className="mt-auto flex items-center justify-between pt-0.5">
                <div className="flex items-center gap-1">
                    {([-1, 1] as const).map((step) => (
                        <button
                            key={step}
                            type="button"
                            data-test={`${step < 0 ? 'up' : 'down'}-note-${note.id}`}
                            aria-label={`Move ${note.title} ${step < 0 ? 'up' : 'down'}`}
                            title={step < 0 ? 'Move up, or drag the note' : 'Move down, or drag the note'}
                            className="icon-action-sticky"
                            onClick={(ev) => {
                                const keepRow = holdRowFocus();
                                flushSync(() => onMove(note, step));
                                ev.currentTarget.focus();
                                keepRow(); // the note may have gone to another page
                            }}
                        >
                            <MoveIcon isDown={step > 0} />
                        </button>
                    ))}
                </div>
                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        data-test={`edit-note-${note.id}`}
                        aria-label={`Edit ${note.title}`}
                        title="Edit"
                        className="icon-action-sticky"
                        onClick={() => onEdit(note, colorIdx)}
                    >
                        <EditIcon />
                    </button>
                    <button
                        type="button"
                        data-test={`del-note-${note.id}`}
                        aria-label={`Delete ${note.title}`}
                        title="Delete"
                        className="icon-action-sticky icon-action-sticky-danger"
                        onClick={() => onDelete(note.id)}
                    >
                        <TrashIcon />
                    </button>
                </div>
            </div>
        </article>
    );
}

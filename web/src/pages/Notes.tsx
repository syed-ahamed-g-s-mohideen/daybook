import { Pencil, Pin, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Note } from '../../../shared/schemas';
import { api } from '../api';
import { readWorkspace } from '../profiles';
import { Action, Card, Empty, Field, Form, Page, QUIET } from '../ui';
import { useData } from '../useData';

const orderKey = () => `daybook:note-order:${readWorkspace()}`;

const STICKY_TONES = ['sticky-tone-0', 'sticky-tone-1', 'sticky-tone-2', 'sticky-tone-3'];

/**
 * Picks a deterministic theme-aware sticky-note tone class for a note id.
 * @param id - Note id.
 * @returns Theme-aware sticky tone class name.
 */
function stickyStyle(id: string) {
    let hash = 0;
    for (let index = 0; index < id.length; index++) hash = (hash * 31 + id.charCodeAt(index)) % STICKY_TONES.length;
    return STICKY_TONES[hash];
}

function readOrder(): string[] {
    const saved = localStorage.getItem(orderKey());
    return saved ? (JSON.parse(saved) as string[]) : [];
}

/**
 * Moves one note id into the position of another.
 * @param ids - Current ordered note ids.
 * @param fromId - Dragged note id.
 * @param toId - Drop target note id.
 * @returns Reordered note ids.
 */
function moveNote(ids: string[], fromId: string, toId: string) {
    if (fromId === toId) return ids;
    const without = ids.filter((id) => id !== fromId);
    const target = ids.indexOf(toId);
    without.splice(target, 0, fromId);
    return without;
}

/**
 * @returns Notes arranged as theme-aware equal-grid sticky notes that can be searched, pinned, edited and dragged.
 */
export function Notes() {
    const { data, error, run } = useData<Note[]>('/notes');
    const [search, setSearch] = useState('');
    const [order, setOrder] = useState<string[]>(readOrder);
    const [overId, setOverId] = useState('');
    // The note as it was when the editor opened. Only what differs from it is saved, so what another window
    // changed meanwhile in the other field is not put back.
    const [opened, setOpened] = useState<Note>();
    const [title, setTitle] = useState('');
    const [body, setBody] = useState('');
    const [deletedMessage, setDeletedMessage] = useState('');
    const openedRef = useRef<Note>(undefined);
    const titleInput = useRef<HTMLInputElement>(null);
    const isDirty = opened ? title !== opened.title || body !== opened.body : title !== '' || body !== '';
    const wanted = search.toLowerCase();
    const rank = (id: string) => {
        const index = order.indexOf(id);
        return index === -1 ? order.length : index;
    };
    const shown = data
        ?.filter((note) => `${note.title} ${note.body}`.toLowerCase().includes(wanted))
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || rank(a.id) - rank(b.id));

    /**
     * Switches the editor to a note, or clears it back to a new note.
     * @param note - The note to open, or undefined for a blank new note.
     */
    const openNote = (note?: Note) => {
        openedRef.current = note;
        setOpened(note);
        setTitle(note?.title ?? '');
        setBody(note?.body ?? '');
        setDeletedMessage('');
    };

    useEffect(() => {
        openedRef.current = opened;
    }, [opened]);

    if (opened && !data!.some((note) => note.id === opened.id)) {
        setOpened(undefined);
        if (isDirty) {
            setDeletedMessage('This note was deleted. Your text is kept as a new note.');
        } else {
            setTitle('');
            setBody('');
        }
    }

    /**
     * Opens a note in the editor and takes the person there, which may be far up the page.
     * @param note - The note.
     */
    const edit = (note: Note) => {
        if (opened?.id !== note.id) {
            if (isDirty && !window.confirm('Discard what you typed?')) return;
            flushSync(() => openNote(note));
        }
        // Safari's engine does not always scroll to what takes the focus, so the page is scrolled too.
        titleInput.current!.scrollIntoView({ block: 'center' });
        titleInput.current!.focus();
    };

    /** Leaves the editor back to a blank new note, asking first when text would be lost. */
    const cancel = () => {
        if (isDirty && !window.confirm('Discard what you typed?')) return;
        openNote(undefined);
    };

    /**
     * Moves the dragged note to the drop target's place and saves the order in this browser.
     * @param fromId - Dragged note id.
     * @param toId - Target note id.
     */
    const reorder = (fromId: string, toId: string) => {
        const next = moveNote(
            shown!.map((item) => item.id),
            fromId,
            toId,
        );
        setOrder(next);
        localStorage.setItem(orderKey(), JSON.stringify(next));
    };

    return (
        <Page title="Notes" error={error || deletedMessage}>
            <div className="grid items-start gap-6 xl:grid-cols-[minmax(300px,360px)_1fr]">
                <div className="min-w-0">
                    <Card title={opened ? 'Edit note' : 'New note'} test="note-editor">
                        <Form
                            test="note-form"
                            columns={1}
                            action={opened ? 'Save changes' : 'Add note'}
                            onSave={async () => {
                                const savingId = opened?.id;
                                const saved = await run(() => {
                                    if (!opened) return api('/notes', 'POST', { title, body, pinned: false });

                                    const changed = [
                                        ...(title === opened.title ? [] : [['title', title]]),
                                        ...(body === opened.body ? [] : [['body', body]]),
                                    ];
                                    return api(`/notes/${opened.id}`, 'PATCH', Object.fromEntries(changed));
                                });
                                // Another note may have been opened while this one was saving. It stays open.
                                if (saved) {
                                    setDeletedMessage('');
                                    if (openedRef.current?.id === savingId) {
                                        openedRef.current = undefined;
                                        setOpened(undefined);
                                        setTitle('');
                                        setBody('');
                                    }
                                }
                                return saved;
                            }}
                        >
                            <Field label="Title">
                                <input
                                    name="title"
                                    required
                                    ref={titleInput}
                                    value={title}
                                    onChange={(event) => setTitle(event.target.value)}
                                />
                            </Field>
                            <Field label="Text">
                                <textarea
                                    name="body"
                                    rows={3}
                                    value={body}
                                    onChange={(event) => setBody(event.target.value)}
                                />
                            </Field>
                        </Form>
                        {opened && (
                            <button type="button" className={`${QUIET} mt-3`} data-test="cancel" onClick={cancel}>
                                Cancel
                            </button>
                        )}
                    </Card>
                    <Card title="Find a note" test="note-search">
                        <Field label="Search notes">
                            <input
                                type="search"
                                data-test="search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </Field>
                    </Card>
                </div>
                <div className="min-w-0">
                    {shown && !shown.length && <Empty>No notes to show.</Empty>}
                    <div className="grid auto-rows-fr gap-4 pt-2 sm:grid-cols-2">
                        {shown?.map((note) => (
                            <section
                                key={note.id}
                                data-test="note"
                                draggable
                                onDragStart={(event) => event.dataTransfer.setData('text/plain', note.id)}
                                onDragOver={(event) => {
                                    event.preventDefault();
                                    setOverId(note.id);
                                }}
                                onDrop={(event) => {
                                    event.preventDefault();
                                    setOverId('');
                                    reorder(event.dataTransfer.getData('text/plain'), note.id);
                                }}
                                onDragEnd={() => setOverId('')}
                                className={`relative flex min-h-[168px] min-w-0 cursor-grab flex-col rounded-xl border p-4 shadow-md transition-transform hover:-translate-y-0.5 active:cursor-grabbing ${stickyStyle(note.id)} ${overId === note.id ? 'ring-2 ring-[var(--accent)]' : ''}`}
                            >
                                <span aria-hidden className="washi-tape mx-auto -mt-6 mb-2 h-3.5 w-14 rounded-sm" />
                                <div className="mb-2 flex items-start justify-between gap-2">
                                    <h2 className="min-w-0 flex-1 font-serif text-base font-bold leading-snug">
                                        {note.title}
                                    </h2>
                                    <Action
                                        className="pin-tack shrink-0"
                                        aria-pressed={note.pinned}
                                        title={note.pinned ? 'Unpin' : 'Pin'}
                                        onClick={() =>
                                            run(() => api(`/notes/${note.id}`, 'PATCH', { pinned: !note.pinned }))
                                        }
                                    >
                                        <Pin aria-hidden className="size-3.5" />
                                        <span className="sr-only">{note.pinned ? 'Unpin' : 'Pin'}</span>
                                    </Action>
                                </div>
                                <p className="mb-3 flex-1 whitespace-pre-wrap text-sm leading-snug">{note.body}</p>
                                <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                                    <span className="text-xs opacity-75">{note.pinned ? 'Pinned' : 'Drag'}</span>
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            className="icon-action-sticky"
                                            title="Edit"
                                            onClick={() => edit(note)}
                                        >
                                            <Pencil aria-hidden className="size-3.5" />
                                            <span className="sr-only">Edit</span>
                                        </button>
                                        <Action
                                            className="icon-action-sticky icon-action-sticky-danger"
                                            aria-label={`Delete ${note.title}`}
                                            data-test="delete"
                                            title={`Delete ${note.title}`}
                                            onClick={() => run(() => api(`/notes/${note.id}`, 'DELETE'))}
                                        >
                                            <Trash2 aria-hidden className="size-3.5" />
                                        </Action>
                                    </div>
                                </div>
                            </section>
                        ))}
                    </div>
                </div>
            </div>
        </Page>
    );
}

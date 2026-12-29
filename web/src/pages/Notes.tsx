import { Pin } from 'lucide-react';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Note } from '../../../shared/schemas';
import { api } from '../api';
import { readWorkspace } from '../profiles';
import { Action, Card, Empty, Field, Form, Page, QUIET, Remove } from '../ui';
import { useData } from '../useData';

const orderKey = () => `daybook:note-order:${readWorkspace()}`;

const STICKY_STYLES = [
    'border-amber-300 bg-amber-100 text-stone-900 dark:border-amber-700/80 dark:bg-amber-950/75 dark:text-amber-50',
    'border-emerald-300 bg-emerald-100 text-stone-900 dark:border-emerald-700/80 dark:bg-emerald-950/75 dark:text-emerald-50',
    'border-sky-300 bg-sky-100 text-stone-900 dark:border-sky-700/80 dark:bg-sky-950/75 dark:text-sky-50',
    'border-orange-300 bg-orange-100 text-stone-900 dark:border-orange-700/80 dark:bg-orange-950/75 dark:text-orange-50',
    'border-violet-300 bg-violet-100 text-stone-900 dark:border-violet-700/80 dark:bg-violet-950/75 dark:text-violet-50',
];

const STICKY_BUTTON = `${QUIET} bg-white/80 hover:bg-white dark:bg-stone-900/80 dark:hover:bg-stone-800`;

/**
 * Picks a deterministic sticky-note color class for a note id.
 * @param id - Note id.
 * @returns Tailwind border, background and text classes.
 */
function stickyStyle(id: string) {
    let hash = 0;
    for (let index = 0; index < id.length; index++) hash = (hash * 31 + id.charCodeAt(index)) % STICKY_STYLES.length;
    return STICKY_STYLES[hash];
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
 * @returns Notes arranged as colorful sticky notes that can be searched, pinned, edited and dragged to reorder.
 */
export function Notes() {
    const { data, error, run } = useData<Note[]>('/notes');
    const [search, setSearch] = useState('');
    const [order, setOrder] = useState<string[]>(readOrder);
    const [overId, setOverId] = useState('');
    // The note as it was when the editor opened. Only what differs from it is saved, so what another window
    // changed meanwhile in the other field is not put back.
    const [opened, setOpened] = useState<Note>();
    const titleInput = useRef<HTMLInputElement>(null);
    // Looked up each time, so deleting the note also closes its editor.
    const editing = data?.some((note) => note.id === opened?.id) ? opened : undefined;
    const wanted = search.toLowerCase();
    const rank = (id: string) => {
        const index = order.indexOf(id);
        return index === -1 ? order.length : index;
    };
    const shown = data
        ?.filter((note) => `${note.title} ${note.body}`.toLowerCase().includes(wanted))
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || rank(a.id) - rank(b.id));

    /**
     * Opens a note in the editor and takes the person there, which may be far up the page.
     * @param note - The note.
     */
    const edit = (note: Note) => {
        flushSync(() => setOpened((open) => (open?.id === note.id ? open : note)));
        // Safari's engine does not always scroll to what takes the focus, so the page is scrolled too.
        titleInput.current!.scrollIntoView({ block: 'center' });
        titleInput.current!.focus();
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
        <Page title="Notes" error={error}>
            <div className="grid items-start gap-6 xl:grid-cols-[minmax(300px,360px)_1fr]">
                <div className="min-w-0">
                    <Card title={editing ? 'Edit note' : 'New note'} test="note-editor">
                        <Form
                            key={editing?.id ?? 'new'}
                            test="note-form"
                            columns={1}
                            action={editing ? 'Save changes' : 'Add note'}
                            onSave={async ({ title, body }) => {
                                const saved = await run(() => {
                                    if (!editing) return api('/notes', 'POST', { title, body, pinned: false });

                                    const changed = [
                                        ...(title === editing.title ? [] : [['title', title]]),
                                        ...(body === editing.body ? [] : [['body', body]]),
                                    ];
                                    return api(`/notes/${editing.id}`, 'PATCH', Object.fromEntries(changed));
                                });
                                // Another note may have been opened while this one was saving. It stays open.
                                if (saved) setOpened((open) => (open?.id === editing?.id ? undefined : open));
                                return saved;
                            }}
                        >
                            <Field label="Title">
                                <input name="title" required ref={titleInput} defaultValue={editing?.title} />
                            </Field>
                            <Field label="Text">
                                <textarea name="body" rows={3} defaultValue={editing?.body} />
                            </Field>
                        </Form>
                        {editing && (
                            <button
                                type="button"
                                className={`${QUIET} mt-3`}
                                data-test="cancel"
                                onClick={() => setOpened(undefined)}
                            >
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
                    <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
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
                                className={`relative flex min-w-0 cursor-grab flex-col rounded-xl border p-4 shadow-md transition-transform hover:-translate-y-0.5 active:cursor-grabbing ${stickyStyle(note.id)} ${overId === note.id ? 'ring-2 ring-teal-700 dark:ring-teal-400' : ''}`}
                            >
                                <span
                                    aria-hidden
                                    className="mx-auto -mt-6 mb-2 h-3.5 w-14 rounded-sm bg-white/65 shadow-xs dark:bg-stone-300/20"
                                />
                                <h2 className="mb-2 flex items-start gap-1.5 font-serif text-base font-semibold">
                                    <span className="min-w-0 flex-1">{note.title}</span>
                                    {note.pinned && <Pin aria-hidden className="mt-0.5 size-4 shrink-0" />}
                                </h2>
                                <p className="mb-4 flex-1 whitespace-pre-wrap text-sm">{note.body}</p>
                                <div className="flex flex-wrap gap-2">
                                    <Action
                                        className={STICKY_BUTTON}
                                        onClick={() =>
                                            run(() => api(`/notes/${note.id}`, 'PATCH', { pinned: !note.pinned }))
                                        }
                                    >
                                        {note.pinned ? 'Unpin' : 'Pin'}
                                    </Action>
                                    <button type="button" className={STICKY_BUTTON} onClick={() => edit(note)}>
                                        Edit
                                    </button>
                                    <Remove
                                        label={note.title}
                                        onClick={() => run(() => api(`/notes/${note.id}`, 'DELETE'))}
                                    />
                                </div>
                            </section>
                        ))}
                    </div>
                </div>
            </div>
        </Page>
    );
}

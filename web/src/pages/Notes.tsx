import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Note } from '../../../shared/schemas';
import { api } from '../api';
import { Action, Card, Empty, Field, Form, Page, QUIET, Remove } from '../ui';
import { useData } from '../useData';

/**
 * @returns Notes that can be searched, pinned and edited.
 */
export function Notes() {
    const { data, error, run } = useData<Note[]>('/notes');
    const [search, setSearch] = useState('');
    // The note as it was when the editor opened. Only what differs from it is saved, so what another window
    // changed meanwhile in the other field is not put back.
    const [opened, setOpened] = useState<Note>();
    const titleInput = useRef<HTMLInputElement>(null);
    // Looked up each time, so deleting the note also closes its editor.
    const editing = data?.some((note) => note.id === opened?.id) ? opened : undefined;
    const wanted = search.toLowerCase();
    const shown = data
        ?.filter((note) => `${note.title} ${note.body}`.toLowerCase().includes(wanted))
        .sort((a, b) => Number(b.pinned) - Number(a.pinned));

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

    return (
        <Page title="Notes" error={error}>
            <Card title={editing ? 'Edit note' : 'New note'} test="note-editor">
                <Form
                    key={editing?.id ?? 'new'}
                    test="note-form"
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
            <Field label="Search notes">
                <input type="search" data-test="search" value={search} onChange={(e) => setSearch(e.target.value)} />
            </Field>
            <div className="mt-4">
                {shown && !shown.length && <Empty>No notes to show.</Empty>}
                {shown?.map((note) => (
                    <Card key={note.id} title={note.title} test="note">
                        <p className="mb-3 whitespace-pre-wrap text-sm">{note.body}</p>
                        <div className="flex gap-2">
                            <Action
                                className={QUIET}
                                onClick={() => run(() => api(`/notes/${note.id}`, 'PATCH', { pinned: !note.pinned }))}
                            >
                                {note.pinned ? 'Unpin' : 'Pin'}
                            </Action>
                            <button type="button" className={QUIET} onClick={() => edit(note)}>
                                Edit
                            </button>
                            <Remove label={note.title} onClick={() => run(() => api(`/notes/${note.id}`, 'DELETE'))} />
                        </div>
                    </Card>
                ))}
            </div>
        </Page>
    );
}

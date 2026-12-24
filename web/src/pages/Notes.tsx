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
    const [editingId, setEditingId] = useState<string>();
    const titleInput = useRef<HTMLInputElement>(null);
    // Looked up each time, so deleting the note also closes its editor.
    const editing = data?.find((note) => note.id === editingId);
    const wanted = search.toLowerCase();
    const shown = data
        ?.filter((note) => `${note.title} ${note.body}`.toLowerCase().includes(wanted))
        .sort((a, b) => Number(b.pinned) - Number(a.pinned));

    /**
     * Opens a note in the editor and takes the person there, which may be far up the page.
     * @param id - The note.
     */
    const edit = (id: string) => {
        flushSync(() => setEditingId(id));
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
                        const saved = await run(() =>
                            editing
                                ? api(`/notes/${editing.id}`, 'PATCH', { title, body })
                                : api('/notes', 'POST', { title, body, pinned: false }),
                        );
                        // Another note may have been opened while this one was saving. It stays open.
                        if (saved) setEditingId((open) => (open === editing?.id ? undefined : open));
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
                        onClick={() => setEditingId(undefined)}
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
                            <button type="button" className={QUIET} onClick={() => edit(note.id)}>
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

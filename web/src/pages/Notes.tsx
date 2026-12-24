import { useState } from 'react';
import type { Note } from '../../../shared/schemas';
import { api } from '../api';
import { Card, Empty, Field, Form, Page, QUIET, Remove } from '../ui';
import { useData } from '../useData';

/**
 * @returns Notes that can be searched, pinned and edited.
 */
export function Notes() {
    const { data = [], error, run } = useData<Note[]>('/notes');
    const [search, setSearch] = useState('');
    const [editingId, setEditingId] = useState<string>();
    // Looked up each time, so deleting the note also closes its editor.
    const editing = data.find((note) => note.id === editingId);
    const wanted = search.toLowerCase();
    const shown = data
        .filter((note) => `${note.title} ${note.body}`.toLowerCase().includes(wanted))
        .sort((a, b) => Number(b.pinned) - Number(a.pinned));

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
                        if (saved) setEditingId(undefined);
                        return saved;
                    }}
                >
                    <Field label="Title">
                        <input name="title" required defaultValue={editing?.title} />
                    </Field>
                    <Field label="Text">
                        <textarea name="body" rows={3} defaultValue={editing?.body} />
                    </Field>
                </Form>
            </Card>
            <Field label="Search notes">
                <input type="search" data-test="search" value={search} onChange={(e) => setSearch(e.target.value)} />
            </Field>
            <div className="mt-4">
                {!shown.length && <Empty>No notes to show.</Empty>}
                {shown.map((note) => (
                    <Card key={note.id} title={note.title} test="note">
                        <p className="mb-3 whitespace-pre-wrap text-sm">{note.body}</p>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                className={QUIET}
                                onClick={() =>
                                    void run(() => api(`/notes/${note.id}`, 'PATCH', { pinned: !note.pinned }))
                                }
                            >
                                {note.pinned ? 'Unpin' : 'Pin'}
                            </button>
                            <button type="button" className={QUIET} onClick={() => setEditingId(note.id)}>
                                Edit
                            </button>
                            <Remove
                                label={note.title}
                                onClick={() => void run(() => api(`/notes/${note.id}`, 'DELETE'))}
                            />
                        </div>
                    </Card>
                ))}
            </div>
        </Page>
    );
}

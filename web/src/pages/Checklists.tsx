import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Checklist } from '../../../shared/schemas';
import { api } from '../api';
import { Card, EditButton, Empty, Field, Form, Page, QUIET, Remove } from '../ui';
import { useData } from '../useData';

/**
 * @returns Lists that can be ticked off, renamed, reset and used again.
 */
export function Checklists() {
    const { data, error, run } = useData<Checklist[]>('/checklists');
    const [saving, setSaving] = useState(false);
    const [editing, setEditing] = useState<Checklist>();
    const nameInput = useRef<HTMLInputElement>(null);

    /**
     * @param change - Sends one change to a list.
     * @returns Whether it worked.
     */
    const save = async (change: () => Promise<unknown>) => {
        const focused = document.activeElement as HTMLElement;
        setSaving(true);
        const saved = await run(change);
        // Disabling the controls drops the focus. It goes back unless the person has moved elsewhere.
        flushSync(() => setSaving(false));
        if (document.activeElement === document.body) focused.focus();
        return saved;
    };

    /**
     * Opens a checklist name in the editor and focuses the input.
     * @param list - The checklist to rename.
     */
    const edit = (list: Checklist) => {
        flushSync(() => setEditing(list));
        nameInput.current!.scrollIntoView({ block: 'center' });
        nameInput.current!.focus();
    };

    // Only what changed is sent, so a change made in another window is kept.
    const items = (list: Checklist) => `/checklists/${list.id}/items`;
    const itemAt = (list: Checklist, id: string) => `${items(list)}/${encodeURIComponent(id)}`;

    return (
        <Page title="Checklists" error={error}>
            <Card title={editing ? 'Edit checklist' : 'New checklist'} test="new-checklist">
                <Form
                    key={editing?.id ?? 'new'}
                    test="checklist-form"
                    action={editing ? 'Save changes' : 'Add checklist'}
                    onSave={async ({ name }) => {
                        const saved = await run(() =>
                            editing
                                ? api(`/checklists/${editing.id}`, 'PATCH', { name })
                                : api('/checklists', 'POST', { name, items: [] }),
                        );
                        if (saved && editing) setEditing(undefined);
                        return saved;
                    }}
                >
                    <Field label="Name">
                        <input name="name" required ref={nameInput} defaultValue={editing?.name} />
                    </Field>
                </Form>
                {editing && (
                    <button
                        type="button"
                        className={`${QUIET} mt-3`}
                        data-test="cancel"
                        onClick={() => setEditing(undefined)}
                    >
                        Cancel
                    </button>
                )}
            </Card>
            {data && !data.length && <Empty>No checklists yet.</Empty>}
            <div className="grid items-start gap-4 lg:grid-cols-2">
                {data?.map((list) => (
                    <div key={list.id} className="min-w-0">
                        <Card title={list.name} test="checklist">
                            {/* The next change waits, so it is made to what is on screen. */}
                            <fieldset disabled={saving} className="contents">
                                <p data-test="progress" className="mb-2 text-sm">
                                    {list.items.filter((item) => item.done).length} of {list.items.length} done
                                </p>
                                <div aria-hidden className="mb-3 h-1.5 rounded bg-stone-200 dark:bg-stone-800">
                                    <div
                                        className="bar h-full rounded bg-teal-600"
                                        style={{
                                            width: `${(100 * list.items.filter((item) => item.done).length) / (list.items.length || 1)}%`,
                                        }}
                                    />
                                </div>
                                <ul>
                                    {list.items.map((item) => (
                                        <li key={item.id} className="flex items-center gap-2 py-1">
                                            <label className="mr-auto flex items-center gap-2">
                                                <input
                                                    type="checkbox"
                                                    checked={item.done}
                                                    onChange={() =>
                                                        void save(() =>
                                                            api(itemAt(list, item.id), 'PATCH', { done: !item.done }),
                                                        )
                                                    }
                                                />
                                                {item.text}
                                            </label>
                                            <Remove
                                                label={item.text}
                                                onClick={() => save(() => api(itemAt(list, item.id), 'DELETE'))}
                                            />
                                        </li>
                                    ))}
                                </ul>
                                <div className="mt-3">
                                    <Form
                                        test="item-form"
                                        action="Add item"
                                        onSave={({ text }) => save(() => api(items(list), 'POST', { text }))}
                                    >
                                        <Field label="New item">
                                            <input name="text" required />
                                        </Field>
                                    </Form>
                                </div>
                                <div className="mt-3 flex gap-2">
                                    <button
                                        type="button"
                                        className={QUIET}
                                        onClick={() => void save(() => api(items(list), 'PATCH', { done: false }))}
                                    >
                                        Untick all
                                    </button>
                                    <EditButton label={list.name} onClick={() => edit(list)} />
                                    <Remove
                                        label={list.name}
                                        onClick={() => run(() => api(`/checklists/${list.id}`, 'DELETE'))}
                                    />
                                </div>
                            </fieldset>
                        </Card>
                    </div>
                ))}
            </div>
        </Page>
    );
}

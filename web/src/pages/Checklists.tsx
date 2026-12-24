import { useState } from 'react';
import { flushSync } from 'react-dom';
import type { Checklist } from '../../../shared/schemas';
import { api } from '../api';
import { randomUUID } from '../../../server/id';
import { Card, Empty, Field, Form, Page, QUIET, Remove } from '../ui';
import { useData } from '../useData';

/**
 * @returns Lists that can be ticked off, reset and used again.
 */
export function Checklists() {
    const { data = [], error, run } = useData<Checklist[]>('/checklists');
    const [saving, setSaving] = useState(false);

    /**
     * @param list - List to change.
     * @param items - Its new items.
     * @returns Whether it worked.
     */
    const save = async (list: Checklist, items: Checklist['items']) => {
        const focused = document.activeElement as HTMLElement;
        setSaving(true);
        const saved = await run(() => api(`/checklists/${list.id}`, 'PATCH', { items }));
        // Disabling the controls drops the focus. It goes back unless the person has moved elsewhere.
        flushSync(() => setSaving(false));
        if (document.activeElement === document.body) focused.focus();
        return saved;
    };

    return (
        <Page title="Checklists" error={error}>
            <Card title="New checklist" test="new-checklist">
                <Form
                    test="checklist-form"
                    action="Add checklist"
                    onSave={({ name }) => run(() => api('/checklists', 'POST', { name, items: [] }))}
                >
                    <Field label="Name">
                        <input name="name" required />
                    </Field>
                </Form>
            </Card>
            {!data.length && <Empty>No checklists yet.</Empty>}
            {data.map((list) => (
                <Card key={list.id} title={list.name} test="checklist">
                    {/* A save sends every item, so the next change waits for the last one. */}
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
                                                void save(
                                                    list,
                                                    list.items.map((other) =>
                                                        other === item ? { ...item, done: !item.done } : other,
                                                    ),
                                                )
                                            }
                                        />
                                        {item.text}
                                    </label>
                                    <Remove
                                        label={item.text}
                                        onClick={() =>
                                            void save(
                                                list,
                                                list.items.filter((other) => other !== item),
                                            )
                                        }
                                    />
                                </li>
                            ))}
                        </ul>
                        <Form
                            test="item-form"
                            action="Add item"
                            onSave={({ text }) => save(list, [...list.items, { id: randomUUID(), text, done: false }])}
                        >
                            <Field label="New item">
                                <input name="text" required />
                            </Field>
                        </Form>
                        <div className="mt-3 flex gap-2">
                            <button
                                type="button"
                                className={QUIET}
                                onClick={() =>
                                    void save(
                                        list,
                                        list.items.map((item) => ({ ...item, done: false })),
                                    )
                                }
                            >
                                Untick all
                            </button>
                            <Remove
                                label={list.name}
                                onClick={() => void run(() => api(`/checklists/${list.id}`, 'DELETE'))}
                            />
                        </div>
                    </fieldset>
                </Card>
            ))}
        </Page>
    );
}

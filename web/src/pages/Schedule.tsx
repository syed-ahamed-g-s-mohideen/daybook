import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { addDays, localDate } from '../../../shared/dates';
import { REPEATS } from '../../../shared/recurrence';
import type { Event } from '../../../shared/schemas';
import { api } from '../api';
import { Card, EditButton, Empty, Field, Form, Page, QUIET, Remove, titleCase } from '../ui';
import { useData } from '../useData';

const DAYS = 30;
const PAGE_SIZE = 10;

/**
 * @returns The coming 30 days and a form to add to or edit them.
 */
export function Schedule() {
    const today = localDate(new Date());
    const [from, setFrom] = useState(today);
    const [typed, setTyped] = useState(today);
    const [page, setPage] = useState(0);
    const [editing, setEditing] = useState<Event>();
    const titleInput = useRef<HTMLInputElement>(null);
    const { data, error, run } = useData<(Event & { on: string })[]>(
        `/agenda?from=${from}&to=${addDays(from, DAYS - 1)}`,
    );
    const pages = data ? Math.max(1, Math.ceil(data.length / PAGE_SIZE)) : 1;
    const safePage = Math.min(page, pages - 1);
    const visible = data?.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

    /**
     * Opens an event in the editor and focuses its title field.
     * @param event - The event to edit.
     */
    const edit = (event: Event) => {
        flushSync(() => setEditing(event));
        titleInput.current!.scrollIntoView({ block: 'center' });
        titleInput.current!.focus();
    };

    return (
        <Page title="Schedule" error={error}>
            <div className="grid items-start gap-6 xl:grid-cols-[minmax(320px,420px)_1fr]">
                <div className="min-w-0">
                    <Card title={editing ? 'Edit event' : 'New event'} test="new-event">
                        <Form
                            key={editing?.id ?? 'new'}
                            test="event-form"
                            action={editing ? 'Save changes' : 'Add event'}
                            onSave={async ({ title, start, time, repeat, end }) => {
                                const saved = await run(() =>
                                    editing
                                        ? api(`/events/${editing.id}`, 'PATCH', {
                                              title,
                                              start,
                                              repeat,
                                              time: time || null,
                                              end: end || null,
                                          })
                                        : api('/events', 'POST', {
                                              title,
                                              start,
                                              repeat,
                                              time: time || undefined,
                                              end: end || undefined,
                                          }),
                                );
                                if (saved && editing) setEditing(undefined);
                                return saved;
                            }}
                        >
                            <Field label="Title">
                                <input name="title" required ref={titleInput} defaultValue={editing?.title} />
                            </Field>
                            <Field label="Date">
                                <input name="start" type="date" required defaultValue={editing?.start ?? today} />
                            </Field>
                            <Field label="Time">
                                <input name="time" type="time" defaultValue={editing?.time} />
                            </Field>
                            <Field label="Repeats">
                                <select name="repeat" defaultValue={editing?.repeat}>
                                    {REPEATS.map((repeat) => (
                                        <option key={repeat} value={repeat}>
                                            {titleCase(repeat)}
                                        </option>
                                    ))}
                                </select>
                            </Field>
                            <Field label="Repeat Until">
                                <input name="end" type="date" defaultValue={editing?.end} />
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
                </div>
                <div className="min-w-0">
                    <Card title={`The ${DAYS} days from`} test="agenda">
                        <div className="mb-3">
                            <Field label="Start of the list">
                                <input
                                    type="date"
                                    value={typed}
                                    data-test="from"
                                    onChange={(event) => {
                                        // An emptied box means today. It is left empty, so another date can be typed.
                                        const value = event.target.value || today;

                                        setTyped(event.target.value);
                                        if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
                                            setFrom(value);
                                            setPage(0);
                                        }
                                    }}
                                    onBlur={() => setTyped(from)}
                                />
                            </Field>
                        </div>
                        {data && !data.length && <Empty>Nothing is planned.</Empty>}
                        <div className="max-h-[28rem] overflow-y-auto pr-1">
                            <ul>
                                {visible?.map((event) => (
                                    <li
                                        key={`${event.id} ${event.on}`}
                                        data-test="entry"
                                        className="flex items-center gap-2 py-1"
                                    >
                                        <span className="font-mono text-sm whitespace-nowrap">{event.on}</span>
                                        <span className="font-mono text-sm whitespace-nowrap">
                                            {event.time ?? 'All day'}
                                        </span>
                                        <span className="mr-auto">{event.title}</span>
                                        <span className="shrink-0 text-xs">
                                            {event.repeat === 'none' ? '' : titleCase(event.repeat)}
                                        </span>
                                        <EditButton
                                            label={`${event.title} on ${event.on}${event.repeat === 'none' ? '' : ' and every repeat'}`}
                                            onClick={() => edit(event)}
                                        />
                                        <Remove
                                            label={`${event.title} on ${event.on}${event.repeat === 'none' ? '' : ' and every repeat'}`}
                                            onClick={() => run(() => api(`/events/${event.id}`, 'DELETE'))}
                                        />
                                    </li>
                                ))}
                            </ul>
                        </div>
                        {pages > 1 && (
                            <div
                                data-test="pagination"
                                className="mt-3 flex items-center justify-between gap-2 border-t border-amber-200/80 pt-3 text-sm dark:border-stone-800"
                            >
                                <button
                                    type="button"
                                    className={QUIET}
                                    data-test="prev-page"
                                    disabled={safePage === 0}
                                    onClick={() => setPage(safePage - 1)}
                                >
                                    Previous
                                </button>
                                <span data-test="page-info">
                                    Page {safePage + 1} of {pages}
                                </span>
                                <button
                                    type="button"
                                    className={QUIET}
                                    data-test="next-page"
                                    disabled={safePage + 1 >= pages}
                                    onClick={() => setPage(safePage + 1)}
                                >
                                    Next
                                </button>
                            </div>
                        )}
                    </Card>
                </div>
            </div>
        </Page>
    );
}

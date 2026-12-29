import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { addDays, localDate } from '../../../shared/dates';
import { REPEATS } from '../../../shared/recurrence';
import type { Event } from '../../../shared/schemas';
import { api } from '../api';
import { Card, EditButton, Empty, Field, Form, Page, QUIET, Remove } from '../ui';
import { useData } from '../useData';

const DAYS = 30;

/**
 * @returns The coming 30 days and a form to add to or edit them.
 */
export function Schedule() {
    const today = localDate(new Date());
    const [from, setFrom] = useState(today);
    const [editing, setEditing] = useState<Event>();
    const titleInput = useRef<HTMLInputElement>(null);
    const { data, error, run } = useData<(Event & { on: string })[]>(`/agenda?from=${from}&to=${addDays(from, DAYS)}`);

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
                                        <option key={repeat}>{repeat}</option>
                                    ))}
                                </select>
                            </Field>
                            <Field label="Repeat until">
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
                        <Field label="Start of the list">
                            <input
                                type="date"
                                value={from}
                                data-test="from"
                                onChange={(event) => setFrom(event.target.value || today)}
                            />
                        </Field>
                        {data && !data.length && <Empty>Nothing is planned.</Empty>}
                        <ul>
                            {data?.map((event) => (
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
                                        {event.repeat === 'none' ? '' : event.repeat}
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
                    </Card>
                </div>
            </div>
        </Page>
    );
}

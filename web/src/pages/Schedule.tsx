import { useState } from 'react';
import { addDays, localDate } from '../../../shared/dates';
import { REPEATS } from '../../../shared/recurrence';
import type { Event } from '../../../shared/schemas';
import { api } from '../api';
import { Card, Empty, Field, Form, Page, Remove } from '../ui';
import { useData } from '../useData';

const DAYS = 30;

/**
 * @returns The coming 30 days and a form to add to them.
 */
export function Schedule() {
    const today = localDate(new Date());
    const [from, setFrom] = useState(today);
    const { data, error, run } = useData<(Event & { on: string })[]>(`/agenda?from=${from}&to=${addDays(from, DAYS)}`);

    return (
        <Page title="Schedule" error={error}>
            <div className="grid items-start gap-6 xl:grid-cols-[minmax(320px,420px)_1fr]">
                <div className="min-w-0">
                    <Card title="New event" test="new-event">
                        <Form
                            test="event-form"
                            action="Add event"
                            onSave={({ title, start, time, repeat, end }) =>
                                run(() =>
                                    api('/events', 'POST', {
                                        title,
                                        start,
                                        repeat,
                                        time: time || undefined,
                                        end: end || undefined,
                                    }),
                                )
                            }
                        >
                            <Field label="Title">
                                <input name="title" required />
                            </Field>
                            <Field label="Date">
                                <input name="start" type="date" required defaultValue={today} />
                            </Field>
                            <Field label="Time">
                                <input name="time" type="time" />
                            </Field>
                            <Field label="Repeats">
                                <select name="repeat">
                                    {REPEATS.map((repeat) => (
                                        <option key={repeat}>{repeat}</option>
                                    ))}
                                </select>
                            </Field>
                            <Field label="Repeat until">
                                <input name="end" type="date" />
                            </Field>
                        </Form>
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

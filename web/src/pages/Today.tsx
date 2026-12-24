import { localDate } from '../../../shared/dates';
import type { Due } from '../../../shared/budget';
import type { Event, Todo } from '../../../shared/schemas';
import { api } from '../api';
import { BUTTON, Card, Empty, Money, Page, QUIET } from '../ui';
import { useData } from '../useData';
import { payDue } from './pay';

type Overview = { tasks: Todo[]; events: Event[]; payments: Due[]; spent: number; income: number };

/**
 * @returns What needs attention today.
 */
export function Today() {
    const date = localDate(new Date());
    const { data, error, run } = useData<Overview>(`/today?date=${date}`);

    if (!data)
        return (
            <Page title="Today" error={error}>
                {null}
            </Page>
        );

    const { tasks, events, payments, spent, income } = data;
    const untouched = !tasks.length && !events.length && !payments.length && !spent && !income;

    return (
        <Page title="Today" error={error}>
            {untouched && (
                <Card title="Nothing here yet" test="welcome">
                    <p className="mb-3 text-sm">Add your own entries, or look around with made-up ones.</p>
                    <button
                        type="button"
                        className={BUTTON}
                        data-test="load-sample"
                        onClick={() => void run(() => api(`/data/sample?date=${date}`, 'POST'))}
                    >
                        Load sample data
                    </button>
                </Card>
            )}
            <div className="grid gap-x-4 sm:grid-cols-2">
                <Card title="Spent this month" test="spent">
                    <p className="text-2xl font-semibold">
                        <Money value={spent} />
                    </p>
                </Card>
                <Card title="Received this month" test="income">
                    <p className="text-2xl font-semibold">
                        <Money value={income} />
                    </p>
                </Card>
            </div>
            <Card title="Due tasks" test="due-tasks">
                {!tasks.length && <Empty>No task is due.</Empty>}
                {tasks.map((task) => (
                    <label key={task.id} className="flex items-center gap-2 py-1">
                        <input
                            type="checkbox"
                            checked={false}
                            onChange={() => void run(() => api(`/todos/${task.id}`, 'PATCH', { done: true }))}
                        />
                        {task.title} <span className="text-sm text-stone-600 dark:text-stone-400">{task.due}</span>
                    </label>
                ))}
            </Card>
            <Card title="On the schedule" test="events">
                {!events.length && <Empty>Nothing is planned.</Empty>}
                <ul>
                    {events.map((event) => (
                        <li key={event.id} className="py-1">
                            <span className="mr-2 font-mono text-sm">{event.time ?? 'All day'}</span>
                            {event.title}
                        </li>
                    ))}
                </ul>
            </Card>
            <Card title="Payments in the next 7 days" test="payments">
                {!payments.length && <Empty>No payment is due.</Empty>}
                <ul>
                    {payments.map((payment) => (
                        <li key={`${payment.recurringId} ${payment.due}`} className="flex items-center gap-2 py-1">
                            <span className="mr-auto">
                                {payment.name} <span className="text-sm">{payment.due}</span>
                            </span>
                            <Money value={payment.amount} />
                            <button type="button" className={QUIET} onClick={() => void run(() => payDue(payment))}>
                                Mark paid
                            </button>
                        </li>
                    ))}
                </ul>
            </Card>
        </Page>
    );
}

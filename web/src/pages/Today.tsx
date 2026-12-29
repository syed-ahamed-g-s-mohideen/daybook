import { localDate } from '../../../shared/dates';
import type { Due } from '../../../shared/budget';
import type { Event, Todo } from '../../../shared/schemas';
import { api } from '../api';
import { Action, BUTTON, Card, Empty, Money, Page, QUIET, ROW, ROW_NAME } from '../ui';
import { useData } from '../useData';
import { payDue } from './pay';

type Overview = {
    empty: boolean;
    tasks: Todo[];
    events: Event[];
    payments: Due[];
    overdue: Due[];
    spent: number;
    income: number;
};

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

    const { empty, tasks, events, payments, overdue, spent, income } = data;

    return (
        <Page title="Today" error={error}>
            {empty && (
                <Card title="Nothing here yet" test="welcome">
                    <p className="mb-3 text-sm">Add your own entries, or look around with made-up ones.</p>
                    <Action
                        className={BUTTON}
                        data-test="load-sample"
                        onClick={() => run(() => api(`/data/sample?date=${date}`, 'POST'))}
                    >
                        Load sample data
                    </Action>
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
            <div className="grid items-start gap-6 xl:grid-cols-2">
                <div className="min-w-0">
                    {overdue.length > 0 && (
                        <Card title="Overdue payments" test="overdue-payments">
                            <ul>
                                {overdue.map((payment) => (
                                    <li key={`${payment.recurringId} ${payment.due}`} className={ROW}>
                                        <span className={ROW_NAME}>
                                            {payment.name}{' '}
                                            <span className="text-sm whitespace-nowrap">{payment.due}</span>
                                        </span>
                                        <Money value={payment.amount} />
                                        <Action
                                            className={`${QUIET} shrink-0`}
                                            onClick={() => run(() => payDue(payment))}
                                        >
                                            Mark paid
                                        </Action>
                                    </li>
                                ))}
                            </ul>
                        </Card>
                    )}
                    <Card title="Payments in the next 7 days" test="payments">
                        {!payments.length && <Empty>No payment is due.</Empty>}
                        <ul>
                            {payments.map((payment) => (
                                <li key={`${payment.recurringId} ${payment.due}`} className={ROW}>
                                    <span className={ROW_NAME}>
                                        {payment.name} <span className="text-sm whitespace-nowrap">{payment.due}</span>
                                    </span>
                                    <Money value={payment.amount} />
                                    <Action className={`${QUIET} shrink-0`} onClick={() => run(() => payDue(payment))}>
                                        Mark paid
                                    </Action>
                                </li>
                            ))}
                        </ul>
                    </Card>
                </div>
                <div className="min-w-0">
                    <Card title="Due tasks" test="due-tasks">
                        {!tasks.length && <Empty>No task is due.</Empty>}
                        {tasks.map((task) => (
                            <label key={task.id} className="flex items-center gap-2 py-1">
                                <input
                                    type="checkbox"
                                    checked={false}
                                    onChange={() => void run(() => api(`/todos/${task.id}`, 'PATCH', { done: true }))}
                                />
                                {task.title}{' '}
                                <span className="text-sm whitespace-nowrap text-stone-600 dark:text-stone-400">
                                    {task.due}
                                </span>
                            </label>
                        ))}
                    </Card>
                    <Card title="On the schedule" test="events">
                        {!events.length && <Empty>Nothing is planned.</Empty>}
                        <ul>
                            {events.map((event) => (
                                <li key={event.id} className="py-1">
                                    <span className="mr-2 font-mono text-sm whitespace-nowrap">
                                        {event.time ?? 'All day'}
                                    </span>
                                    {event.title}
                                </li>
                            ))}
                        </ul>
                    </Card>
                </div>
            </div>
        </Page>
    );
}

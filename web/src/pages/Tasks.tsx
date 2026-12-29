import { useState } from 'react';
import { PRIORITIES, type Todo } from '../../../shared/schemas';
import { api } from '../api';
import { Card, Empty, Field, Form, Page, QUIET, Remove } from '../ui';
import { useData } from '../useData';

const FILTERS = {
    All: () => true,
    Open: (todo: Todo) => !todo.done,
    Done: (todo: Todo) => todo.done,
};

/**
 * @returns The to-do list.
 */
export function Tasks() {
    const { data, error, run } = useData<Todo[]>('/todos');
    const [filter, setFilter] = useState<keyof typeof FILTERS>('All');
    const shown = data?.filter(FILTERS[filter]);

    return (
        <Page title="To-do" error={error}>
            <div className="grid items-start gap-6 xl:grid-cols-[minmax(320px,420px)_1fr]">
                <div className="min-w-0">
                    <Card title="New task" test="new-task">
                        <Form
                            test="task-form"
                            action="Add task"
                            onSave={({ title, due, priority }) =>
                                run(() =>
                                    api('/todos', 'POST', { title, priority, due: due || undefined, done: false }),
                                )
                            }
                        >
                            <Field label="Title">
                                <input name="title" required />
                            </Field>
                            <Field label="Due">
                                <input name="due" type="date" />
                            </Field>
                            <Field label="Priority">
                                <select name="priority" defaultValue="normal">
                                    {PRIORITIES.map((priority) => (
                                        <option key={priority}>{priority}</option>
                                    ))}
                                </select>
                            </Field>
                        </Form>
                    </Card>
                </div>
                <div className="min-w-0">
                    <Card title="Tasks" test="tasks">
                        <div className="mb-3 flex gap-2">
                            {(Object.keys(FILTERS) as (keyof typeof FILTERS)[]).map((name) => (
                                <button
                                    key={name}
                                    type="button"
                                    className={`${QUIET} aria-pressed:bg-teal-700 aria-pressed:text-white`}
                                    aria-pressed={filter === name}
                                    onClick={() => setFilter(name)}
                                >
                                    {name}
                                </button>
                            ))}
                        </div>
                        {shown && !shown.length && <Empty>No tasks to show.</Empty>}
                        <ul>
                            {shown?.map((todo) => (
                                <li key={todo.id} data-test="task" className="flex items-center gap-2 py-1">
                                    <label className="mr-auto flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            checked={todo.done}
                                            onChange={() =>
                                                void run(() => api(`/todos/${todo.id}`, 'PATCH', { done: !todo.done }))
                                            }
                                        />
                                        <span className={todo.done ? 'line-through' : ''}>{todo.title}</span>
                                    </label>
                                    <span className="text-xs whitespace-nowrap">{todo.due}</span>
                                    <span className="shrink-0 text-xs">{todo.priority}</span>
                                    <Remove
                                        label={todo.title}
                                        onClick={() => run(() => api(`/todos/${todo.id}`, 'DELETE'))}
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

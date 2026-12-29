import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { PRIORITIES, type Todo } from '../../../shared/schemas';
import { api } from '../api';
import { Card, EditButton, Empty, Field, Form, Page, QUIET, Remove, titleCase } from '../ui';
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
    const [editing, setEditing] = useState<Todo>();
    const titleInput = useRef<HTMLInputElement>(null);
    const shown = data?.filter(FILTERS[filter]);

    /**
     * Opens a task in the editor and focuses its title field.
     * @param todo - The task to edit.
     */
    const edit = (todo: Todo) => {
        flushSync(() => setEditing(todo));
        titleInput.current!.scrollIntoView({ block: 'center' });
        titleInput.current!.focus();
    };

    return (
        <Page title="To-do" error={error}>
            <div className="grid items-start gap-6 xl:grid-cols-[minmax(320px,420px)_1fr]">
                <div className="min-w-0">
                    <Card title={editing ? 'Edit task' : 'New task'} test="new-task">
                        <Form
                            key={editing?.id ?? 'new'}
                            test="task-form"
                            action={editing ? 'Save changes' : 'Add task'}
                            onSave={async ({ title, due, priority }) => {
                                const saved = await run(() =>
                                    editing
                                        ? api(`/todos/${editing.id}`, 'PATCH', {
                                              title,
                                              priority,
                                              due: due || null,
                                          })
                                        : api('/todos', 'POST', {
                                              title,
                                              priority,
                                              due: due || undefined,
                                              done: false,
                                          }),
                                );
                                if (saved && editing) setEditing(undefined);
                                return saved;
                            }}
                        >
                            <Field label="Title">
                                <input name="title" required ref={titleInput} defaultValue={editing?.title} />
                            </Field>
                            <Field label="Due">
                                <input name="due" type="date" defaultValue={editing?.due} />
                            </Field>
                            <Field label="Priority">
                                <select name="priority" defaultValue={editing?.priority ?? 'normal'}>
                                    {PRIORITIES.map((priority) => (
                                        <option key={priority} value={priority}>
                                            {titleCase(priority)}
                                        </option>
                                    ))}
                                </select>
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
                                    <span className="shrink-0 text-xs">{titleCase(todo.priority)}</span>
                                    <EditButton label={todo.title} onClick={() => edit(todo)} />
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

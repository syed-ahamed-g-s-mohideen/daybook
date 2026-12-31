import { EditIcon, TrashIcon } from '../icons';
import type { Todo } from '../../../shared/schemas';
import { tasksInOrder } from '../utils/tasks';
import type { ReactNode } from 'react';
import { displayLabel } from '../utils/labels';

export const TODO_FILTERS = ['All', 'Open', 'Done'] as const;
export type TodoFilter = (typeof TODO_FILTERS)[number];

export type TaskActions = {
    onToggle: (todo: Todo) => void;
    onEdit: (todo: Todo) => void;
    onDelete: (id: string) => void;
};

/**
 * One task with its box, due date, priority and buttons.
 * @param props - The task, the current date and what the buttons do.
 * @param props.todo - The task.
 * @param props.today - Date of today.
 * @param props.onToggle - Ticks or clears it.
 * @param props.onEdit - Opens its form.
 * @param props.onDelete - Removes it.
 * @returns The row.
 */
export function TaskRow({ todo, today, onToggle, onEdit, onDelete }: { todo: Todo; today: string } & TaskActions) {
    const isLate = !todo.done && todo.due !== undefined && todo.due < today;

    return (
        <div
            data-test="task-row"
            className="flex items-center justify-between gap-2 rounded-lg border border-[var(--paper-border)] px-2.5 py-1.5"
        >
            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                <input
                    type="checkbox"
                    data-test={`toggle-task-${todo.id}`}
                    checked={todo.done}
                    onChange={() => onToggle(todo)}
                    className="h-3.5 w-3.5 shrink-0 accent-[var(--accent)]"
                />
                <span className="min-w-0">
                    <span
                        className={`block truncate text-xs font-medium sm:text-[13px] ${todo.done ? 'line-through opacity-50' : ''}`}
                    >
                        {todo.title}
                    </span>
                    {todo.due && (
                        <span
                            data-test="task-due"
                            className={`block font-mono text-[12px] ${isLate ? 'font-semibold text-[var(--danger-ink)]' : 'text-[var(--ink-muted)]'}`}
                        >
                            {isLate ? 'Late, due' : 'Due'} {todo.due}
                        </span>
                    )}
                </span>
            </label>
            <div className="flex shrink-0 items-center gap-1">
                <span
                    className={`rounded-full px-1.5 py-0.5 text-[12px] font-semibold ${
                        todo.priority === 'high'
                            ? 'bg-[var(--warn-bg)] text-[var(--warn-ink)]'
                            : 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                    }`}
                >
                    {displayLabel(todo.priority)}
                </span>
                <button
                    type="button"
                    data-test={`edit-task-${todo.id}`}
                    aria-label={`Edit ${todo.title}`}
                    title="Edit"
                    className="icon-action"
                    onClick={() => onEdit(todo)}
                >
                    <EditIcon />
                </button>
                <button
                    type="button"
                    data-test={`del-task-${todo.id}`}
                    aria-label={`Delete ${todo.title}`}
                    title="Delete"
                    className="icon-action icon-action-danger"
                    onClick={() => onDelete(todo.id)}
                >
                    <TrashIcon />
                </button>
            </div>
        </div>
    );
}

/**
 * Builds the To-do pages: open tasks on the left page and done ones on the right.
 * @param props - The tasks, the chosen filter, what to show while they load, and what the buttons do.
 * @param props.todos - The tasks.
 * @param props.today - Date of today.
 * @param props.filter - Which of them are shown.
 * @param props.waiting - Stands in while the data loads, else nothing.
 * @param props.filterBar - The row that chooses the filter.
 * @returns The left and the right page.
 */
export function todoPages({
    todos,
    today,
    filter,
    waiting,
    filterBar,
    ...actions
}: {
    todos: Todo[];
    today: string;
    filter: TodoFilter;
    waiting: ReactNode;
    filterBar: ReactNode;
} & TaskActions) {
    const inOrder = tasksInOrder(todos);

    /**
     * The card of the open or the done tasks.
     * @param title - Which.
     * @param tasks - The tasks on it.
     * @param empty - Said when there is none.
     * @returns The card.
     */
    const card = (title: 'Open' | 'Done', tasks: Todo[], empty: string) => (
        <section
            data-test={`todo-${title.toLowerCase()}`}
            className="journal-card flex flex-col rounded-xl p-3 lg:min-h-0 lg:flex-1"
        >
            <h3 className="mb-2 shrink-0 font-serif text-sm font-bold sm:text-base">
                {title} {!waiting && <span className="font-mono text-xs text-[var(--ink-muted)]">{tasks.length}</span>}
            </h3>
            <div className="space-y-1.5 pr-0.5 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
                {waiting ??
                    (tasks.length > 0 ? (
                        tasks.map((todo) => <TaskRow key={todo.id} todo={todo} today={today} {...actions} />)
                    ) : (
                        <p className="py-2 text-center text-xs text-[var(--ink-muted)]">{empty}</p>
                    ))}
            </div>
        </section>
    );

    return {
        left: (
            <>
                {filterBar}
                {filter !== 'Done' &&
                    card(
                        'Open',
                        inOrder.filter((todo) => !todo.done),
                        'No open tasks — click + Task.',
                    )}
            </>
        ),
        right:
            filter !== 'Open' &&
            card(
                'Done',
                inOrder.filter((todo) => todo.done),
                'Nothing is done yet.',
            ),
    };
}

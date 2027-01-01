import { EditIcon, TrashIcon } from '../icons';
import type { Todo } from '../../../shared/schemas';
import { type Chapter, ruled } from '../book/chapter';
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
 * @param props - Task and actions.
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
        <div data-test="task-row" className="flex items-center justify-between gap-2 ink-box px-2.5 py-1.5">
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

const EMPTY = { Open: 'No open tasks — click + Task.', Done: 'Nothing is done yet.' };

/**
 * The card of the open or the done tasks.
 * @param props - What the card holds.
 * @param props.title - Which.
 * @param props.tasks - The tasks on it.
 * @param props.today - Date of today.
 * @param props.waiting - Loading placeholder.
 * @param props.className - Marks a card of the book.
 * @param props.count - All of them, shown beside the title.
 * @returns The card.
 */
function TodoCard({
    title,
    tasks,
    today,
    waiting,
    className,
    count,
    ...actions
}: {
    title: 'Open' | 'Done';
    tasks: Todo[];
    today: string;
    waiting?: ReactNode;
    className: string;
    count: ReactNode;
} & TaskActions) {
    return (
        <section
            data-test={`todo-${title.toLowerCase()}`}
            className={`journal-card flex flex-col rounded-xl p-3 lg:flex-1 ${className}`}
        >
            <h3 className="mb-2 shrink-0 font-serif text-sm font-bold sm:text-base">
                {title} {!waiting && <span className="font-mono text-xs text-[var(--ink-muted)]">{count}</span>}
            </h3>
            <div className="page-rows space-y-1.5 pr-0.5">
                {waiting ??
                    (tasks.length > 0 ? (
                        tasks.map((todo) => <TaskRow key={todo.id} todo={todo} today={today} {...actions} />)
                    ) : (
                        <p className="py-2 text-center text-xs text-[var(--ink-muted)]">{EMPTY[title]}</p>
                    ))}
            </div>
        </section>
    );
}

/**
 * The card of the open or done tasks on a later page.
 * @param title - Which.
 * @param tasks - The tasks on the page.
 * @param count - All of them.
 * @param chapter - The book.
 * @param actions - What a row can do.
 * @returns The card.
 */
export function todoCard(title: 'Open' | 'Done', tasks: Todo[], count: number, chapter: Chapter, actions: TaskActions) {
    return (
        <TodoCard
            title={title}
            tasks={tasks}
            today={chapter.data.today}
            waiting={chapter.waitFor('todos')}
            className={ruled(chapter, title.toLowerCase())}
            count={count}
            {...actions}
        />
    );
}

/**
 * Open and done tasks.
 * @param props - Tasks and actions.
 * @param props.todos - All tasks.
 * @param props.open - The open ones shown.
 * @param props.done - The done ones shown.
 * @param props.ruled - Classes of each card in the book.
 * @param props.today - Date of today.
 * @param props.filter - Which of them are shown.
 * @param props.waiting - Loading placeholder.
 * @param props.filterBar - The row that chooses the filter.
 * @returns The left and the right page.
 */
export function todoPages({
    todos,
    open,
    done,
    ruled,
    today,
    filter,
    waiting,
    filterBar,
    ...actions
}: {
    todos: Todo[];
    open: Todo[];
    done: Todo[];
    ruled: { open: string; done: string };
    today: string;
    filter: TodoFilter;
    waiting: ReactNode;
    filterBar: ReactNode;
} & TaskActions) {
    const total = todos.filter((todo) => !todo.done).length;
    const shared = { today, waiting, ...actions };

    return {
        left: (
            <>
                {filterBar}
                {filter !== 'Done' && (
                    <TodoCard title="Open" tasks={open} count={total} className={ruled.open} {...shared} />
                )}
            </>
        ),
        right: filter !== 'Open' && (
            <TodoCard title="Done" tasks={done} count={todos.length - total} className={ruled.done} {...shared} />
        ),
    };
}

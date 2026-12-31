import type { Chapter } from '../book/chapter';
import { type TaskActions, TaskRow, tasksInOrder } from './todo';

/**
 * The first of the tasks that are due.
 * @param chapter - The book and what the pages need of it.
 * @param taskActions - What a task row can do.
 * @returns What it shows.
 */
export function tasksCardOf(chapter: Chapter, taskActions: TaskActions) {
    const { data, mode, waitFor, onOpenModal, onSubPageTurn } = chapter;
    // One that is ticked today stays, so that a wrong tick can be undone on the spot.
    const dueTasks = tasksInOrder(
        data.todos.filter(({ due, done }) => due && (done ? due === data.today : due <= data.today)),
    );
    const visibleTasks = dueTasks.slice(0, mode === 'pc' ? 5 : 4);
    return (
        <section data-test="tasks-card" className="journal-card flex flex-col rounded-xl p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="font-serif text-sm font-bold sm:text-base">Due Tasks</h3>
                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        data-test="open-task-modal"
                        className="cursor-pointer rounded-lg border border-[var(--paper-border)] bg-[var(--paper-card)] px-2 py-0.5 text-[11px] font-semibold"
                        onClick={() => onOpenModal({ type: 'task' })}
                    >
                        + Task
                    </button>
                    <button
                        type="button"
                        data-test="open-tx-modal"
                        className="cursor-pointer rounded-lg px-2 py-0.5 text-[11px] font-semibold text-white shadow-xs"
                        style={{ background: 'var(--accent-btn)' }}
                        onClick={() => onOpenModal({ type: 'tx' })}
                    >
                        + Tx
                    </button>
                </div>
            </div>
            <div className="space-y-1.5">
                {waitFor('todos') ? (
                    waitFor('todos')
                ) : visibleTasks.length > 0 ? (
                    visibleTasks.map((todo) => (
                        <TaskRow key={todo.id} todo={todo} today={data.today} {...taskActions} />
                    ))
                ) : (
                    <p className="py-2 text-center text-xs text-[var(--ink-muted)]">
                        No open tasks are due — click + Task.
                    </p>
                )}
            </div>
            {data.todos.length > visibleTasks.length && (
                <button
                    type="button"
                    data-test="see-all-tasks"
                    className="mt-2 cursor-pointer self-start text-xs font-semibold text-[var(--accent-ink)] underline"
                    onClick={() => onSubPageTurn('today', 1)}
                >
                    See all {data.todos.length}
                </button>
            )}
        </section>
    );
}

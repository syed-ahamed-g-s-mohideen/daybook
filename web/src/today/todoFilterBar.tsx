import type { Chapter } from '../book/chapter';
import { TODO_FILTERS } from './todo';

/**
 * The filters above the To-do list, and the button for a new task.
 * @param chapter - The book and what the pages need of it.
 * @returns What it shows.
 */
export function todoFilterBar(chapter: Chapter) {
    const { todoFilter, setTodoFilter, onOpenModal } = chapter;
    return (
        <div className="mb-2.5 flex shrink-0 items-center justify-between gap-2">
            <div className="flex gap-1">
                {TODO_FILTERS.map((name) => (
                    <button
                        key={name}
                        type="button"
                        data-test={`todo-filter-${name.toLowerCase()}`}
                        aria-pressed={todoFilter === name}
                        className="min-h-6 cursor-pointer rounded-full border border-[var(--paper-border)] bg-[var(--paper-card)] px-3 py-0.5 text-xs font-semibold aria-pressed:border-[var(--accent-btn)] aria-pressed:bg-[var(--accent-btn)] aria-pressed:text-white"
                        onClick={() => setTodoFilter(name)}
                    >
                        {name}
                    </button>
                ))}
            </div>
            <button
                type="button"
                data-test="open-task-modal"
                className="cursor-pointer rounded-lg bg-[var(--accent-btn)] px-3 py-1 text-xs font-semibold text-white shadow-xs"
                onClick={() => onOpenModal({ type: 'task' })}
            >
                + Task
            </button>
        </div>
    );
}

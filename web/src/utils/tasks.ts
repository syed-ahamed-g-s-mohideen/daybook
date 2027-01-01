import { PRIORITIES, type Todo } from '../../../shared/schemas';

/**
 * Sorts tasks by state, priority and date.
 * @param todos - The tasks.
 * @returns A sorted copy.
 */
export function tasksInOrder(todos: Todo[]): Todo[] {
    return [...todos].sort(
        (a, b) =>
            Number(a.done) - Number(b.done) ||
            PRIORITIES.indexOf(b.priority) - PRIORITIES.indexOf(a.priority) ||
            (a.due ?? '9999').localeCompare(b.due ?? '9999'),
    );
}

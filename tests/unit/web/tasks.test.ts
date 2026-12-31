import { describe, expect, it } from 'vitest';
import type { Todo } from '../../../shared/schemas';
import { tasksInOrder } from '../../../web/src/utils/tasks';

/**
 * Makes a task named by what decides its place.
 * @param id - Its name in the result.
 * @param changes - What differs from an open task of normal priority without a date.
 * @returns The task.
 */
function task(id: string, changes: Partial<Todo> = {}): Todo {
    return { id, title: id, done: false, priority: 'normal', ...changes };
}

describe('tasksInOrder', () => {
    it('puts open tasks first, then the higher priority, then the sooner date', () => {
        const todos = [
            task('done', { done: true, priority: 'high' }),
            task('undated'),
            task('later', { due: '2026-07-01' }),
            task('low', { priority: 'low', due: '2026-01-01' }),
            task('sooner', { due: '2026-06-01' }),
            task('urgent', { priority: 'high' }),
        ];

        expect(tasksInOrder(todos).map(({ id }) => id)).toEqual([
            'urgent',
            'sooner',
            'later',
            'undated',
            'low',
            'done',
        ]);
    });

    it('puts a task with a date before one without, whichever stands first', () => {
        const dated = task('dated', { due: '2026-06-01' });
        const undated = task('undated');

        for (const todos of [
            [dated, undated],
            [undated, dated],
        ]) {
            expect(tasksInOrder(todos)).toEqual([dated, undated]);
        }
    });

    it('leaves the list it was given as it was', () => {
        const todos = [task('b', { done: true }), task('a')];

        tasksInOrder(todos);

        expect(todos.map(({ id }) => id)).toEqual(['b', 'a']);
    });
});

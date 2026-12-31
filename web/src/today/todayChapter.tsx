import type { Chapter, Spread } from '../book/chapter';
import { InlinePager } from '../book/InlinePager';
import { TODAY_PAGES } from '../book/types';
import type { Todo } from '../../../shared/schemas';
import { billsCardOf } from './billsCard';
import { checklistPages } from './checklists';
import { emptyBannerOf } from './emptyBanner';
import { kpiStripOf } from './kpiStrip';
import { scheduleCardOf } from './scheduleCard';
import { tasksCardOf } from './tasksCard';
import { todoFilterBar } from './todoFilterBar';
import { todoPages } from './todo';

/**
 * Draws Today: the overview, or the To-do or Checklists page.
 * @param chapter - The book and what the pages need of it.
 * @returns What it shows.
 */
export function todayChapter(chapter: Chapter): Spread {
    const { data, mode, subPages, onSubPageTurn, onToggleTask, onOpenModal, onDeleteTask } = chapter;
    const { todoFilter, waitFor, renamingList, setRenamingList, onSave } = chapter;

    /**
     * Heading of a page of today.
     * @param title - Its words.
     * @returns The heading.
     */
    const todayHead = (title: string) => (
        <div className="mb-2.5 flex shrink-0 items-center justify-between gap-2">
            <h2 className="truncate font-serif text-base font-bold tracking-tight">{title}</h2>
            <InlinePager
                pageKey="today"
                safePage={subPages.today}
                pages={TODAY_PAGES.length}
                label="page of Today"
                onSubPageTurn={onSubPageTurn}
            />
        </div>
    );
    const taskActions = {
        onToggle: onToggleTask,
        /**
         * Opens the form of a task.
         * @param todo - The task.
         * @returns Nothing.
         */
        onEdit: (todo: Todo) => onOpenModal({ type: 'task', editing: todo }),
        onDelete: onDeleteTask,
    };

    switch (subPages.today) {
        case 1: {
            const pages = todoPages({
                todos: data.todos,
                today: data.today,
                filter: todoFilter,
                waiting: waitFor('todos'),
                filterBar: todoFilterBar(chapter),
                ...taskActions,
            });
            return {
                left: (
                    <>
                        {todayHead('To-do')}
                        {pages.left}
                    </>
                ),
                right: pages.right,
            };
        }
        case 2: {
            const pages = checklistPages({
                lists: data.checklists,
                renaming: renamingList,
                waiting: waitFor('checklists'),
                onRename: setRenamingList,
                onSave,
            });
            return {
                left: (
                    <>
                        {todayHead('Checklists')}
                        {pages.left}
                    </>
                ),
                right: pages.right,
            };
        }
    }

    const emptyBanner = emptyBannerOf(chapter);
    const kpiStrip = kpiStripOf(chapter);
    const billsCard = billsCardOf(chapter);
    const tasksCard = tasksCardOf(chapter, taskActions);
    const schedCard = scheduleCardOf(chapter);

    if (mode === 'tablet') {
        return {
            left: (
                <>
                    {todayHead('Today · Overview & Bills')}
                    {emptyBanner}
                    {kpiStrip}
                    <div className="grid grid-cols-2 items-stretch gap-2.5">
                        {billsCard}
                        {tasksCard}
                    </div>
                </>
            ),
            right: schedCard,
        };
    }

    return {
        left: (
            <>
                {todayHead('Today · Overview & Bills')}
                {emptyBanner}
                {kpiStrip}
                {billsCard}
            </>
        ),
        right: (
            <>
                <div className="mb-2.5">{tasksCard}</div>
                {schedCard}
            </>
        ),
    };
}

import { type Chapter, type Spread, laterSpread, onFirst, ruled } from '../book/chapter';
import { SectionTabs } from '../book/SectionTabs';
import type { ListPage } from '../utils/bookSpreads';
import { TODAY_PAGES } from '../book/types';
import type { Todo } from '../../../shared/schemas';
import { billsCardOf } from './billsCard';
import { checklistCard, checklistPages } from './checklists';
import { checklistParts } from '../book/bookLists';
import { emptyBannerOf } from './emptyBanner';
import { kpiStripOf } from './kpiStrip';
import { scheduleCardOf } from './scheduleCard';
import { tasksCardOf } from './tasksCard';
import { todoFilterBar } from './todoFilterBar';
import { todoCard, todoPages } from './todo';
import { tasksInOrder } from '../utils/tasks';

/**
 * Draws Today: the overview, or the To-do or Checklists page.
 * @param chapter - The book and what the pages need of it.
 * @returns What it shows.
 */
export function todayChapter(chapter: Chapter): Spread {
    const { data, mode, subPages, onSubPageTurn, onToggleTask, onOpenModal, onDeleteTask } = chapter;
    const { todoFilter, waitFor, renamingList, setRenamingList, onSave } = chapter;

    // The open book of a computer names the parts at its foot.
    const parts =
        mode === 'pc' ? null : <SectionTabs pageKey="today" current={subPages.today} onSubPageTurn={onSubPageTurn} />;
    /**
     * Heading of a page of today.
     * @param title - Its words.
     * @returns The heading.
     */
    const todayHead = (title: string) => (
        <div className="mb-2.5 flex shrink-0 flex-wrap items-center justify-between gap-2">
            <h2 className="truncate font-serif text-base font-bold tracking-tight">{title}</h2>
            {parts}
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

    const inOrder = tasksInOrder(data.todos);
    const open = inOrder.filter((todo) => !todo.done);
    const done = inOrder.filter((todo) => todo.done);
    const columns = mode === 'pc' ? 2 : 1; // The pad reads its checklists in one column.
    const sections = {
        /**
         * More bills.
         * @param page - Their part.
         * @returns The card.
         */
        bills: (page: ListPage) => billsCardOf(chapter, page),
        /**
         * More events of today.
         * @param page - Their part.
         * @returns The card.
         */
        events: (page: ListPage) => scheduleCardOf(chapter, page),
        /**
         * More open tasks.
         * @param page - Their part.
         * @returns The card.
         */
        open: (page: ListPage) => todoCard('Open', open.slice(page.from, page.to), open.length, chapter, taskActions),
        /**
         * More done tasks.
         * @param page - Their part.
         * @returns The card.
         */
        done: (page: ListPage) => todoCard('Done', done.slice(page.from, page.to), done.length, chapter, taskActions),
    };
    /**
     * Part of a column of checklists.
     * @param page - Its part.
     * @returns The cards.
     */
    const checklistColumn = (page: ListPage) => (
        <div className={`space-y-2.5 ${ruled(chapter, page.key)}`}>
            {checklistParts(data.checklists, page.key === 'leftLists' ? 0 : 1, columns)
                .slice(page.from, page.to)
                .map((part) => checklistCard(part, { onSave, onRename: setRenamingList }))}
        </div>
    );
    /**
     * The card on one page of a list.
     * @param page - Its part.
     * @returns What the page holds.
     */
    const listOn = (page: ListPage) => (
        <div className="flex min-h-0 flex-1 flex-col space-y-2.5">
            {(sections[page.key as keyof typeof sections] ?? checklistColumn)(page)}
        </div>
    );
    // To-do lists that run over one page flow from its first page, which keeps the heading and the filter.
    const { sheet } = chapter;
    if (subPages.today === 1 && sheet.page === 0 && sheet.left) {
        return {
            left: (
                <>
                    {todayHead('To-do')}
                    {todoFilterBar(chapter)}
                    {listOn(sheet.left)}
                </>
            ),
            right: sheet.right ? listOn(sheet.right) : <div data-test="blank-page" className="flex-1" aria-hidden />,
        };
    }
    const later = laterSpread(chapter, TODAY_PAGES[subPages.today].label, parts, listOn);
    if (later) return later;

    switch (subPages.today) {
        case 1: {
            const pages = todoPages({
                todos: data.todos,
                open: todoFilter === 'Done' ? [] : onFirst(chapter, 'open', open),
                done: todoFilter === 'Open' ? [] : onFirst(chapter, 'done', done),
                ruled: { open: ruled(chapter, 'open'), done: ruled(chapter, 'done') },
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
            const [leftParts, rightParts] = [0, 1].map((side) => checklistParts(data.checklists, side, columns));
            const pages = checklistPages({
                lists: data.checklists,
                parts: [onFirst(chapter, 'leftLists', leftParts), onFirst(chapter, 'rightLists', rightParts)],
                ruled: [ruled(chapter, 'leftLists'), ruled(chapter, 'rightLists')],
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
                right: mode === 'pc' ? pages.right : null,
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

import type { AccountWithBalance, SpreadProps } from './types';
import { type Chapter, type Spread, readBook } from './chapter';
import type { Checklist } from '../../../shared/schemas';
import type { TodoFilter } from '../today/todo';
import { dashboardChapter } from '../dashboard/dashboardChapter';
import { moneyChapter } from '../money/moneyChapter';
import { notesChapter } from '../notes/notesChapter';
import { scheduleChapter } from '../schedule/scheduleChapter';
import { todayChapter } from '../today/todayChapter';
import { useState } from 'react';

/**
 * Makes the two pages of a chapter.
 * @param props - Data, filters and actions.
 * @returns `{ left, right }` spread fragments.
 */
export function useChapterSpread(props: SpreadProps): Spread {
    const { tabIndex, data } = props;

    const [openDate, setOpenDate] = useState<string | null>(null);
    const [openMoneyDd, setOpenMoneyDd] = useState<'type' | 'category' | null>(null);
    const [todoFilter, setTodoFilter] = useState<TodoFilter>('All');
    const [renamingList, setRenamingList] = useState<Checklist>();
    const [overviewMonth, setOverviewMonth] = useState(data.today.slice(0, 7));
    const [editingAccount, setEditingAccount] = useState<AccountWithBalance>();
    const [draggedNoteId, setDraggedNoteId] = useState<string | null>(null);

    const chapter: Chapter = {
        ...props,
        ...readBook(props),
        openDate,
        setOpenDate,
        openMoneyDd,
        setOpenMoneyDd,
        todoFilter,
        setTodoFilter,
        renamingList,
        setRenamingList,
        overviewMonth,
        setOverviewMonth,
        editingAccount,
        setEditingAccount,
        draggedNoteId,
        setDraggedNoteId,
    };

    const chapterPages = [todayChapter, dashboardChapter, scheduleChapter, notesChapter];
    return (chapterPages[tabIndex] ?? moneyChapter)(chapter);
}

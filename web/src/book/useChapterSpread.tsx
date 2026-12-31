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
 * Builds the Left Page and Right Page React nodes for any of the 5 chapters, matching the approved preview 1:1.
 * @param props - Active chapter index, viewport mode, workspace data, filters, and CRUD handlers.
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

    if (tabIndex === 0) return todayChapter(chapter);
    if (tabIndex === 1) return dashboardChapter(chapter);
    if (tabIndex === 2) return scheduleChapter(chapter);
    if (tabIndex === 3) return notesChapter(chapter);
    return moneyChapter(chapter);
}

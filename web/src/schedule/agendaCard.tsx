import { BookDateField } from '../modal/BookDateField';
import type { Chapter } from '../book/chapter';
import { EditIcon, TrashIcon } from '../icons';
import { InlinePager } from '../book/InlinePager';
import { formatDisplayDate, formatDisplayTime } from '../modal/labels';

/**
 * The events of the thirty days from the first day.
 * @param chapter - The book and what the pages need of it.
 * @returns What it shows.
 */
export function agendaCard(chapter: Chapter) {
    const {
        data,
        mode,
        subPages,
        agendaFrom,
        isReady,
        waitFor,
        openDate,
        setOpenDate,
        onSubPageTurn,
        onChangeAgendaFrom,
        onOpenModal,
        onDeleteEvent,
    } = chapter;
    const pageSize = mode === 'pc' ? 8 : mode === 'tablet' ? 5 : 4;
    const pages = Math.max(1, Math.ceil(data.agenda.length / pageSize));
    const safePage = Math.min(subPages.schedule, pages - 1);
    const pageItems = data.agenda.slice(safePage * pageSize, (safePage + 1) * pageSize);
    const evById = new Map(data.events.map((e) => [e.id, e]));
    return (
        <section data-test="agenda-card" className="journal-card flex flex-1 flex-col rounded-xl p-3.5">
            <div className="mb-2.5 flex items-center justify-between gap-2">
                <h3 className="font-serif text-base font-bold">
                    {agendaFrom ? `30 Days from ${formatDisplayDate(agendaFrom)}` : 'Upcoming 30 Days'}
                </h3>
                {pages > 1 ? (
                    <InlinePager
                        pageKey="schedule"
                        safePage={safePage}
                        pages={pages}
                        label="schedule page"
                        onSubPageTurn={onSubPageTurn}
                    />
                ) : (
                    <span
                        className="rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold"
                        style={{ background: 'var(--accent-soft)', color: 'var(--accent-ink)' }}
                    >
                        {isReady('agenda') ? data.agenda.length : '…'} events
                    </span>
                )}
            </div>
            <div className="mb-2.5 max-w-52">
                <BookDateField
                    key={agendaFrom}
                    fieldKey="agendaFrom"
                    label="First day"
                    value={agendaFrom || data.today}
                    align="left"
                    openKey={openDate}
                    onToggle={(key) => setOpenDate((open) => (open === key ? null : key))}
                    onPick={(iso) => {
                        setOpenDate(null);
                        onChangeAgendaFrom(iso);
                    }}
                />
            </div>
            <div className="space-y-1.5">
                {waitFor('agenda') ? (
                    waitFor('agenda')
                ) : pageItems.length > 0 ? (
                    pageItems.map((entry) => {
                        const rawEv = evById.get(entry.id) ?? entry;
                        return (
                            <div
                                key={`${entry.id}-${entry.on}`}
                                data-test="agenda-row"
                                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--paper-border)] px-2.5 py-1.5 text-[13px]"
                            >
                                <div className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:gap-2">
                                    <div className="flex shrink-0 items-center gap-1.5">
                                        <span className="font-mono text-[10.5px] font-semibold whitespace-nowrap text-[var(--ink-muted)] sm:text-[11px]">
                                            {entry.on}
                                        </span>
                                        <span
                                            className="rounded px-1.5 py-0.5 font-mono text-[10.5px] font-bold whitespace-nowrap sm:text-[11px]"
                                            style={{
                                                background: 'var(--accent-soft)',
                                                color: 'var(--accent-ink)',
                                            }}
                                        >
                                            {formatDisplayTime(entry.time)}
                                        </span>
                                    </div>
                                    <span className="min-w-0 truncate text-xs font-semibold sm:text-[13px] sm:font-medium">
                                        {entry.title}
                                    </span>
                                </div>
                                <div className="flex shrink-0 items-center gap-1">
                                    <button
                                        type="button"
                                        data-test={`edit-agenda-${entry.id}`}
                                        aria-label={`Edit ${entry.title}`}
                                        title="Edit"
                                        className="icon-action"
                                        onClick={() => onOpenModal({ type: 'ev', editing: rawEv })}
                                    >
                                        <EditIcon />
                                    </button>
                                    <button
                                        type="button"
                                        data-test={`del-agenda-${entry.id}`}
                                        aria-label={`Delete ${entry.title}`}
                                        title="Delete"
                                        className="icon-action icon-action-danger"
                                        onClick={() => onDeleteEvent(entry.id)}
                                    >
                                        <TrashIcon />
                                    </button>
                                </div>
                            </div>
                        );
                    })
                ) : (
                    <p className="py-4 text-center text-xs text-[var(--ink-muted)]">
                        No upcoming events — click + New Event.
                    </p>
                )}
            </div>
        </section>
    );
}

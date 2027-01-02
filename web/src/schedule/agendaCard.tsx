import { BookDateField } from '../modal/BookDateField';
import { type Chapter, addButton, onFirst, ruled } from '../book/chapter';
import type { ListPage } from '../utils/bookSpreads';
import { EditIcon, TrashIcon } from '../icons';
import { InlinePager } from '../book/InlinePager';
import { formatDisplayDate, formatDisplayTime } from '../utils/dates';

/**
 * The events of the thirty days from the first day.
 * @param chapter - The book and what the pages need of it.
 * @param page - Its part on a later page.
 * @returns What it shows.
 */
export function agendaCard(chapter: Chapter, page?: ListPage) {
    const {
        data,
        agendaFrom,
        isReady,
        waitFor,
        openDate,
        setOpenDate,
        onSubPageTurn,
        onChangeAgendaFrom,
        onOpenModal,
        onDeleteEvent,
        sheet,
        sheetCount,
    } = chapter;
    const pageItems = page ? data.agenda.slice(page.from, page.to) : onFirst(chapter, 'agenda', data.agenda);
    const evById = new Map(data.events.map((e) => [e.id, e]));
    return (
        <section
            data-test="agenda-card"
            className={`journal-card flex flex-1 flex-col rounded-xl p-3.5 ${ruled(chapter, 'agenda')}`}
        >
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-serif text-base font-bold">
                    {agendaFrom ? `30 Days from ${formatDisplayDate(agendaFrom)}` : 'Upcoming 30 Days'}
                </h3>
                {/* A page of the notebook is reached without passing the button on the page before. */}
                {!page && chapter.mode !== 'pc' && (
                    <span className="ml-auto">
                        {addButton('schedule-new-event', '+ New Event', () => onOpenModal({ type: 'ev' }))}
                    </span>
                )}
                {page ? null : sheetCount > 1 ? (
                    <InlinePager
                        pageKey="schedule"
                        safePage={sheet.page}
                        pages={sheetCount}
                        label="schedule page"
                        onSubPageTurn={onSubPageTurn}
                    />
                ) : (
                    <span className="rounded-full px-2 py-0.5 font-mono text-[12px] font-semibold fill-accent-soft">
                        {isReady('agenda') ? data.agenda.length : '…'} events
                    </span>
                )}
            </div>
            {!page && (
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
            )}
            <div className="page-rows space-y-1.5">
                {waitFor('agenda') ? (
                    waitFor('agenda')
                ) : pageItems.length > 0 ? (
                    pageItems.map((entry) => {
                        const rawEv = evById.get(entry.id) ?? entry;
                        return (
                            <div
                                key={`${entry.id}-${entry.on}`}
                                data-test="agenda-row"
                                className="flex items-center justify-between gap-2 ink-box px-2.5 py-1.5 text-[13px]"
                            >
                                <div className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:gap-2">
                                    <div className="flex shrink-0 items-center gap-1.5">
                                        <span className="font-mono text-[12px] font-semibold whitespace-nowrap text-[var(--ink-muted)]">
                                            {entry.on}
                                        </span>
                                        <span
                                            className="rounded px-1.5 py-0.5 font-mono text-[12px] font-bold whitespace-nowrap"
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

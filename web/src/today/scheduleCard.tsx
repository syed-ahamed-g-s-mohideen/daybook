import type { Chapter } from '../book/chapter';
import { EditIcon, TrashIcon } from '../icons';
import { displayLabel, formatDisplayTime } from '../modal/labels';

/**
 * The events of today.
 * @param chapter - The book and what the pages need of it.
 * @returns What it shows.
 */
export function scheduleCardOf(chapter: Chapter) {
    const { data, mode, waitFor, onOpenModal, onDeleteEvent } = chapter;
    const todayEvents = data.todayData.events.slice(0, mode === 'pc' ? 4 : 3);
    return (
        <section data-test="today-schedule-card" className="journal-card rounded-xl p-3">
            <div className="mb-2 flex items-center justify-between">
                <h3 className="font-serif text-sm font-bold sm:text-base">On Today&apos;s Schedule</h3>
                <button
                    type="button"
                    data-test="open-ev-modal"
                    className="cursor-pointer rounded-lg border border-[var(--paper-border)] bg-[var(--paper-card)] px-2 py-0.5 text-[11px] font-semibold"
                    onClick={() => onOpenModal({ type: 'ev' })}
                >
                    + Event
                </button>
            </div>
            <div className="space-y-1.5">
                {waitFor('todayData') ? (
                    waitFor('todayData')
                ) : todayEvents.length > 0 ? (
                    todayEvents.map((ev) => (
                        <div
                            key={ev.id}
                            data-test="today-event-row"
                            className="flex items-center gap-2 rounded-lg border border-[var(--paper-border)] px-2.5 py-1.5"
                        >
                            <span
                                className="shrink-0 rounded-md px-2 py-0.5 font-mono text-[11px] font-bold whitespace-nowrap"
                                style={{ background: 'var(--accent-soft)', color: 'var(--accent-ink)' }}
                            >
                                {formatDisplayTime(ev.time)}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-xs font-medium sm:text-[13px]">
                                {ev.title}
                            </span>
                            {ev.repeat !== 'none' && (
                                <span className="shrink-0 rounded-full border border-[var(--paper-border)] px-1.5 py-0.5 text-[10px] text-[var(--ink-muted)]">
                                    {displayLabel(ev.repeat)}
                                </span>
                            )}
                            <button
                                type="button"
                                data-test={`edit-ev-${ev.id}`}
                                aria-label={`Edit ${ev.title}`}
                                title="Edit"
                                className="icon-action"
                                onClick={() => onOpenModal({ type: 'ev', editing: ev })}
                            >
                                <EditIcon />
                            </button>
                            <button
                                type="button"
                                data-test={`del-ev-${ev.id}`}
                                aria-label={`Delete ${ev.title}`}
                                title="Delete"
                                className="icon-action icon-action-danger"
                                onClick={() => onDeleteEvent(ev.id)}
                            >
                                <TrashIcon />
                            </button>
                        </div>
                    ))
                ) : (
                    <p className="py-2 text-center text-xs text-[var(--ink-muted)]">No events scheduled.</p>
                )}
            </div>
        </section>
    );
}

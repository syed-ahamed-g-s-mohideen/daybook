import type { Chapter } from '../book/chapter';
import { EditIcon, TrashIcon } from '../icons';
import { displayLabel } from '../utils/labels';
import { formatDisplayTime } from '../utils/dates';

/**
 * The events that repeat.
 * @param chapter - The book and what the pages need of it.
 * @returns What it shows.
 */
export function seriesCard(chapter: Chapter) {
    const { data, mode, waitFor, onOpenModal, onDeleteEvent } = chapter;
    const recurringSeries = data.events.filter((ev) => ev.repeat !== 'none');
    const isTablet = mode === 'tablet';
    return (
        <section data-test="recurring-series-card" className="journal-card flex min-h-0 flex-col rounded-xl p-3">
            <p className="mb-2 text-[10px] font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
                Active Recurring Series
            </p>
            <div className={`lg:min-h-0 lg:overflow-y-auto ${isTablet ? 'grid grid-cols-2 gap-2' : 'space-y-1.5'}`}>
                {waitFor('events') ? (
                    waitFor('events')
                ) : recurringSeries.length > 0 ? (
                    recurringSeries.map((ev) => (
                        <div
                            key={ev.id}
                            data-test="series-row"
                            className="flex items-center justify-between gap-2 rounded-lg border border-[var(--paper-border)] px-2.5 py-1.5"
                        >
                            <div className="min-w-0">
                                <p className="truncate text-[13px] font-semibold">{ev.title}</p>
                                <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                                    {formatDisplayTime(ev.time)} · {displayLabel(ev.repeat)}
                                    {ev.end && ` · until ${ev.end}`}
                                </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                                <button
                                    type="button"
                                    data-test={`edit-series-${ev.id}`}
                                    aria-label={`Edit ${ev.title}`}
                                    title="Edit"
                                    className="icon-action"
                                    onClick={() => onOpenModal({ type: 'ev', editing: ev })}
                                >
                                    <EditIcon />
                                </button>
                                <button
                                    type="button"
                                    data-test={`del-series-${ev.id}`}
                                    aria-label={`Delete ${ev.title}`}
                                    title="Delete"
                                    className="icon-action icon-action-danger"
                                    onClick={() => onDeleteEvent(ev.id)}
                                >
                                    <TrashIcon />
                                </button>
                            </div>
                        </div>
                    ))
                ) : (
                    <p className="py-2 text-xs text-[var(--ink-muted)]">No recurring events yet.</p>
                )}
            </div>
        </section>
    );
}

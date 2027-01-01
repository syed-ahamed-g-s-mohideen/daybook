import type { Chapter } from '../book/chapter';
import { addDays } from '../../../shared/dates';
import { MOODS } from '../../../shared/schemas';
import { displayLabel } from '../utils/labels';
import { formatDisplayDate, weekdayName } from '../utils/dates';

const STATES = { saving: 'Saving…', saved: 'Saved', failed: 'Not saved' };

/**
 * One day of the journal, written straight on the lines of the page.
 * @param chapter - The book and what the pages need of it.
 * @returns What it shows.
 */
export function dayPage(chapter: Chapter) {
    const { data, journal, waitFor } = chapter;
    const { date, entry, state } = journal;
    const isToday = date >= data.today;

    return (
        <section data-test="day-page" className="flex min-h-0 flex-1 flex-col gap-2">
            <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                    <h2
                        ref={journal.headingRef}
                        tabIndex={-1}
                        data-test="day-heading"
                        className="font-serif text-xl font-bold"
                    >
                        {weekdayName(date)}
                    </h2>
                    <p data-test="day-date" className="mt-1 text-xs text-[var(--ink-muted)]">
                        {formatDisplayDate(date)}
                    </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                    <button
                        type="button"
                        data-test="day-prev"
                        aria-label="Previous day"
                        className="pen-button min-h-8 min-w-8 cursor-pointer text-sm font-bold"
                        onClick={() => journal.show(addDays(date, -1))}
                    >
                        ‹
                    </button>
                    <button
                        type="button"
                        data-test="day-today"
                        disabled={isToday}
                        className="pen-button min-h-8 cursor-pointer px-2.5 text-xs font-bold disabled:opacity-40"
                        onClick={() => journal.show(data.today)}
                    >
                        Today
                    </button>
                    <button
                        type="button"
                        data-test="day-next"
                        aria-label="Next day"
                        disabled={isToday}
                        className="pen-button min-h-8 min-w-8 cursor-pointer text-sm font-bold disabled:opacity-40"
                        onClick={() => journal.show(addDays(date, 1))}
                    >
                        ›
                    </button>
                </div>
            </div>

            {waitFor('journal') ?? (
                <>
                    <div role="group" aria-label="Mood, optional" className="flex flex-wrap items-center gap-1">
                        <span className="mr-1 text-xs text-[var(--ink-muted)]">Mood</span>
                        {MOODS.map((mood) => (
                            <button
                                key={mood}
                                type="button"
                                data-test={`day-mood-${mood}`}
                                aria-pressed={entry.mood === mood}
                                className="mood-word min-h-8 cursor-pointer px-2 text-xs"
                                onClick={() => journal.write({ mood: entry.mood === mood ? undefined : mood })}
                            >
                                {displayLabel(mood)}
                            </button>
                        ))}
                    </div>
                    <textarea
                        key={date}
                        data-test="day-text"
                        aria-label={`Journal for ${formatDisplayDate(date)}`}
                        placeholder="Write about the day…"
                        maxLength={20_000}
                        value={entry.text}
                        onChange={(ev) => journal.write({ text: ev.target.value })}
                        onFocus={journal.hold}
                        onBlur={journal.release}
                        className="ruled-field min-h-64 w-full flex-1 text-[var(--ink)]"
                    />
                </>
            )}

            <p role="status" data-test="day-status" className="min-h-5 text-xs text-[var(--ink-muted)]">
                {state && STATES[state]}
            </p>
            {journal.failed.map((day) => (
                <p key={day.date} role="alert" data-test="day-failed" className="text-xs text-[var(--error-ink)]">
                    {formatDisplayDate(day.date)} is not saved. {day.problem}{' '}
                    <button
                        type="button"
                        data-test="day-retry"
                        className="min-h-6 cursor-pointer font-bold underline"
                        onClick={journal.retry}
                    >
                        Try again
                    </button>
                </p>
            ))}
        </section>
    );
}

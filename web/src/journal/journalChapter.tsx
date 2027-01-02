import { type Chapter, type Spread, laterSpread, onFirst, ruled } from '../book/chapter';
import { InlinePager } from '../book/InlinePager';
import type { JournalEntry } from '../../../shared/schemas';
import { earlierEntries } from '../utils/entries';
import { displayLabel } from '../utils/labels';
import { formatDisplayDate, weekdayName } from '../utils/dates';
import { dayPage } from './dayPage';

/**
 * The days before today, each opening on the writing page, which the book turns back to.
 * @param chapter - The book and what the pages need of it.
 * @param entries - The ones on this page.
 * @returns What it shows.
 */
function entryList(chapter: Chapter, entries: JournalEntry[]) {
    const { journal, waitFor, sheet, onSubPageTurn } = chapter;

    /**
     * Writes on another day, turning back to the first page of the section.
     * @param date - The day.
     */
    const open = (date: string) => {
        journal.open(date);
        onSubPageTurn('journal', -(sheet.page + sheet.skipped));
    };

    return (
        <section data-test="entry-list" className={`journal-card flex flex-1 flex-col ${ruled(chapter, 'entries')}`}>
            <h3 className="mb-2 font-serif text-base font-bold">Earlier days</h3>
            {waitFor('journal') ??
                (entries.length ? (
                    <ul className="page-rows">
                        {entries.map((entry) => (
                            <li key={entry.date} data-test="entry-row" className="ink-box">
                                <button
                                    type="button"
                                    data-test={`entry-${entry.date}`}
                                    aria-current={entry.date === journal.date ? 'date' : undefined}
                                    className="block h-20 w-full cursor-pointer overflow-hidden py-1 text-left"
                                    onClick={() => open(entry.date)}
                                >
                                    <span className="block text-xs font-bold text-[var(--ink-muted)]">
                                        {weekdayName(entry.date)}, {formatDisplayDate(entry.date)}
                                        {entry.mood && ` · ${displayLabel(entry.mood)}`}
                                    </span>
                                    <span className="line-clamp-2 text-[13px] whitespace-pre-line">{entry.text}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="py-4 text-center text-xs text-[var(--ink-muted)]">Nothing from earlier days yet.</p>
                ))}
        </section>
    );
}

/**
 * Draws Journal: one day to write on beside the days before.
 * @param chapter - The book and what the pages need of it.
 * @returns What it shows.
 */
export function journalChapter(chapter: Chapter): Spread {
    const { data, sheet, sheetCount, onSubPageTurn } = chapter;
    const entries = earlierEntries(data.journal, data.today);
    const later = laterSpread(
        chapter,
        'Journal',
        <InlinePager
            pageKey="journal"
            safePage={sheet.page}
            pages={sheetCount}
            label="journal page"
            onSubPageTurn={onSubPageTurn}
        />,
        (page) => entryList(chapter, entries.slice(page.from, page.to)),
    );
    return later ?? { left: dayPage(chapter), right: entryList(chapter, onFirst(chapter, 'entries', entries)) };
}

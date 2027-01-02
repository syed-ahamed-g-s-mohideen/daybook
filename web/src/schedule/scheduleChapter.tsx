import { type Chapter, type Spread, addButton, laterSpread } from '../book/chapter';
import { InlinePager } from '../book/InlinePager';
import { agendaCard } from './agendaCard';
import { seriesCard } from './seriesCard';

/**
 * Draws the Schedule: what repeats beside what is coming.
 * @param chapter - The book and what the pages need of it.
 * @returns What it shows.
 */
export function scheduleChapter(chapter: Chapter): Spread {
    const { onOpenModal } = chapter;
    const { sheet, sheetCount, onSubPageTurn } = chapter;
    const later = laterSpread(
        chapter,
        'Schedule',
        <InlinePager
            pageKey="schedule"
            safePage={sheet.page}
            pages={sheetCount}
            label="schedule page"
            onSubPageTurn={onSubPageTurn}
        />,
        (page) => (page.key === 'series' ? seriesCard(chapter, page) : agendaCard(chapter, page)),
        addButton('schedule-new-event', '+ New Event', () => onOpenModal({ type: 'ev' })),
    );
    if (later) return later;
    return {
        left: (
            <div className="flex min-h-0 flex-1 flex-col">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                    <h3 className="font-serif text-base font-bold">Routines &amp; Highlights</h3>
                    <button
                        type="button"
                        data-test="schedule-new-event"
                        className="cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold text-white shadow-xs fill-accent"
                        onClick={() => onOpenModal({ type: 'ev' })}
                    >
                        + New Event
                    </button>
                </div>
                {seriesCard(chapter)}
            </div>
        ),
        right: agendaCard(chapter),
    };
}

import type { BookView } from './bookView';
import { FlipIcon } from '../icons';
import { SectionTabs } from '../book/SectionTabs';
import { ADDRESSED } from './chapters';

/**
 * The name, the chapter and the buttons at the top of a page of the pad.
 * @param view - What the book is drawn from.
 * @param chapterPrefix - What stands before the chapter.
 * @returns What it shows.
 */
export function padPageHead(view: BookView, chapterPrefix: string) {
    const { isPhone, activeCh, themeButton, resetButton, profileDropdown } = view;
    const { padSide, coverState, spreadNow, spreadCount, padTurnedCount, flipPadOver } = view;
    const { frontIdx, safeBackIdx, subPages, onSubPageTurn } = view;
    const partsKey = ADDRESSED[padSide === 'back' ? safeBackIdx : frontIdx]?.key;
    // Offered once a page has gone over to the back, and on the back to come round again. The button says which
    // in words, since a sign alone does not tell that a notebook can be turned over.
    const isBack = padSide === 'back';
    const flipName = isBack ? 'Turn back to the front' : 'Turn the notebook over';
    const flipWords = isBack ? 'To front' : 'Flip over';
    // The front of the pad numbers its pages, as the book of a computer does.
    const number = padSide === 'front' && coverState === 'open' ? `p. ${spreadNow + 1} of ${spreadCount}` : '';
    return (
        <>
            <div className="mb-3 flex shrink-0 flex-nowrap items-center justify-between gap-1 border-b border-[var(--paper-border)] pb-2">
                <div className="flex min-w-0 shrink-0 items-center gap-1.5">
                    <span
                        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold text-white shadow-xs sm:h-7 sm:w-7 sm:rounded-lg fill-accent"
                        aria-hidden
                    >
                        D
                    </span>
                    <div className="leading-tight">
                        <h1 className="inline font-serif text-sm font-bold tracking-tight sm:text-base">Daybook</h1>
                        {!isPhone && (
                            <span className="ml-1.5 font-mono text-[12px] text-[var(--ink-muted)]">
                                {chapterPrefix + activeCh.label}
                            </span>
                        )}
                        <span data-test="page-number" className="block font-mono text-[12px] text-[var(--ink-muted)]">
                            {number}
                        </span>
                    </div>
                </div>
                <div className="flex min-w-0 items-center gap-1 sm:gap-1.5">
                    {(padSide === 'back' || padTurnedCount > 0) && (
                        <button
                            type="button"
                            data-test="pad-flip-icon"
                            aria-label={flipName}
                            title={flipName}
                            className="pad-flip-button"
                            onClick={() => flipPadOver(1)}
                        >
                            <FlipIcon />
                            <span>{flipWords}</span>
                        </button>
                    )}
                    {/* A phone has no room for both; the themes are in the journal menu too. */}
                    {!isPhone && themeButton}
                    {resetButton}
                    {profileDropdown}
                </div>
            </div>
            {partsKey && (
                <div className="mb-2.5 flex shrink-0">
                    <SectionTabs pageKey={partsKey} current={subPages[partsKey]} onSubPageTurn={onSubPageTurn} />
                </div>
            )}
        </>
    );
}

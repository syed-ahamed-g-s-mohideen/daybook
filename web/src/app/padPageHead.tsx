import type { BookView } from './bookView';

/**
 * The name, the chapter and the buttons at the top of a page of the pad.
 * @param view - What the book is drawn from.
 * @param chapterPrefix - What stands before the chapter.
 * @returns What it shows.
 */
export function padPageHead(view: BookView, chapterPrefix: string) {
    const { isPhone, activeCh, themeButton, resetButton, profileDropdown } = view;
    return (
        <div className="mb-3 flex shrink-0 flex-nowrap items-center justify-between gap-1 border-b border-[var(--paper-border)] pb-2">
            <div className="flex min-w-0 shrink-0 items-center gap-1.5">
                <span
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold text-white shadow-xs sm:h-7 sm:w-7 sm:rounded-lg"
                    style={{ background: 'var(--accent-btn)' }}
                    aria-hidden
                >
                    D
                </span>
                <div className="leading-tight">
                    <h1 className="inline font-serif text-sm font-bold tracking-tight sm:text-base">Daybook</h1>
                    {!isPhone && (
                        <span className="ml-1.5 font-mono text-[10.5px] text-[var(--ink-muted)]">
                            {chapterPrefix + activeCh.label}
                        </span>
                    )}
                </div>
            </div>
            <div className="flex min-w-0 items-center gap-1 sm:gap-1.5">
                {themeButton}
                {resetButton}
                {profileDropdown}
            </div>
        </div>
    );
}

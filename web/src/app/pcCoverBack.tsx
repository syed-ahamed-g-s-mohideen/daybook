import type { BookView } from './bookView';
import { CHAPTERS } from './chapters';

/**
 * What is printed on the back cover.
 * @param view - What the book is drawn from.
 * @returns What it shows.
 */
export function pcCoverBack(view: BookView) {
    const { curThemeObj, cycleTheme, activeProfile, openFromCover } = view;
    return (
        <>
            <div className="cover-spine-ridge cover-spine-ridge-right" aria-hidden />
            <div className="relative z-10 flex items-center justify-between gap-2">
                <button
                    type="button"
                    data-test="theme-toggle"
                    className="cover-action-btn !px-3 !py-1 !text-xs"
                    title="Switch cover leather theme"
                    onClick={(ev) => {
                        ev.stopPropagation();
                        cycleTheme();
                    }}
                >
                    <span aria-hidden>{curThemeObj.icon}</span>
                    <span>{curThemeObj.label}</span>
                </button>
                <span
                    className="font-mono text-[11px] font-semibold tracking-[0.22em] uppercase"
                    style={{ color: 'var(--cover-emboss-muted)' }}
                >
                    Back Cover
                </span>
            </div>
            <div className="cover-emboss-frame relative z-10 my-auto text-center">
                <div
                    className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border font-serif text-xl font-bold"
                    style={{
                        borderColor: 'var(--cover-stitch)',
                        background: 'rgba(255, 255, 255, 0.06)',
                        color: 'var(--cover-emboss)',
                    }}
                >
                    D
                </div>
                <h1 className="font-serif text-2xl font-bold tracking-tight" style={{ color: 'var(--cover-emboss)' }}>
                    {activeProfile.name}
                </h1>
                <p
                    className="mt-1.5 font-mono text-xs tracking-[0.2em] uppercase"
                    style={{ color: 'var(--cover-emboss-muted)' }}
                >
                    End of Chapters · 2026
                </p>
                <div className="mt-7">
                    <button
                        type="button"
                        data-cover-action
                        data-test="reopen-journal-btn"
                        className="cover-action-btn"
                        onClick={(ev) => {
                            ev.stopPropagation();
                            openFromCover(CHAPTERS.length - 1);
                        }}
                    >
                        <span aria-hidden>←</span>
                        <span>Reopen Journal</span>
                    </button>
                </div>
            </div>
            <div
                className="relative z-10 flex items-center justify-between font-mono text-[11px]"
                style={{ color: 'var(--cover-emboss-muted)' }}
            >
                <span>Drag left edge or click cover</span>
                <span>Daybook Edition</span>
            </div>
        </>
    );
}

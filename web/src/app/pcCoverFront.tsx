import type { BookView } from './bookView';

/**
 * What is printed on the front cover.
 * @param view - What the book is drawn from.
 * @returns What it shows.
 */
export function pcCoverFront(view: BookView) {
    const { curThemeObj, cycleTheme, activeProfile, openFromCover } = view;
    return (
        <>
            <div className="cover-spine-ridge cover-spine-ridge-left" aria-hidden />
            <div className="relative z-10 flex items-center justify-between gap-2">
                <span
                    className="font-mono text-[11px] font-semibold tracking-[0.22em] uppercase"
                    style={{ color: 'var(--cover-emboss-muted)' }}
                >
                    Est. 2026 · Hardcover
                </span>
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
            </div>
            <div className="cover-emboss-frame relative z-10 my-auto text-center">
                <div
                    className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border font-serif text-2xl font-bold shadow-inner"
                    style={{
                        borderColor: 'var(--cover-stitch)',
                        background: 'rgba(255, 255, 255, 0.08)',
                        color: 'var(--cover-emboss)',
                    }}
                >
                    D
                </div>
                <h1 className="font-serif text-4xl font-bold tracking-tight" style={{ color: 'var(--cover-emboss)' }}>
                    Daybook
                </h1>
                <p
                    className="mt-2 font-mono text-xs tracking-[0.24em] uppercase"
                    style={{ color: 'var(--cover-emboss-muted)' }}
                >
                    Ledger · Schedule · Sticky Notes
                </p>
                <div className="mx-auto my-6 h-px w-24" style={{ background: 'var(--cover-stitch)' }} />
                <div
                    className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold"
                    style={{
                        borderColor: 'var(--cover-stitch)',
                        background: 'rgba(0, 0, 0, 0.14)',
                        color: 'var(--cover-emboss)',
                    }}
                >
                    <span aria-hidden>{activeProfile.icon}</span>
                    <span>{activeProfile.name}</span>
                </div>
                <div className="mt-7">
                    <button
                        type="button"
                        data-cover-action
                        data-test="open-journal-btn"
                        className="cover-action-btn"
                        onClick={(ev) => {
                            ev.stopPropagation();
                            openFromCover(0);
                        }}
                    >
                        <span>Open Journal</span>
                        <span aria-hidden>→</span>
                    </button>
                </div>
            </div>
            <div
                className="relative z-10 flex items-center justify-between font-mono text-[11px]"
                style={{ color: 'var(--cover-emboss-muted)' }}
            >
                <span>5 Chapters · 10 Pages</span>
                <span>Drag right edge or click cover</span>
            </div>
        </>
    );
}

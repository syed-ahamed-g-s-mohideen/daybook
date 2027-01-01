import { CoverSignOut } from './CoverSignOut';
import { CHAPTERS } from './chapters';
import type { BookView } from './bookView';
import { coverText } from './coverText';

/**
 * What is printed on the front cover.
 * @param view - What the book is drawn from.
 * @returns What it shows.
 */
export function pcCoverFront(view: BookView) {
    const { curThemeObj, cycleTheme, activeProfile, openFromCover, spreadCount } = view;
    const text = coverText();
    return (
        <>
            <div className="cover-spine-ridge cover-spine-ridge-left" aria-hidden />
            <div className="relative z-10 flex items-center justify-between gap-2">
                <span className="font-mono text-[12px] font-semibold tracking-[0.22em] uppercase ink-emboss-muted">
                    {text.edition}
                </span>
                <div className="flex shrink-0 items-center gap-1.5">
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
                    <CoverSignOut />
                </div>
            </div>
            <div className="cover-emboss-frame relative z-10 my-auto text-center">
                <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border font-serif text-2xl font-bold shadow-inner cover-crest">
                    D
                </div>
                <h1 className="font-serif text-5xl font-bold tracking-tight cover-title">Daybook</h1>
                <p className="mt-2 font-mono text-xs tracking-[0.24em] uppercase ink-emboss-muted">{text.line}</p>
                <div className="mx-auto my-6 w-40 cover-rule" />
                <p className="mb-2 font-serif text-lg ink-emboss-muted">{text.owner}</p>
                <div className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold cover-seal">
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
            <div className="relative z-10 flex items-center justify-between font-mono text-[12px] ink-emboss-muted">
                <span>
                    {CHAPTERS.length} Chapters · {spreadCount * 2} Pages
                </span>
                <span>{text.hint}</span>
            </div>
        </>
    );
}

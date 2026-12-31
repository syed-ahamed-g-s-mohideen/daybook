import type { BookView } from './bookView';
import { CHAPTERS } from './chapters';

/**
 * A closed cover of the pad.
 * @param view - What the book is drawn from.
 * @param which - The cover.
 * @param withOverhang - Whether it reaches over the tabs.
 * @returns What it shows.
 */
export function renderPadClosedBoard(view: BookView, which: 'front' | 'back', withOverhang: boolean) {
    const { padSide, openFromCover, flipPadOver, cycleTheme, curThemeObj, activeProfile } = view;
    const isFrontBoard = which === 'front';
    const topLabel = isFrontBoard
        ? 'Spiral Edition · Front Cover'
        : padSide === 'back'
          ? 'Back Cover'
          : 'Inside Back Cover';
    const subHint = isFrontBoard
        ? 'Pull bottom cover up, tap a peeking tab, or click cover'
        : padSide === 'back'
          ? 'No chapters folded to the back yet'
          : 'All 5 chapters rolled over to the back side';
    const btnText = isFrontBoard
        ? 'Open Journal ↑'
        : padSide === 'back'
          ? '← Turn Notebook Over'
          : 'Pull Last Page Down ↓';

    const handleBoardClick = () => {
        if (isFrontBoard) openFromCover(0);
        else if (padSide === 'back') flipPadOver(1);
        else openFromCover(CHAPTERS.length - 1);
    };

    return (
        <div
            data-test={`closed-cover-${which}`}
            className={`${withOverhang ? 'pad-front-cover-overhang' : 'relative z-10 flex-1'} flex min-h-0 cursor-pointer flex-col justify-between rounded-t-xl rounded-b-lg p-6 text-center sm:rounded-t-2xl sm:rounded-b-xl sm:p-10`}
            style={{
                background: 'var(--cover-bg)',
                color: 'var(--cover-emboss)',
                boxShadow: 'inset 0 0 0 1.5px var(--cover-stitch), 0 8px 18px -6px rgba(15, 23, 42, 0.42)',
            }}
            onClick={handleBoardClick}
        >
            <div className="flex items-center justify-between gap-2">
                <span
                    className="font-mono text-[10.5px] tracking-[0.2em] uppercase"
                    style={{ color: 'var(--cover-emboss-muted)' }}
                >
                    {topLabel}
                </span>
                <button
                    type="button"
                    data-test="theme-toggle"
                    className="cover-action-btn !px-2.5 !py-1 !text-[11px]"
                    onClick={(ev) => {
                        ev.stopPropagation();
                        cycleTheme();
                    }}
                >
                    {curThemeObj.icon} {curThemeObj.label}
                </button>
            </div>
            <div className="cover-emboss-frame my-auto">
                <div
                    className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border font-serif text-xl font-bold"
                    style={{ borderColor: 'var(--cover-stitch)', background: 'rgba(255,255,255,0.08)' }}
                >
                    D
                </div>
                <h1 className="font-serif text-3xl font-bold tracking-tight">Daybook</h1>
                <p
                    className="mt-1.5 font-mono text-[11px] tracking-[0.2em] uppercase"
                    style={{ color: 'var(--cover-emboss-muted)' }}
                >
                    {activeProfile.icon} {activeProfile.name}
                </p>
                <p className="mt-4 text-xs" style={{ color: 'var(--cover-emboss-muted)' }}>
                    {subHint}
                </p>
                <div className="mt-5">
                    <button
                        type="button"
                        data-cover-action
                        data-test={isFrontBoard ? 'open-journal-btn' : 'pad-cover-action'}
                        className="cover-action-btn"
                        onClick={(ev) => {
                            ev.stopPropagation();
                            handleBoardClick();
                        }}
                    >
                        <span>{btnText}</span>
                    </button>
                </div>
            </div>
            <div
                className="flex items-center justify-between font-mono text-[10.5px]"
                style={{ color: 'var(--cover-emboss-muted)' }}
            >
                <span>5 Chapters</span>
                <span>Drag side rim to turn pad over</span>
            </div>
        </div>
    );
}

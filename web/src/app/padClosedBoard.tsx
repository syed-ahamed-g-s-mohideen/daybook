import { CoverSignOut } from './CoverSignOut';
import type { BookView } from './bookView';
import { CHAPTERS } from './chapters';
import { coverText } from './coverText';
import { FlipIcon } from '../icons';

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
    const topLabel = isFrontBoard ? coverText().spiralEdition : padSide === 'back' ? 'Back Cover' : 'Inside Back Cover';
    const subHint = isFrontBoard
        ? 'Pull bottom cover up, tap a peeking tab, or click cover'
        : padSide === 'back'
          ? 'No chapters folded to the back yet'
          : `All ${CHAPTERS.length} chapters rolled over to the back side`;
    // All pages lie on the back now, and this is the way to them.
    const canFlip = !isFrontBoard && padSide === 'front';
    const btnText = isFrontBoard
        ? 'Open Journal ↑'
        : padSide === 'back'
          ? '← Turn Notebook Over'
          : 'Pull Last Page Down ↓';

    /**
     * Opens the closed pad at its first chapter.
     */
    const handleBoardClick = () => {
        if (isFrontBoard) openFromCover(0);
        else if (padSide === 'back') flipPadOver(1);
        else openFromCover();
    };

    return (
        <div
            data-test={`closed-cover-${which}`}
            className={`${withOverhang ? 'pad-front-cover-overhang' : 'relative z-10 flex-1'} flex min-h-0 cursor-pointer flex-col justify-between rounded-t-xl rounded-b-lg p-6 text-center sm:rounded-t-2xl sm:rounded-b-xl sm:p-10 pad-cover-face`}
            onClick={handleBoardClick}
        >
            <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[12px] tracking-[0.2em] uppercase ink-emboss-muted">{topLabel}</span>
                <div className="flex shrink-0 items-center gap-1.5">
                    <button
                        type="button"
                        data-test="theme-toggle"
                        className="cover-action-btn !px-2.5 !py-1 !text-[12px]"
                        onClick={(ev) => {
                            ev.stopPropagation();
                            cycleTheme();
                        }}
                    >
                        {curThemeObj.icon} {curThemeObj.label}
                    </button>
                    <CoverSignOut />
                </div>
            </div>
            <div className="cover-emboss-frame my-auto">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border font-serif text-xl font-bold cover-crest-pad">
                    D
                </div>
                <h1 className="font-serif text-4xl font-bold tracking-tight cover-title">Daybook</h1>
                <p className="mt-1.5 font-mono text-[12px] tracking-[0.2em] uppercase ink-emboss-muted">
                    {activeProfile.icon} {activeProfile.name}
                </p>
                {isFrontBoard && <p className="mt-3 font-serif text-lg ink-emboss-muted">{coverText().owner}</p>}
                <p className="mt-4 text-xs ink-emboss-muted">{subHint}</p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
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
                    {canFlip && (
                        <button
                            type="button"
                            data-test="pad-cover-flip"
                            className="cover-action-btn"
                            onClick={(ev) => {
                                ev.stopPropagation();
                                flipPadOver(1);
                            }}
                        >
                            <FlipIcon />
                            <span>Turn Notebook Over</span>
                        </button>
                    )}
                </div>
            </div>
            <div className="flex items-center justify-between font-mono text-[12px] ink-emboss-muted">
                <span>{CHAPTERS.length} Chapters</span>
                <span>Drag side rim to turn pad over</span>
            </div>
        </div>
    );
}

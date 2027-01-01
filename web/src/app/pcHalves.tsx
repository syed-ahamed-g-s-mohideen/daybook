import type { BookView } from './bookView';
import { pageLabel } from '../utils/bookSpreads';
import { signedInAs } from '../scope';

/**
 * The left page of the open hardcover, live or as a picture.
 * @param view - What the book is drawn from.
 * @param interactive - Whether it is the page that is used.
 * @returns What it shows.
 */
export function renderPcLeftHalf(view: BookView, interactive: boolean) {
    const { activeCh, profileDropdown, renderStaticProfilePill, noticeLine, errorBanner, spread } = view;
    return (
        <>
            <div className="mb-3 flex shrink-0 flex-nowrap items-center justify-between gap-2 border-b border-[var(--paper-border)] pb-2">
                <div className="flex shrink-0 items-center gap-2">
                    <span
                        className="inline-flex h-6 w-6 items-center justify-center rounded-md text-xs font-bold text-white shadow-xs fill-accent"
                        aria-hidden
                    >
                        D
                    </span>
                    {interactive ? (
                        <h1 className="font-serif text-base font-bold tracking-tight">Daybook</h1>
                    ) : (
                        <span className="font-serif text-base font-bold tracking-tight">Daybook</span>
                    )}
                    <span className="font-mono text-[12px] tracking-widest uppercase opacity-60">
                        · Ch {activeCh.num}
                    </span>
                </div>
                <div className="flex min-w-0 items-center gap-1.5">
                    {interactive ? profileDropdown : renderStaticProfilePill()}
                </div>
            </div>
            {interactive && noticeLine}
            {interactive && errorBanner}
            <div className="flex min-h-0 flex-1 flex-col">{spread.left}</div>
        </>
    );
}

/**
 * The right page of the open hardcover, live or as a picture.
 * @param view - What the book is drawn from.
 * @param interactive - Whether it is the page that is used.
 * @returns What it shows.
 */
export function renderPcRightHalf(view: BookView, interactive: boolean) {
    const { activeCh, activeProfile, themeButton, renderStaticPill, curThemeObj, resetButton, spread } = view;
    const { spreadNow, spreadCount } = view;
    return (
        <>
            <div className="mb-3 flex shrink-0 flex-nowrap items-center justify-between gap-2 border-b border-[var(--paper-border)] pb-2">
                <span className="truncate font-mono text-[12px] tracking-widest uppercase text-[var(--ink-muted)]">
                    {activeCh.label} · {activeProfile.name}
                </span>
                <div className="flex shrink-0 items-center gap-1.5">
                    {interactive
                        ? themeButton
                        : renderStaticPill(curThemeObj.icon, curThemeObj.label, 'whitespace-nowrap sm:min-w-[118px]')}
                    {interactive ? resetButton : signedInAs().isOwner && renderStaticPill('↺', 'Reset')}
                    <span
                        data-test="page-number"
                        className="rounded border border-[var(--paper-border)] bg-[var(--paper-card)] px-1.5 py-0.5 font-mono text-[12px] whitespace-nowrap text-[var(--ink-muted)]"
                    >
                        {pageLabel(spreadNow, spreadCount)}
                    </span>
                </div>
            </div>
            <div className="flex min-h-0 flex-1 flex-col">{spread.right}</div>
        </>
    );
}

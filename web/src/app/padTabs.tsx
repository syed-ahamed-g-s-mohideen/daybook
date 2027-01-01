import type { BookView } from './bookView';
import { CHAPTERS } from './chapters';
import { tabState } from '../utils/bookSpreads';

/**
 * The chapter tabs below the pad.
 * @param view - What the book is drawn from.
 * @param underClosedFront - Whether the cover covers them.
 * @returns What it shows.
 */
export function padTabs(view: BookView, underClosedFront: boolean) {
    const { padSide, padTurnedCount, coverState, frontIdx, safeBackIdx, selectChapter, padNavRef } = view;
    const { chapterStarts, spreadNow, spreadCount } = view;
    // A closed cover lies before the first page or after the last one.
    const page = { front: 0, open: spreadNow, back: spreadCount }[coverState];
    return (
        <nav
            ref={padNavRef}
            className={`pad-bottom-tabs ${underClosedFront ? 'pad-tabs-under-cover' : ''}`}
            aria-label="Diary section index tabs"
        >
            {CHAPTERS.map((ch, idx) => {
                // On the front a tab stands here until the first page of its chapter has been turned.
                const onThisSide =
                    padSide === 'front'
                        ? tabState('right', idx, frontIdx, page, chapterStarts).isShown
                        : idx < padTurnedCount;
                const isActive =
                    onThisSide &&
                    (padSide === 'front' ? coverState === 'open' && idx === frontIdx : idx === safeBackIdx);
                return (
                    <button
                        key={ch.to}
                        type="button"
                        data-tab={idx}
                        data-test={onThisSide ? `pad-tab-${ch.label.toLowerCase()}` : undefined}
                        aria-current={isActive ? 'page' : undefined}
                        aria-hidden={!onThisSide}
                        tabIndex={onThisSide ? 0 : -1}
                        className={`bottom-bookmark ${isActive ? 'active' : ''} ${onThisSide ? '' : 'is-hidden-slot'}`}
                        style={{ ['--tab-ink' as string]: ch.tabVar }}
                        onClick={() => {
                            selectChapter(idx);
                        }}
                    >
                        <span className="tab-icon" aria-hidden>
                            {ch.icon}
                        </span>
                        <span className="truncate">{ch.label}</span>
                    </button>
                );
            })}
        </nav>
    );
}

/**
 * The tabs of the chapters whose first page has been turned, across the top of the pad. Each stands in the column
 * it has at the foot, as the tabs of a hardcover keep their height when they cross to the left.
 * @param view - What the book is drawn from.
 * @returns What it shows.
 */
export function padTopTab(view: BookView) {
    const { padSide, coverState, frontIdx, spreadNow, chapterStarts, selectChapter } = view;
    const isOpenFront = padSide === 'front' && coverState === 'open';
    return (
        <nav className="pad-top-tabs" aria-label="Turned chapter tabs">
            {CHAPTERS.map(({ to, label, icon, tabVar }, idx) => {
                const isShown = isOpenFront && tabState('left', idx, frontIdx, spreadNow, chapterStarts).isShown;
                return (
                    <button
                        key={to}
                        type="button"
                        data-tab={idx}
                        data-test={isShown ? `pad-tab-${label.toLowerCase()}` : undefined}
                        aria-current={isShown && idx === frontIdx ? 'page' : undefined}
                        aria-hidden={!isShown}
                        tabIndex={isShown ? 0 : -1}
                        title={`First page of ${label}`}
                        className={`top-bookmark ${isShown ? '' : 'is-hidden-slot'}`}
                        style={{ ['--tab-ink' as string]: tabVar }}
                        onClick={() => selectChapter(idx)}
                    >
                        <span className="tab-icon" aria-hidden>
                            {icon}
                        </span>
                        <span className="truncate">{label}</span>
                    </button>
                );
            })}
        </nav>
    );
}

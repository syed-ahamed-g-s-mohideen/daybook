import type { BookView } from './bookView';
import { CHAPTERS } from './chapters';
import { tabState } from '../utils/bookSpreads';

/**
 * The chapter tabs below the pad.
 * @param view - What the book is drawn from.
 * @param underClosedFront - Whether the cover covers them.
 * @param isFrontOpen - Whether the front lies open, where the bare leather between the tabs pulls the page up too.
 * @returns What it shows.
 */
export function padTabs(view: BookView, underClosedFront: boolean, isFrontOpen: boolean) {
    const { padSide, padTurnedCount, coverState, frontIdx, safeBackIdx, selectChapter, padNavRef } = view;
    const { chapterStarts, spreadNow, spreadCount } = view;
    // A closed cover lies before the first page or after the last one.
    const page = { front: 0, open: spreadNow, back: spreadCount }[coverState];
    return (
        <nav
            ref={padNavRef}
            data-peel={isFrontOpen ? 'next' : undefined}
            className={`pad-bottom-tabs ${underClosedFront ? 'pad-tabs-under-cover' : ''}`}
            aria-label="Diary section index tabs"
        >
            {CHAPTERS.map((ch, idx) => {
                // On the front a tab stands in its place until the first page of its chapter has been turned, which
                // it goes over with.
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
                        title={ch.label}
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

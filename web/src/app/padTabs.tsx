import type { BookView } from './bookView';
import { CHAPTERS } from './chapters';

/**
 * The chapter tabs below the pad.
 * @param view - What the book is drawn from.
 * @param underClosedFront - Whether the closed front cover lies over them.
 * @returns What it shows.
 */
export function padTabs(view: BookView, underClosedFront: boolean) {
    const { padSide, padTurnedCount, coverState, frontIdx, safeBackIdx, selectChapter, padNavRef } = view;
    return (
        <nav
            ref={padNavRef}
            className={`pad-bottom-tabs ${underClosedFront ? 'pad-tabs-under-cover' : ''}`}
            aria-label="Diary section index tabs"
        >
            {CHAPTERS.map((ch, idx) => {
                const onThisSide = padSide === 'front' ? idx >= padTurnedCount : idx < padTurnedCount;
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

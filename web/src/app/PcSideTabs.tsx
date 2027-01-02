import { CHAPTERS } from './chapters';
import { tabState } from '../utils/bookSpreads';

/**
 * Chapter tabs along one side.
 * @param props - The tabs and their click.
 * @param props.side - Which side of the book.
 * @param props.highlightIdx - Chapter shown as open.
 * @param props.spread - Open spread.
 * @param props.starts - First spread of each chapter.
 * @param props.onSelectTab - Goes to a chapter.
 * @returns The navigation.
 */
export function PcSideTabs({
    side,
    highlightIdx,
    spread,
    starts,
    onSelectTab,
}: {
    side: 'left' | 'right';
    highlightIdx: number;
    spread: number;
    starts: number[];
    onSelectTab: (idx: number) => void;
}) {
    const isLeft = side === 'left';
    return (
        <nav
            className={`diary-tabs-col ${isLeft ? 'diary-tabs-col-left' : 'diary-tabs-col-right'}`}
            aria-label={isLeft ? 'Turned chapter tabs' : 'Upcoming chapter tabs'}
        >
            {CHAPTERS.map((ch, idx) => {
                const tab = tabState(side, idx, highlightIdx, spread, starts);
                const { isShown: visible, isCurrent } = tab;
                const isActive = !isLeft && tab.isJoined;
                const isTopLeft = isLeft && tab.isJoined;
                const topPx = 16 + idx * 102;
                const zIdx = isLeft ? idx + 1 : CHAPTERS.length - idx;
                return (
                    <button
                        key={`${side}-${ch.to}`}
                        type="button"
                        data-tab={idx}
                        data-tab-side={side}
                        data-leaf={`tab-${idx}`}
                        data-side={side}
                        data-start={starts[idx]}
                        data-test={visible ? `pc-tab-${ch.label.toLowerCase()}` : undefined}
                        aria-current={isCurrent ? 'page' : undefined}
                        aria-hidden={!visible}
                        tabIndex={visible ? 0 : -1}
                        className={`side-bookmark ${isLeft ? 'side-bookmark-left' : 'side-bookmark-right'} ${isActive ? 'active' : ''} ${isTopLeft ? 'is-top-left' : ''} ${isCurrent ? 'is-current' : ''} ${visible ? '' : 'is-hidden-slot'}`}
                        style={{
                            ['--tab-ink' as string]: ch.tabVar,
                            top: `${topPx}px`,
                            zIndex: zIdx,
                        }}
                        onClick={() => onSelectTab(idx)}
                    >
                        <span className="tab-icon" aria-hidden>
                            {ch.icon}
                        </span>
                        <span>{ch.label}</span>
                    </button>
                );
            })}
        </nav>
    );
}

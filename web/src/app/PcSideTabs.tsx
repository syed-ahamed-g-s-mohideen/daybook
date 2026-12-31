import { CHAPTERS } from './chapters';

/**
 * Renders the PC vertical chapter bookmark tabs along the left or right outer margin.
 * @param props - Side, active chapter index, and click handler.
 * @param props.side - Which side of the book.
 * @param props.highlightIdx - Chapter shown as open.
 * @param props.onSelectTab - Goes to a chapter.
 * @returns Accessible navigation column of 5 die-cut chapter tabs.
 */
export function PcSideTabs({
    side,
    highlightIdx,
    onSelectTab,
}: {
    side: 'left' | 'right';
    highlightIdx: number;
    onSelectTab: (idx: number) => void;
}) {
    const isLeft = side === 'left';
    return (
        <nav
            className={`diary-tabs-col ${isLeft ? 'diary-tabs-col-left' : 'diary-tabs-col-right'}`}
            aria-label={isLeft ? 'Turned chapter tabs' : 'Upcoming chapter tabs'}
        >
            {CHAPTERS.map((ch, idx) => {
                const visible = isLeft ? idx < highlightIdx : idx >= highlightIdx;
                const isActive = !isLeft && idx === highlightIdx;
                const isTopLeft = isLeft && idx === highlightIdx - 1;
                const topPx = 16 + idx * 105;
                const zIdx = isLeft ? idx + 1 : CHAPTERS.length - idx;
                return (
                    <button
                        key={`${side}-${ch.to}`}
                        type="button"
                        data-tab={idx}
                        data-tab-side={side}
                        data-test={visible ? `pc-tab-${ch.label.toLowerCase()}` : undefined}
                        aria-current={isActive ? 'page' : undefined}
                        aria-hidden={!visible}
                        tabIndex={visible ? 0 : -1}
                        className={`side-bookmark ${isLeft ? 'side-bookmark-left' : 'side-bookmark-right'} ${isActive ? 'active' : ''} ${isTopLeft ? 'is-top-left' : ''} ${visible ? '' : 'is-hidden-slot'}`}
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

import { ADDRESSED, CHAPTERS } from './chapters';
import { tabState } from '../utils/bookSpreads';

/**
 * Where across the page each chapter's row of part tabs begins, so that the rows lie over each other and still show.
 */
const NUDGE = { today: 0, moneyPage: 16 };

/**
 * Distance from one part tab to the next.
 */
const SLOT = 92;

/**
 * Index tabs at the foot of one side, one for each part of the chapters that have parts. As with the chapter tabs,
 * a part's tab stands on the right until its first page has been turned. Only the open chapter's tabs are named;
 * the others show as stubs.
 * @param props - The tabs and their click.
 * @param props.side - Which side of the book.
 * @param props.openIdx - Chapter shown as open.
 * @param props.subPages - The part that each chapter is open at.
 * @param props.spread - Open spread.
 * @param props.starts - First spread of each part, by chapter.
 * @param props.onSelect - Turns to a spread.
 * @returns The navigation.
 */
export function PcFootTabs({
    side,
    openIdx,
    subPages,
    spread,
    starts,
    onSelect,
}: {
    side: 'left' | 'right';
    openIdx: number;
    subPages: Record<'today' | 'moneyPage', number>;
    spread: number;
    starts: Record<'today' | 'moneyPage', number[]>;
    onSelect: (spread: number) => void;
}) {
    return (
        <nav
            className={`section-tabs-foot section-tabs-foot-${side}`}
            aria-label={side === 'left' ? 'Turned parts' : 'Upcoming parts'}
        >
            {Object.entries(ADDRESSED).flatMap(([idx, { key, pages }]) => {
                const chapter = CHAPTERS[Number(idx)];
                const isOpen = Number(idx) === openIdx;
                return pages.map(({ tab }, part) => {
                    const open = isOpen ? subPages[key] : -1;
                    const { isShown, isCurrent } = tabState(side, part, open, spread, starts[key]);
                    const name = isOpen ? tab : `${chapter.label}: ${tab}`;
                    const hook = isOpen ? 'section' : `stub-${key}`;
                    return (
                        <button
                            key={`${key}-${tab}`}
                            type="button"
                            data-leaf={`foot-${key}-${part}`}
                            data-side={side}
                            data-start={starts[key][part]}
                            data-test={isShown ? `${hook}-${tab.toLowerCase()}` : undefined}
                            aria-current={isCurrent ? 'page' : undefined}
                            aria-hidden={!isShown}
                            aria-label={isOpen ? undefined : name}
                            title={name}
                            tabIndex={isShown ? 0 : -1}
                            className={`section-tab ${isOpen ? '' : 'is-stub'} ${isShown ? '' : 'is-hidden-slot'}`}
                            style={{ ['--tab-ink' as string]: chapter.tabVar, left: `${part * SLOT + NUDGE[key]}px` }}
                            onClick={() => onSelect(starts[key][part])}
                        >
                            {isOpen ? tab : null}
                        </button>
                    );
                });
            })}
        </nav>
    );
}

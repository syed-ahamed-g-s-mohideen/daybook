import { MONEY_PAGES, type SubPageKey, TODAY_PAGES } from './types';

/**
 * The chapters that have named parts.
 */
const CHAPTER_PARTS = {
    today: { name: 'Today', ink: 'var(--tab-0)', pages: TODAY_PAGES },
    moneyPage: { name: 'Money', ink: 'var(--tab-4)', pages: MONEY_PAGES },
};

/**
 * The parts of a chapter, each named on a tab that turns to it.
 * @param props - Which chapter, and where it is open.
 * @param props.pageKey - The chapter.
 * @param props.current - Part shown, from 0.
 * @param props.onSubPageTurn - Turns by so many parts.
 * @returns The tabs.
 */
export function SectionTabs({
    pageKey,
    current,
    onSubPageTurn,
}: {
    pageKey: keyof typeof CHAPTER_PARTS;
    current: number;
    onSubPageTurn: (key: SubPageKey, delta: number) => void;
}) {
    const { name, ink, pages } = CHAPTER_PARTS[pageKey];
    return (
        <nav
            data-test={`sections-${pageKey}`}
            aria-label={`Parts of ${name}`}
            className="section-tabs"
            style={{ ['--tab-ink' as string]: ink }}
        >
            {pages.map(({ tab }, index) => (
                <button
                    key={tab}
                    type="button"
                    data-test={`section-${tab.toLowerCase()}`}
                    data-part={`${pageKey}-${index}`}
                    aria-current={index === current ? 'page' : undefined}
                    className="section-tab"
                    onClick={() => onSubPageTurn(pageKey, index - current)}
                >
                    {tab}
                </button>
            ))}
        </nav>
    );
}

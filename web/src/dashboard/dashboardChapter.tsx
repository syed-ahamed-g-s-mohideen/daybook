import { type Chapter, type Spread, laterSpread } from '../book/chapter';
import { accountsCard } from './accountsCard';
import { categoriesCard } from './categoriesCard';
import { dashboardFigures } from './figures';
import { dashboardFilters } from './dashboardFilters';
import { dashboardStats } from './dashboardStats';
import { topExpensesCard } from './topExpensesCard';
import { trendCard } from './trendCard';
import { yearlySummaryCard } from './yearlySummaryCard';

/**
 * Draws the Dashboard: accounts and figures beside the spending.
 * @param chapter - The book and what the pages need of it.
 * @returns What it shows.
 */
export function dashboardChapter(chapter: Chapter): Spread {
    const { openDate, setOpenDate } = chapter;
    const figures = dashboardFigures(chapter);
    const { isTablet } = figures;
    // A page of the notebook cannot hold a long list of accounts and the trend, which then follows the last account.
    const isTrendLater =
        chapter.mode !== 'pc' && chapter.sheet.totals.accounts > (chapter.sheet.first.accounts?.to ?? 0);
    const later = laterSpread(chapter, 'Dashboard', null, (page) =>
        page.key === 'accounts' ? (
            <>
                {accountsCard(chapter, page)}
                {chapter.mode !== 'pc' && page.to === chapter.sheet.totals.accounts && trendCard(chapter, figures)}
            </>
        ) : (
            categoriesCard(chapter, figures, page)
        ),
    );
    if (later) return later;

    return {
        left: (
            <div
                onClick={() => {
                    if (openDate) setOpenDate(null);
                }}
            >
                {dashboardFilters(chapter, figures)}
                {dashboardStats(chapter, figures)}

                <div className={isTablet ? 'grid grid-cols-2 items-stretch gap-2.5' : 'space-y-2'}>
                    {accountsCard(chapter)}
                    {!isTrendLater && trendCard(chapter, figures)}
                </div>
            </div>
        ),
        right: (
            <div>
                <div className={isTablet ? 'mb-2.5 grid grid-cols-2 items-stretch gap-2.5' : 'mb-2.5 space-y-2.5'}>
                    {categoriesCard(chapter, figures)}
                    {topExpensesCard(chapter, figures)}
                </div>
                {yearlySummaryCard(chapter, figures)}
            </div>
        ),
    };
}

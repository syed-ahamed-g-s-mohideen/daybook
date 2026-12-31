import type { Chapter, Spread } from '../book/chapter';
import type { ReactNode } from 'react';
import { accountTiles } from './accountTiles';
import { ledgerCard } from './ledgerCard';
import { ledgerFigures } from './ledgerFigures';
import { ledgerFilters } from './ledgerFilters';
import { monthBar } from './monthBar';
import { monthTotals } from './monthTotals';

/**
 * Draws the first page of Money: accounts, filters and the ledger.
 * @param chapter - The book and what the pages need of it.
 * @param moneyPager - Turns to the other pages of Money.
 * @param newRecurring - The button for a new recurring payment.
 * @returns What it shows.
 */
export function ledgerPages(chapter: Chapter, moneyPager: ReactNode, newRecurring: ReactNode): Spread {
    const { openMoneyDd, setOpenMoneyDd, onOpenModal } = chapter;
    const figures = ledgerFigures(chapter);
    const { isTabletMoney } = figures;

    return {
        left: (
            <div
                onClick={() => {
                    if (openMoneyDd) setOpenMoneyDd(null);
                }}
            >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-2">
                        <h3 className="font-serif text-base font-bold">Accounts &amp; Month</h3>
                        {moneyPager}
                    </div>
                    <div className="flex items-center gap-1.5">
                        {newRecurring}
                        <button
                            type="button"
                            data-test="money-new-tx"
                            className="cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold text-white shadow-xs"
                            style={{ background: 'var(--accent-btn)' }}
                            onClick={() => onOpenModal({ type: 'tx' })}
                        >
                            + Transaction
                        </button>
                    </div>
                </div>

                {monthBar(chapter)}

                <div className="space-y-2">
                    <div className={isTabletMoney ? 'grid grid-cols-2 items-stretch gap-2' : 'space-y-2'}>
                        {ledgerFilters(chapter, figures)}
                        {accountTiles(chapter)}
                    </div>

                    {monthTotals(chapter, figures)}
                </div>
            </div>
        ),
        right: ledgerCard(chapter, figures),
    };
}

import { type Chapter, type Spread, laterSpread } from '../book/chapter';
import type { ListPage } from '../utils/bookSpreads';
import { accountTiles } from './accountTiles';
import { ledgerCard } from './ledgerCard';
import { ledgerFigures } from './ledgerFigures';
import { InlinePager } from '../book/InlinePager';
import { SectionTabs } from '../book/SectionTabs';
import { MONEY_PAGES } from '../book/types';
import { accountPages } from './accountPages';
import { ledgerPages } from './ledgerPages';
import { monthPages } from './monthPages';
import { recurringPages } from './recurringPages';

/**
 * Draws Money: the ledger, or the Month, Recurring or Accounts page.
 * @param chapter - The book and what the pages need of it.
 * @returns What it shows.
 */
export function moneyChapter(chapter: Chapter): Spread {
    const { data, meta, subPages, onSubPageTurn, onOpenModal, onMarkBillPaid, onSave, waitFor } = chapter;
    const { overviewMonth, setOverviewMonth, editingAccount, setEditingAccount, sheet, sheetCount } = chapter;
    // The open book of a computer names the parts at its foot.
    const parts =
        chapter.mode === 'pc' ? null : (
            <SectionTabs pageKey="moneyPage" current={subPages.moneyPage} onSubPageTurn={onSubPageTurn} />
        );
    const newRecurring = (
        <button
            type="button"
            data-test="money-new-bill"
            className="cursor-pointer pen-button px-2.5 py-1 text-xs font-semibold"
            onClick={() => onOpenModal({ type: 'bill' })}
        >
            + Recurring
        </button>
    );

    if (subPages.moneyPage > 0) {
        const { label } = MONEY_PAGES[subPages.moneyPage];
        const pages = {
            /**
             * The page of the month.
             * @param later - The dues of a later page.
             * @returns The page.
             */
            Month: (later?: ListPage) =>
                monthPages({
                    sheet,
                    later,
                    data,
                    month: overviewMonth,
                    waiting: waitFor('settings', 'transactions', 'recurring'),
                    onPick: setOverviewMonth,
                    onPay: onMarkBillPaid,
                }),
            /**
             * The page of the recurring rules.
             * @param later - The rules of a later page.
             * @returns The page.
             */
            Recurring: (later?: ListPage) =>
                recurringPages({
                    sheet,
                    later,
                    data,
                    meta,
                    waiting: waitFor('settings', 'transactions', 'recurring'),
                    /**
                     * Opens the form of a rule.
                     * @param rule - The rule.
                     * @returns Nothing.
                     */
                    onEdit: (rule) => onOpenModal({ type: 'bill', editing: rule }),
                    onSave,
                }),
            /**
             * The page of the accounts.
             * @param later - The accounts of a later page.
             * @returns The page.
             */
            Accounts: (later?: ListPage) =>
                accountPages({
                    sheet,
                    later,
                    data,
                    meta,
                    editing: editingAccount,
                    waiting: waitFor('settings', 'accounts'),
                    onEdit: setEditingAccount,
                    onSave,
                }),
        }[label]!;
        const later = laterSpread(chapter, label, parts, (page) => pages(page).left);
        if (later) return later;
        const spread = pages();

        return {
            left: (
                <>
                    <div className="mb-2.5 flex shrink-0 flex-wrap items-center justify-between gap-2">
                        <h2 className="truncate font-serif text-base font-bold tracking-tight">{label}</h2>
                        <div className="flex flex-wrap items-center gap-1.5">
                            {label === 'Recurring' && newRecurring}
                            {parts}
                        </div>
                    </div>
                    {spread.left}
                </>
            ),
            right: spread.right,
        };
    }

    const later = laterSpread(
        chapter,
        sheet.left?.key === 'tiles' ? 'Money' : 'Ledger',
        <InlinePager
            pageKey="money"
            safePage={sheet.page}
            pages={sheetCount}
            label="ledger page"
            onSubPageTurn={onSubPageTurn}
        />,
        (page) =>
            page.key === 'tiles' ? accountTiles(chapter, page) : ledgerCard(chapter, ledgerFigures(chapter), page),
    );
    return later ?? ledgerPages(chapter, parts, newRecurring);
}

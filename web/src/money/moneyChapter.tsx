import type { Chapter, Spread } from '../book/chapter';
import { InlinePager } from '../book/InlinePager';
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
    const { overviewMonth, setOverviewMonth, editingAccount, setEditingAccount } = chapter;
    const moneyPager = (
        <InlinePager
            pageKey="moneyPage"
            safePage={subPages.moneyPage}
            pages={MONEY_PAGES.length}
            label="page of Money"
            onSubPageTurn={onSubPageTurn}
        />
    );
    const newRecurring = (
        <button
            type="button"
            data-test="money-new-bill"
            className="cursor-pointer rounded-lg border border-[var(--paper-border)] bg-[var(--paper-card)] px-2.5 py-1 text-xs font-semibold"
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
             * @returns The page.
             */
            Month: () =>
                monthPages({
                    data,
                    month: overviewMonth,
                    waiting: waitFor('settings', 'transactions', 'recurring'),
                    onPick: setOverviewMonth,
                    onPay: onMarkBillPaid,
                }),
            /**
             * The page of the recurring rules.
             * @returns The page.
             */
            Recurring: () =>
                recurringPages({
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
             * @returns The page.
             */
            Accounts: () =>
                accountPages({
                    data,
                    meta,
                    editing: editingAccount,
                    waiting: waitFor('settings', 'accounts'),
                    onEdit: setEditingAccount,
                    onSave,
                }),
        }[label]!();

        return {
            left: (
                <>
                    <div className="mb-2.5 flex shrink-0 items-center justify-between gap-2">
                        <h2 className="truncate font-serif text-base font-bold tracking-tight">{label}</h2>
                        <div className="flex shrink-0 items-center gap-1.5">
                            {label === 'Recurring' && newRecurring}
                            {moneyPager}
                        </div>
                    </div>
                    {pages.left}
                </>
            ),
            right: pages.right,
        };
    }

    return ledgerPages(chapter, moneyPager, newRecurring);
}

import modalPage from '../modalPage/modalPage';
import type { EntryOptions, TransactionForm } from '../../../../tests/forms';
import selectors from './selectors';

type EntryOrigin = EntryOptions & { from?: 'money' | 'today' };
type LedgerControls = {
    reset?: boolean;
    menu?: 'type' | 'category';
    clickOutside?: boolean;
    month?: 'prev' | 'next' | 'current' | 'all';
    type?: 'all' | 'expense' | 'income' | 'transfer';
    category?: string;
    page?: 'prev' | 'next';
};

type LedgerExpectations = {
    month?: string;
    count?: number;
    text?: string | string[];
    summary?: string | string[];
    pager?: string;
    resetVisible?: boolean;
    typeMenuOpen?: boolean;
    categoryMenuOpen?: boolean;
};

type EntryExpectations = {
    amount?: string;
    date?: string;
    account?: string;
    toAccount?: string;
    category?: string;
};

/**
 * The money ledger: switch months, filter entries, edit or delete transactions, and browse pages.
 */
class TransactionsPage {
    /**
     * Records money that was spent, received or moved.
     * @param config - The entry, as ModalPage.configureTransaction takes it.
     * @param options - Where to start and how to finish.
     * @param options.from - Page whose button opens the form.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example transactionsPage.addTransaction({ amount: '125', category: 'food' });
     */
    addTransaction(config: TransactionForm, { from = 'money', submit = {} }: EntryOrigin = {}) {
        cy.get(from === 'today' ? selectors.newTxFromToday : selectors.newTx).click();
        modalPage.configureTransaction(config);
        if (submit) modalPage.submit(submit);
    }

    /**
     * Opens the edit dialog of an entry of the ledger.
     * @param title - Its note, or the name of its category when it has none.
     */
    openEntry(title: string) {
        cy.get(selectors.editEntry(title)).click();
        modalPage.checkDialog({ heading: 'Edit Transaction' });
    }

    /**
     * Opens an entry of the ledger and changes it.
     * @param title - Note of the entry, or its category when it has none.
     * @param config - What to change.
     * @param options - How to finish.
     * @param options.submit - How to save, or false to leave the dialog open.
     * @example transactionsPage.editTransaction('Lunch', { amount: '130' });
     */
    editTransaction(title: string, config: TransactionForm, { submit = {} }: EntryOptions = {}) {
        this.openEntry(title);
        modalPage.configureTransaction(config);
        if (submit) modalPage.submit(submit);
    }

    /**
     * Deletes an entry of the ledger and waits until it is gone.
     * @param title - Its note, or the name of its category when it has none.
     */
    deleteTransaction(title: string) {
        cy.get(selectors.deleteEntry(title)).click();
        cy.get(selectors.deleteEntry(title)).should('not.exist');
    }

    /**
     * Moves the ledger through its months and pages and narrows it.
     * @param controls - What to press. A control that is left out is not touched.
     * @param controls.reset - Puts both filters back to "All".
     * @param controls.month - Month arrow, or the button for all months or the current one.
     * @param controls.type - Type to show.
     * @param controls.category - Category to show.
     * @param controls.page - Arrow of the pages of the list.
     * @param controls.menu - Presses the button of a filter, which opens its list or closes it.
     * @param controls.clickOutside - Clicks beside the filters, which closes an open list.
     * @example transactionsPage.configureLedger({ type: 'expense' });
     */
    configureLedger({ reset, month, type, category, page, menu, clickOutside }: LedgerControls) {
        if (reset) {
            cy.get(selectors.filterReset).click();
            cy.get(selectors.filterReset).should('not.exist');
        }
        if (month !== undefined) cy.get(selectors.month[month]).click();
        if (type !== undefined) {
            cy.get(selectors.filterType).click();
            cy.get(selectors.optType(type)).click();
            cy.get(selectors.menuType).should('not.exist');
        }
        if (category !== undefined) {
            cy.get(selectors.filterCategory).click();
            cy.get(selectors.optCategory(category)).click();
            cy.get(selectors.menuCategory).should('not.exist');
        }
        if (page !== undefined) cy.get(page === 'prev' ? selectors.prevPage : selectors.nextPage).click();
        if (menu !== undefined) cy.get(menu === 'type' ? selectors.filterType : selectors.filterCategory).click();
        if (clickOutside) cy.get(selectors.monthLabel).click();
    }

    /**
     * Checks the month heading, row count, visible text, summary totals, pager, and filter state.
     * @param expected - Only what is given is checked.
     * @param expected.month - Month heading.
     * @param expected.count - Rows on the page.
     * @param expected.text - Text to find in the ledger.
     * @param expected.summary - Totals to find beside it.
     * @param expected.pager - Text of the pager.
     * @param expected.resetVisible - Whether the filters can be cleared.
     * @param expected.typeMenuOpen - Whether the list of types is open.
     * @param expected.categoryMenuOpen - Whether the list of categories is open.
     * @example transactionsPage.checkLedger({ month: 'January 2026', count: 2 });
     */
    checkLedger({
        month,
        count,
        text,
        summary,
        pager,
        resetVisible,
        typeMenuOpen,
        categoryMenuOpen,
    }: LedgerExpectations) {
        if (month !== undefined) cy.get(selectors.monthLabel).should('have.text', month);
        if (count !== undefined) cy.get(selectors.ledgerRow).should('have.length', count);
        if (text !== undefined) {
            const items = Array.isArray(text) ? text : [text];
            items.forEach((item) => cy.get(selectors.ledgerCard).should('contain.text', item));
        }
        if (summary !== undefined) {
            const items = Array.isArray(summary) ? summary : [summary];
            items.forEach((item) => cy.get(selectors.summaryPane).should('contain.text', item));
        }
        if (pager !== undefined) cy.get(selectors.pager).should('contain.text', pager);
        if (resetVisible !== undefined) cy.get(selectors.filterReset).should(resetVisible ? 'be.visible' : 'not.exist');
        if (typeMenuOpen !== undefined) cy.get(selectors.menuType).should(typeMenuOpen ? 'be.visible' : 'not.exist');
        if (categoryMenuOpen !== undefined) {
            cy.get(selectors.menuCategory).should(categoryMenuOpen ? 'be.visible' : 'not.exist');
        }
    }

    /**
     * Checks one entry of the ledger, so that an amount or account of another row cannot pass for it.
     * @param title - Its note, or the name of its category when it has none.
     * @param expected - Only what is given is checked.
     * @param expected.amount - Amount with its sign, such as "-₹350.50".
     * @param expected.date - Day as YYYY-MM-DD. Given together with the account.
     * @param expected.account - Account it was paid from or into.
     * @param expected.toAccount - Account a transfer went to.
     * @param expected.category - Name of its category.
     * @throws {Error} When only one of date and account is given.
     * @example transactionsPage.checkTransaction('ATM', { date: TODAY, account: 'Bank', toAccount: 'Cash' });
     */
    checkTransaction(title: string, { amount, date, account, toAccount, category }: EntryExpectations) {
        if ((date === undefined) !== (account === undefined)) throw new Error('Give date and account together');

        /**
         * Finds the row of the entry anew.
         * @returns The row.
         */
        const row = () => cy.get(selectors.editEntry(title)).parents(selectors.ledgerRow);

        row().find(selectors.entryTitle).should('have.text', title);
        if (amount !== undefined) row().find(selectors.entryAmount).should('have.text', amount);
        if (date !== undefined) {
            const accounts = toAccount === undefined ? account : `${account} → ${toAccount}`;
            row().find(selectors.entryDetail).should('have.text', `${date} · ${accounts}`);
        }
        if (category !== undefined) row().find(selectors.entryCategory).should('contain.text', category);
    }
}

export default new TransactionsPage();

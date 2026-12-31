import selectors from './selectors';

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

/** The money ledger: switch months, filter entries, edit or delete transactions, and browse pages. */
class TransactionsPage {
    /** Opens the Money page. */
    open() {
        cy.visit('/#/money');
    }

    /**
     * Opens the dialog to add a transaction or recurring payment from Money.
     * @param kind - "tx" for a transaction, "bill" for a recurring payment.
     */
    openModal(kind: 'tx' | 'bill') {
        cy.get(kind === 'tx' ? selectors.newTx : selectors.newBill).click();
    }

    /**
     * Moves the ledger view to the previous, next, current, or all months.
     * @param target - Month to show.
     */
    switchMonth(target: 'prev' | 'next' | 'current' | 'all') {
        const map = {
            prev: selectors.monthPrev,
            next: selectors.monthNext,
            current: selectors.monthCurrent,
            all: selectors.monthAll,
        };
        cy.get(map[target]).click();
    }

    /**
     * Filters the ledger by transaction type, category, or both.
     * @param choice - Type, category or both. A filter that is left out stays as it is.
     */
    filter({ type, category }: { type?: 'all' | 'expense' | 'income' | 'transfer'; category?: string }) {
        if (type !== undefined) {
            cy.get(selectors.filterType).click();
            cy.get(selectors.optType(type)).click();
        }
        if (category !== undefined) {
            cy.get(selectors.filterCategory).click();
            cy.get(selectors.optCategory(category)).click();
        }
    }

    /** Toggles the transaction type filter menu. */
    toggleTypeMenu() {
        cy.get(selectors.filterType).click();
    }

    /** Toggles the category filter menu. */
    toggleCategoryMenu() {
        cy.get(selectors.filterCategory).click();
    }

    /** Clicks outside the open filter menu to dismiss it. */
    clickOutsideFilterMenu() {
        cy.get(selectors.monthLabel).click();
    }

    /** Clears all active ledger filters. */
    resetFilters() {
        cy.get(selectors.filterReset).click();
    }

    /**
     * Opens the edit dialog for a transaction.
     * @param id - Id of the transaction.
     */
    edit(id: string) {
        cy.get(selectors.editTx(id)).click();
    }

    /**
     * Deletes a transaction from the ledger.
     * @param id - Id of the transaction.
     */
    delete(id: string) {
        cy.get(selectors.delTx(id)).click();
    }

    /**
     * Moves to the previous or next page of ledger entries.
     * @param dir - Direction to turn.
     */
    turnPage(dir: 'prev' | 'next') {
        cy.get(dir === 'prev' ? selectors.prevPage : selectors.nextPage).click();
    }

    /**
     * Checks the month heading, row count, visible text, summary totals, pager, and filter state.
     * @param expected - Month, rows, text, totals, pager and filter state. Only what is given is checked.
     */
    verifyLedger({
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
}

export default new TransactionsPage();

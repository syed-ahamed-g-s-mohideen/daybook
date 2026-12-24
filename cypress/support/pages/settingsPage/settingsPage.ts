import selectors from './selectors';

/** The Settings page. */
class SettingsPage {
    /** Opens the page. */
    open() {
        cy.visit('/#/settings');
        cy.get(selectors.title).should('have.text', 'Settings');
    }

    /**
     * Picks the currency amounts are shown in.
     * @param currency - Currency code.
     */
    chooseCurrency(currency: string) {
        cy.get(selectors.currency).select(currency);
    }

    /** Replaces everything with the sample data. */
    loadSample() {
        cy.contains(selectors.dataButton, 'Replace with sample data').click();
    }

    /**
     * Presses "Delete everything" and answers the browser's question. Call once per test.
     * @param isConfirmed - Whether to say yes.
     */
    deleteEverything(isConfirmed: boolean) {
        const answer = cy.stub().returns(isConfirmed);

        cy.on('window:confirm', answer);
        cy.contains(selectors.dataButton, 'Delete everything').click();
        cy.wrap(answer).should('have.been.calledOnceWith', 'Delete everything you have added?');
    }

    /**
     * Verifies the chosen currency.
     * @param currency - Currency code.
     */
    verifyCurrency(currency: string) {
        cy.get(selectors.currency).should('have.value', currency);
    }

    /**
     * Verifies the message about what was just done. An empty one means nothing to say.
     * @param message - Expected message.
     */
    verifyStatus(message: string) {
        cy.get(selectors.status).should('have.text', message);
    }

    /**
     * Verifies the failure shown under the heading.
     * @param message - Expected message.
     */
    verifyError(message: string) {
        cy.get(selectors.error).should('have.text', message);
    }
}

export default new SettingsPage();

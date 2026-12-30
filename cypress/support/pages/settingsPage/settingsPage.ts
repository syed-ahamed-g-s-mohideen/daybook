import selectors from './selectors';

/** The Settings page. */
class SettingsPage {
    open() {
        cy.visit('/#/settings');
        cy.get(selectors.title).should('have.text', 'Settings');
    }

    chooseCurrency(currency: string) {
        cy.get(selectors.currency).select(currency);
    }

    loadSample(isConfirmed: boolean) {
        this.answer(selectors.sampleData, 'Replace everything you have added with sample data?', isConfirmed);
    }

    deleteEverything(isConfirmed: boolean) {
        this.answer(selectors.deleteAll, 'Delete everything you have added?', isConfirmed);
    }

    /**
     * Presses a button and answers the browser's question. Call once per test: the first answer stays.
     * @param button - Selector of the button.
     * @param question - What the browser must ask.
     * @param isConfirmed - Whether to say yes.
     */
    private answer(button: string, question: string, isConfirmed: boolean) {
        const answer = cy.stub().returns(isConfirmed);

        cy.on('window:confirm', answer);
        cy.get(button).click();
        cy.wrap(answer).should('have.been.calledOnceWith', question);
    }

    verifyCurrency(currency: string) {
        cy.get(selectors.currency).should('have.value', currency);
    }

    /**
     * Verifies the currency field explains that amounts are not converted.
     */
    verifyCurrencyNote() {
        cy.get(selectors.currencyLabel).should('contain.text', 'Currency of your amounts');
        cy.get(selectors.currency).should('have.attr', 'aria-describedby', 'currency-note');
        cy.get(selectors.currencyNote).should('have.text', 'Amounts are not converted.');
    }

    verifyStatus(message: string) {
        cy.get(selectors.status).should('have.text', message); // empty when there is nothing to say
    }

    verifyError(message: string) {
        cy.get(selectors.error).should('have.text', message);
    }
}

export default new SettingsPage();

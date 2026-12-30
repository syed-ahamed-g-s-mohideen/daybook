import selectors from './selectors';

/** The frame around every page: the main menu and the tabs of the money section. */
class AppPage {
    open() {
        cy.visit('/#/');
        cy.get(selectors.title).should('have.text', 'Today');
    }

    visit(path: string) {
        cy.visit(`/#${path}`);
    }

    goTo(name: string) {
        cy.get(selectors.menuLink(name)).click(); // lower case, such as "to-do"
    }

    openMoneyTab(name: string) {
        cy.get(selectors.moneyTab(name)).click();
    }

    /**
     * Verifies the heading and that only its menu link is marked as current.
     * @param name - Menu link name.
     * @param title - Expected heading.
     */
    verifyPage(name: string, title: string) {
        cy.get(selectors.title).should('have.text', title);
        cy.get(selectors.menuLink(name)).should('have.attr', 'aria-current', 'page');
        cy.get(selectors.currentMenuLink).should('have.length', 1);
    }

    verifyTitle(title: string) {
        cy.get(selectors.title).should('have.text', title);
    }

    verifyError(message: string) {
        cy.get(selectors.error).should('have.text', message);
    }

    verifyNoEmptyMessage() {
        cy.get(selectors.title).should('be.visible');
        cy.get(selectors.empty).should('not.exist');
    }

    verifyEmptyMessage(message: string) {
        cy.get(selectors.empty).should('contain.text', message);
    }

    verifyPageNotDrawn() {
        cy.get(selectors.nav).should('be.visible');
        cy.get(selectors.title).should('not.exist');
    }

    verifyAmountShown(amount: string) {
        cy.get(selectors.main).should('contain.text', amount);
    }

    verifyCurrencyWarning(message: string) {
        cy.get(selectors.currencyWarning).should('have.text', message);
    }

    /**
     * Verifies the heading and the current tab of the money section.
     * @param name - Tab name.
     * @param title - Expected heading.
     */
    verifyMoneyTab(name: string, title: string) {
        cy.get(selectors.title).should('have.text', title);
        cy.get(selectors.moneyTab(name)).should('have.attr', 'aria-current', 'page');
        cy.get(selectors.currentMoneyTab).should('have.length', 1);
    }
}

export default new AppPage();

import selectors from './selectors';

/** The frame around every page: the main menu and the tabs of the money section. */
class AppPage {
    /** Opens the app on its first page. */
    open() {
        cy.visit('/');
        cy.get(selectors.title).should('have.text', 'Today');
    }

    /**
     * Follows a main menu link.
     * @param name - Link name in lower case, such as "to-do".
     */
    goTo(name: string) {
        cy.get(selectors.menuLink(name)).click();
    }

    /**
     * Follows a tab of the money section.
     * @param name - Tab name in lower case.
     */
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

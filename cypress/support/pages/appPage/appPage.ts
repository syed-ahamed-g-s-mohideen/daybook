import selectors from './selectors';

export type ChapterName = 'today' | 'dashboard' | 'schedule' | 'notes' | 'money';

/** The book frame around every section: chapter tabs, covers, bookmark ribbon, and error banner. */
class AppPage {
    /** Opens the app at the closed cover or a hash route such as "/notes". */
    visit(path?: string) {
        cy.visit(path ? `/#${path}` : '/');
    }

    /** Switches to a chapter using the side tab on desktop or bottom tab on smaller screens. */
    goTo(name: ChapterName, mode: 'pc' | 'pad' = 'pc', force = false) {
        const target = mode === 'pc' ? selectors.pcTab(name) : selectors.padTab(name);
        cy.get(target).click(force ? { force: true } : undefined);
    }

    /** Clicks the closed front or back cover to open the book. */
    openCover(which: 'front' | 'back') {
        cy.get(selectors.cover(which)).find(selectors.coverBoard).click(120, 80);
    }

    /** Clicks the main action button on a closed desktop or mobile cover. */
    clickCoverAction(which: 'front' | 'back' | 'pad') {
        const target = which === 'pad' ? selectors.padCoverAction : selectors.coverAction(which);
        cy.get(target).click();
    }

    /** Closes the open desktop book toward its front or back cover. */
    closeCover(which: 'front' | 'back') {
        cy.get(selectors.closeStrip(which)).click({ force: true });
    }

    /** Turns one step backward or forward using the page corner control. */
    turnByPeel(dir: 'prev' | 'next') {
        cy.get(selectors.peel(dir)).click({ force: true });
    }

    /** Flips the smaller-screen notebook over using its left or right edge. */
    flipPad(side: 'left' | 'right') {
        cy.get(selectors.padFlip(side)).click({ force: true });
    }

    /** Brings the currently viewed page on the back of the notebook back to the front. */
    bringPadPageFront() {
        cy.get(selectors.padBringFront).click();
    }

    /** Clicks the bookmark ribbon on the closed cover or along the open spine. */
    clickRibbon(where: 'closed' | 'spine') {
        cy.get(where === 'closed' ? selectors.closedRibbon : selectors.spineRibbon).click();
    }

    /** Clicks the reset button in the header to restore sample entries. */
    clickReset() {
        cy.get(selectors.resetData).click();
    }

    /** Clicks the retry button inside the error message banner. */
    clickRetry() {
        cy.get(selectors.retryLoad).click();
    }

    /** Clicks the blank desk area outside the book to close open menus. */
    clickStageOutside() {
        cy.get(selectors.stage).click('topLeft', { force: true });
    }

    /** Checks whether the book is shown as desktop spread, tablet, or phone. */
    verifyMode(mode: 'pc' | 'tablet' | 'phone') {
        cy.get(selectors.deviceFrame).should('have.attr', 'data-mode', mode);
    }

    /** Checks that the requested chapter tab is active and its page is on screen. */
    verifyChapter(name: ChapterName, label: string, mode: 'pc' | 'pad' = 'pc') {
        const tab = mode === 'pc' ? selectors.pcTab(name) : selectors.padTab(name);
        const current = mode === 'pc' ? selectors.currentPcTab : selectors.currentPadTab;
        cy.get(tab).should('have.attr', 'aria-current', 'page');
        cy.get(current).should('have.length', 1);
        if (mode === 'pc') {
            cy.get(selectors.pcLeft).should('have.attr', 'aria-label', `${label} left page`);
        } else {
            cy.get(selectors.padLive).should('be.visible').and('contain.text', label);
        }
    }

    /** Checks whether the front or back closed cover is shown. */
    verifyCover(which: 'front' | 'back', visible = true) {
        cy.get(selectors.cover(which)).should(visible ? 'be.visible' : 'not.exist');
    }

    /** Checks whether the back-of-notebook banner is shown, optionally with its chapter label. */
    verifyPadBack(visible = true, label?: string) {
        const assertion = cy.get(selectors.padBackBanner).should(visible ? 'be.visible' : 'not.exist');
        if (visible && label) assertion.and('contain.text', label);
    }

    /** Checks whether the closed or spine bookmark ribbon is present. */
    verifyRibbon(where: 'closed' | 'spine', visible = true) {
        const target = where === 'closed' ? selectors.closedRibbon : selectors.spineRibbon;
        cy.get(target).should(visible ? (where === 'spine' ? 'be.visible' : 'exist') : 'not.exist');
    }

    /** Checks that an error banner shows the expected message, or that no error is shown. */
    verifyError(message?: string) {
        if (message) {
            cy.get(selectors.error).should('contain.text', message);
        } else {
            cy.get(selectors.error).should('not.exist');
        }
    }
}

export default new AppPage();

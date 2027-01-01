import { MOODS } from '../../../../shared/schemas';
import { optionLabel, shownDate } from '../../../../tests/format';
import { type JournalExpected, type JournalForm, verifyJournalOptions } from '../../../../tests/forms';
import selectors from './selectors';

/**
 * Checks which word is ringed.
 * @param picked - The mood, or "none".
 */
function checkMood(picked: string) {
    for (const mood of MOODS) {
        cy.get(selectors.mood(mood)).should('have.attr', 'aria-pressed', String(mood === picked));
    }
}

/**
 * Checks the dates of the earlier days in sight.
 * @param dates - Each as YYYY-MM-DD, newest first.
 */
function checkListed(dates: string[]) {
    cy.get(selectors.page).should('exist');
    cy.get('body').should(($body) => {
        const found = $body.find(selectors.entries).toArray();
        expect(found.map((row) => row.getAttribute('data-test'))).to.deep.equal(dates.map((date) => `entry-${date}`));
    });
}

/**
 * The journal: one day to write on, and the days before.
 */
class JournalPage {
    /**
     * Goes to a day and writes on it.
     * @param config - Only what is given is done, in this order.
     * @param config.open - Date of an earlier day to pick from the list.
     * @param config.days - Days to move with the arrows, back when negative.
     * @param config.today - Goes back to today.
     * @param config.mood - Word to press; a picked mood is cleared.
     * @param config.text - Words of the day.
     * @param config.leave - Takes the focus out of the writing.
     * @param config.retry - Sends again what could not be saved.
     * @example journalPage.configureJournal({ days: -1, mood: 'good', text: 'A calm day.' });
     */
    configureJournal(config: JournalForm) {
        verifyJournalOptions(config);
        const { open, days, today, mood, text, leave, retry } = config;

        if (open !== undefined) {
            cy.get(selectors.entry(open)).click();
            cy.get(selectors.date).should('have.text', shownDate(open));
        }
        if (days !== undefined) this.turnDays(days);
        if (today !== undefined) {
            cy.get(selectors.today).click();
            cy.get(selectors.today).should('be.disabled');
        }
        if (mood !== undefined) {
            cy.get(selectors.mood(mood))
                .invoke('attr', 'aria-pressed')
                .then((wasPicked) => {
                    cy.get(selectors.mood(mood)).click();
                    cy.get(selectors.mood(mood)).should('have.attr', 'aria-pressed', String(wasPicked !== 'true'));
                });
        }
        if (text !== undefined) this.write(text);
        if (leave !== undefined) {
            cy.get(selectors.text).blur();
            cy.get(selectors.text).should('not.have.focus');
        }
        if (retry !== undefined) cy.get(selectors.retry).first().click();
    }

    /**
     * Checks the day that is open and the list of earlier days.
     * @param expected - Only what is given is checked.
     * @param expected.date - Date of the day, as shown.
     * @param expected.weekday - Its heading.
     * @param expected.text - Words of the day.
     * @param expected.mood - The picked mood, or "none".
     * @param expected.status - What the page says about saving.
     * @param expected.listed - Dates of the earlier days in sight, newest first.
     * @param expected.entry - What one earlier day shows.
     * @param expected.failed - Text of a day that is not saved, or false for none.
     * @param expected.canGoForward - Whether the next day and Today can be pressed.
     * @param expected.isHeadingFocused - Whether the heading of the day has the focus.
     * @example journalPage.checkJournal({ date: '14 Jan 2026', status: 'Saved' });
     */
    checkJournal(expected: JournalExpected) {
        const { date, weekday, text, mood, status, listed, entry, failed, canGoForward, isHeadingFocused } = expected;

        if (date !== undefined) cy.get(selectors.date).should('have.text', date);
        if (weekday !== undefined) cy.get(selectors.weekday).should('have.text', weekday);
        if (text !== undefined) cy.get(selectors.text).should('have.value', text);
        if (mood !== undefined) checkMood(mood);
        if (status !== undefined) cy.get(selectors.status).should('have.text', status);
        if (listed !== undefined) checkListed(listed);
        if (entry !== undefined) this.checkEntry(entry);
        if (failed === false) cy.get(selectors.failed).should('not.exist');
        else if (failed !== undefined) cy.get(selectors.failed).should('contain.text', failed);
        if (canGoForward !== undefined) {
            const state = canGoForward ? 'be.enabled' : 'be.disabled';

            cy.get(selectors.next).should(state);
            cy.get(selectors.today).should(state);
        }
        if (isHeadingFocused !== undefined) {
            cy.get(selectors.weekday).should(isHeadingFocused ? 'have.focus' : 'not.have.focus');
        }
    }

    /**
     * Replaces the words of the day.
     * @param text - The words, or an empty string to clear them.
     */
    private write(text: string) {
        cy.get(selectors.text).clear();
        if (text) cy.get(selectors.text).type(text);
        cy.get(selectors.text).should('have.value', text);
    }

    /**
     * Presses an arrow once for each day, waiting for the date to change.
     * @param days - Days to move, back when negative.
     */
    private turnDays(days: number) {
        const arrow = days < 0 ? selectors.prev : selectors.next;

        Cypress._.times(Math.abs(days), () => {
            cy.get(selectors.date)
                .invoke('text')
                .then((before) => {
                    cy.get(arrow).click();
                    cy.get(selectors.date).should('not.have.text', before);
                });
        });
    }

    /**
     * Checks what one earlier day shows.
     * @param expected - The day.
     * @param expected.date - Its date as YYYY-MM-DD.
     * @param expected.text - Words it shows.
     * @param expected.mood - Mood it names.
     */
    private checkEntry({ date, text, mood }: NonNullable<JournalExpected['entry']>) {
        cy.get(selectors.entry(date)).should('contain.text', shownDate(date));
        if (text !== undefined) cy.get(selectors.entry(date)).should('contain.text', text);
        if (mood !== undefined) cy.get(selectors.entry(date)).should('contain.text', optionLabel(mood));
    }
}

export default new JournalPage();

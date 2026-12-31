import { BASE_URL } from '../../utils/browser';
import { verifyText, visible, waitGone } from '../../utils/element';
import { BookShell } from '../bookShell/bookShell';
import selectors from './selectors';

/**
 * The first page: today's totals.
 */
export class TodayPage extends BookShell {
    /**
     * Opens the Today page.
     */
    async open() {
        await this.driver.get(`${BASE_URL}/#/`);
        await visible(this.driver, selectors.tasksCard);
    }

    /**
     * Checks the Today page.
     * @param expected - Only what is given is checked.
     * @param expected.isEmpty - Whether the welcome banner of an empty journal is shown.
     * @param expected.spent - Amount spent this month.
     * @param expected.received - Amount received this month.
     * @example await today.checkToday({ spent: '₹0.00', received: '₹5,000.00' });
     */
    async checkToday({ isEmpty, spent, received }: { isEmpty?: boolean; spent?: string; received?: string }) {
        if (isEmpty === true) await visible(this.driver, selectors.emptyBanner);
        if (isEmpty === false) await waitGone(this.driver, selectors.emptyBanner);
        if (spent !== undefined) await verifyText(this.driver, selectors.kpiSpent, spent);
        if (received !== undefined) await verifyText(this.driver, selectors.kpiReceived, received);
    }
}

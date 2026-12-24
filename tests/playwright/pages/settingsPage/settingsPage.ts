import { expect, type Locator, type Page } from '@playwright/test';
import selectors from './selectors';

/** Currency, sample data and starting over. */
export class SettingsPage {
    readonly selectors: ReturnType<typeof selectors>;

    constructor(private readonly page: Page) {
        this.selectors = selectors(page);
    }

    open = () => this.page.goto('./#/settings');

    /**
     * @param currency - INR, USD, EUR or GBP.
     */
    async chooseCurrency(currency: string) {
        await this.selectors.currency.selectOption(currency);
        await this.verifyStatus('Currency saved');
    }

    loadSample = (confirm: boolean) => this.answer(this.selectors.sampleButton, confirm);

    deleteEverything = (confirm: boolean) => this.answer(this.selectors.deleteAllButton, confirm);

    /**
     * @param button - Button that asks first.
     * @param confirm - Whether to agree in the confirmation box.
     * @returns What the box asked.
     */
    private async answer(button: Locator, confirm: boolean) {
        let question = '';
        this.page.once('dialog', (dialog) => {
            question = dialog.message();
            void (confirm ? dialog.accept() : dialog.dismiss());
        });
        await button.click();
        return question;
    }

    async verifyStatus(message: string) {
        await expect(this.selectors.status).toHaveText(message);
    }
}

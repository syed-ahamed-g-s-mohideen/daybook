import { randomUUID } from 'node:crypto';
import { Builder, By, type WebDriver } from 'selenium-webdriver';
import { Options } from 'selenium-webdriver/chrome.js';

// The same ten journeys as in tests/playwright/compare and cypress/compare, to compare the three tools. No page objects
// and no shortcuts through the API, so that each file shows what the tool itself asks for.
const URL = process.env.BASE_URL!;
const WAIT = 10_000;
let driver: WebDriver;

/**
 * Locates an element by its test name.
 * @param name - Value of the data-test attribute.
 * @returns The locator.
 */
const css = (name: string) => By.css(`[data-test="${name}"]`);
/**
 * Locates an element by its label.
 * @param text - The aria-label.
 * @returns The locator.
 */
const label = (text: string) => By.css(`[aria-label="${text}"]`);
/**
 * Locates a named element that shows a text.
 * @param name - Value of the data-test attribute.
 * @param text - Text it must contain.
 * @returns The locator.
 */
const containing = (name: string, text: string) =>
    By.xpath(`//*[@data-test="${name}"][contains(normalize-space(.), "${text}")]`);
/**
 * Locates the tick box of a task.
 * @param title - Text of the task.
 * @returns The locator.
 */
const checkbox = (title: string) =>
    By.xpath(`//*[@data-test="task-row"][contains(normalize-space(.), "${title}")]//input[@type="checkbox"]`);

/**
 * Selenium does not wait by itself, neither for an element nor for a redraw between finding and using it.
 * @param check - What must become true.
 * @param what - Said when it never does.
 * @returns Resolves once it is true.
 */
const poll = (check: () => Promise<boolean>, what: string) =>
    driver.wait(
        () =>
            check().catch((failure: Error) => {
                if (/StaleElement|NoSuchElement|NotInteractable|ClickIntercepted/.test(failure.name)) return false;
                throw failure;
            }),
        WAIT,
        what,
    );
/**
 * Waits until an element is shown.
 * @param by - The locator.
 * @returns Resolves once it is shown.
 */
const seen = (by: By) => poll(() => driver.findElement(by).isDisplayed(), `cannot see ${by}`);
/**
 * Waits for a number of matches.
 * @param by - The locator.
 * @param wanted - How many there must be.
 * @returns Resolves once there are that many.
 */
const count = (by: By, wanted: number) =>
    poll(async () => (await driver.findElements(by)).length === wanted, `not ${wanted} times ${by}`);
/**
 * Waits until a task is ticked.
 * @param title - Text of the task.
 * @returns Resolves once it is ticked.
 */
const ticked = (title: string) =>
    poll(() => driver.findElement(checkbox(title)).isSelected(), `${title} is not ticked`);
/**
 * Clicks an element as soon as it can be clicked.
 * @param by - The locator.
 * @returns Resolves after the click.
 */
const click = (by: By) =>
    poll(async () => {
        await driver.findElement(by).click();
        return true;
    }, `cannot click ${by}`);

/**
 * Types into an empty or filled field.
 * @param by - The field.
 * @param text - What to type.
 */
async function type(by: By, text: string) {
    await seen(by);
    await driver.findElement(by).clear();
    await driver.findElement(by).sendKeys(text);
}

/**
 * Saves the open dialog and waits until it is gone.
 * @returns Resolves once it is gone.
 */
const save = () => click(css('modal-submit')).then(() => count(css('modal-submit'), 0));

/**
 * Adds a task and waits until it is listed.
 * @param title - Its title.
 */
async function addTask(title: string) {
    await click(css('open-task-modal'));
    await type(css('task-title'), title);
    await save();
    await seen(containing('task-row', title));
}

/**
 * Adds a note and waits until it is on the page.
 * @param title - Its title.
 */
async function addNote(title: string) {
    await click(css('open-note-modal'));
    await type(css('note-title'), title);
    await save();
    await seen(containing('sticky-note', title));
}

for (let round = 1; round <= Number(process.env.REPEAT ?? 1); round += 1) {
    describe(`Round ${round}`, () => {
        beforeEach(async () => {
            const options = new Options();
            options.addArguments('--headless=new', '--window-size=1280,900', '--force-prefers-reduced-motion');
            driver = await new Builder().forBrowser('chrome').setChromeOptions(options).build();
            // A cookie can only be added for the site that is open.
            await driver.get(`${URL}/api/settings`);
            await driver.manage().addCookie({ name: 'workspace', value: `compare-${randomUUID()}` });
        });

        afterEach(() => driver.quit());

        it('a task can be added', async () => {
            await driver.get(`${URL}/#/tasks`);
            await addTask('Pay the bill');
            await count(css('task-row'), 1);
        });

        it('a ticked task stays ticked', async () => {
            await driver.get(`${URL}/#/tasks`);
            await addTask('Pay the bill');
            await click(checkbox('Pay the bill'));
            await ticked('Pay the bill');
            await driver.navigate().refresh();
            await ticked('Pay the bill');
        });

        it('a task can be edited', async () => {
            await driver.get(`${URL}/#/tasks`);
            await addTask('Pay the bill');
            await click(label('Edit Pay the bill'));
            await type(css('task-title'), 'Pay the rent');
            await save();
            await seen(containing('task-row', 'Pay the rent'));
        });

        it('a task can be deleted', async () => {
            await driver.get(`${URL}/#/tasks`);
            await addTask('Pay the bill');
            await click(label('Delete Pay the bill'));
            await count(css('task-row'), 0);
        });

        it('a note can be added', async () => {
            await driver.get(`${URL}/#/notes`);
            await addNote('Recipe');
            await count(css('sticky-note'), 1);
        });

        it('a pinned note stays pinned', async () => {
            await driver.get(`${URL}/#/notes`);
            await addNote('Recipe');
            await click(label('Pin Recipe'));
            await seen(containing('pinned-notes-zone', 'Recipe'));
            await driver.navigate().refresh();
            await seen(containing('pinned-notes-zone', 'Recipe'));
        });

        it('notes can be searched', async () => {
            await driver.get(`${URL}/#/notes`);
            await addNote('Recipe');
            await addNote('Garden');
            await type(css('note-search'), 'gard');
            await count(css('sticky-note'), 1);
            await seen(containing('sticky-note', 'Garden'));
        });

        it('a checklist counts what is done', async () => {
            await driver.get(`${URL}/#/checklists`);
            await type(By.css('[data-test="checklist-form"] [name="name"]'), 'Packing');
            await click(By.css('[data-test="checklist-form"] [data-test="save"]'));
            for (const item of ['Tent', 'Torch']) {
                await type(By.css('[data-test="item-form"] [name="text"]'), item);
                await click(By.css('[data-test="item-form"] [data-test="save"]'));
                await seen(By.xpath(`//*[@data-test="checklist"]//label[contains(., "${item}")]`));
            }
            await click(By.xpath('//*[@data-test="checklist"]//label[contains(., "Tent")]'));
            await seen(containing('progress', '1 of 2 done'));
        });

        it('an event shows in the coming days', async () => {
            await driver.get(`${URL}/#/schedule`);
            await click(css('schedule-new-event'));
            await type(css('event-title'), 'Dentist');
            await save();
            await seen(containing('agenda-row', 'Dentist'));
        });

        it('an expense shows in the list', async () => {
            await driver.get(`${URL}/#/money`);
            await click(css('money-new-tx'));
            await type(css('tx-amount'), '250');
            await type(css('custom-account-name'), 'Cash');
            await type(css('tx-note'), 'Lunch');
            await save();
            await seen(containing('ledger-row', 'Lunch'));
            await seen(containing('ledger-row', '250.00'));
        });
    });
}

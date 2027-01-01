import type { Page } from '@playwright/test';
import { JournalPage } from '@pw/pages/journalPage/journalPage';
import type { Api } from '@pw/utils/api';
import { holdAnswer, holdRequest } from '@pw/utils/network';
import { TODAY } from '@pw/utils/testData';
import { expect, test } from '@pw/fixtures/test';
import { SAMPLE } from '../../sample';

const YESTERDAY = '2026-06-09';
const SAVES = '**/api/journal/*';

/**
 * Opens the journal.
 * @param page - The page.
 * @returns Its page object.
 */
const openJournal = async (page: Page) => {
    const journal = new JournalPage(page);
    await journal.visit('/journal');
    return journal;
};

/**
 * Reads the saved entries, oldest first.
 * @param api - The API of the workspace.
 * @returns The entries.
 */
const savedEntries = async (api: Api) => {
    const entries = await api.verifyCall<{ date: string; text: string }[]>('GET', '/api/journal', 200);
    return entries.sort((a, b) => a.date.localeCompare(b.date));
};

// Test Description: the words and the mood are saved without a button and are there after a reload.
test('an entry is saved as it is written', { tag: '@smoke' }, async ({ page, api }) => {
    const journal = await openJournal(page);
    await journal.checkJournal({
        date: '10 Jun 2026',
        weekday: 'Wednesday',
        text: '',
        status: '',
        canGoForward: false,
    });

    await journal.configureJournal({ mood: 'good', text: 'A calm day.\nRead outside.' });
    await journal.checkJournal({ status: 'Saved' });
    await page.reload();

    await journal.checkJournal({ text: 'A calm day.\nRead outside.', mood: 'good' });
    expect(await savedEntries(api)).toEqual([{ date: TODAY, text: 'A calm day.\nRead outside.', mood: 'good' }]);
});

// Test Description: the arrows walk back through the days, and Today comes back.
test('the arrows walk through the days', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const journal = await openJournal(page);

    await journal.configureJournal({ days: -1 });
    await journal.checkJournal({ date: '09 Jun 2026', weekday: 'Tuesday', ...SAMPLE.entry, canGoForward: true });
    await journal.configureJournal({ days: -4 });
    await journal.checkJournal({ date: '05 Jun 2026', text: '', mood: 'none' });
    await journal.configureJournal({ days: 1 });
    await journal.checkJournal({ date: '06 Jun 2026', canGoForward: true });
    await journal.configureJournal({ today: true });
    await journal.checkJournal({ date: '10 Jun 2026', text: '', canGoForward: false });
});

// Test Description: words typed just before another day is opened stay with their own day.
test('a quick change of day loses no words', { tag: '@regression' }, async ({ page, api }) => {
    const journal = await openJournal(page);

    await journal.configureJournal({ text: 'Words of today' });
    await journal.configureJournal({ days: -1, text: 'Words of yesterday' });
    await journal.configureJournal({ today: true });

    await journal.checkJournal({ text: 'Words of today', entry: { date: YESTERDAY, text: 'Words of yesterday' } });
    await expect
        .poll(() => savedEntries(api))
        .toEqual([
            { date: YESTERDAY, text: 'Words of yesterday' },
            { date: TODAY, text: 'Words of today' },
        ]);
});

// Test Description: words typed just before the chapter is left are kept.
test('turning to another chapter loses no words', { tag: '@regression' }, async ({ page, api }) => {
    const journal = await openJournal(page);

    await journal.configureJournal({ text: 'Written in a hurry' });
    await journal.goTo('Notes');
    await expect.poll(() => savedEntries(api)).toEqual([{ date: TODAY, text: 'Written in a hurry' }]);
    await journal.goTo('Journal');

    await journal.checkJournal({ text: 'Written in a hurry' });
});

// Test Description: words go to the journal they were written in, though another one is opened at once.
test('switching journals keeps each to its own words', { tag: '@regression' }, async ({ page, api, workspace }) => {
    const other = `Side ${workspace.slice(-12)}`;
    const journal = await openJournal(page);
    await journal.addProfile({ name: other });
    await journal.configureSettings({ profile: 'Personal Journal' });
    await journal.goTo('Journal');
    const held = await holdRequest(page, 'PUT', SAVES);

    await journal.configureJournal({ text: 'Only in the first', leave: true });
    await expect.poll(() => held.count).toBe(1);
    await journal.configureJournal({ text: 'Only in the first journal' }); // sent after the switch
    await journal.configureSettings({ profile: other });
    held.release();

    await journal.goTo('Journal');
    await journal.checkJournal({ text: '' });
    await expect.poll(() => savedEntries(api)).toEqual([{ date: TODAY, text: 'Only in the first journal' }]);
    await journal.configureSettings({ profile: 'Personal Journal' });
    await journal.goTo('Journal');
    await journal.checkJournal({ text: 'Only in the first journal' });
});

// Test Description: a day that cannot be saved says so on any day, and is saved on another try.
test('a failed save is shown and can be tried again', { tag: '@regression' }, async ({ page, api }) => {
    const journal = await openJournal(page);
    await page.route(SAVES, (route) => route.fulfill({ status: 500, json: { error: 'The disk is full' } }));

    await journal.configureJournal({ text: 'Keep these words' });
    await journal.checkJournal({ status: 'Not saved', failed: '10 Jun 2026 is not saved. The disk is full' });
    await journal.configureJournal({ days: -1 });
    await journal.checkJournal({ status: '', failed: '10 Jun 2026 is not saved' });
    await page.unroute(SAVES);
    await journal.configureJournal({ retry: true });

    await journal.checkJournal({ failed: false });
    await expect.poll(() => savedEntries(api)).toEqual([{ date: TODAY, text: 'Keep these words' }]);
});

// Test Description: words typed while a save is on its way are sent after it, never lost.
test('words typed during a save follow it', { tag: '@regression' }, async ({ page, api }) => {
    const journal = await openJournal(page);
    const held = await holdRequest(page, 'PUT', SAVES);

    await journal.configureJournal({ text: 'First half' });
    await expect.poll(() => held.count).toBe(1);
    await journal.configureJournal({ text: 'First half, second half', leave: true });
    await journal.checkJournal({ status: 'Saving…' });
    held.release();

    await journal.checkJournal({ status: 'Saved', text: 'First half, second half' });
    await expect.poll(() => savedEntries(api)).toEqual([{ date: TODAY, text: 'First half, second half' }]);
});

// Test Description: an answer asked for before a save does not bring the old words back.
test('a slow load does not undo a save', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample(); // a save into an empty journal loads again, which would drop the slow answer
    const journal = await openJournal(page);
    await journal.checkJournal({ entry: { date: YESTERDAY } }); // the first load is in
    const held = await holdAnswer(page, '**/api/journal');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect.poll(() => held.isHeld).toBe(true);

    await journal.configureJournal({ text: 'Newer than the load' });
    await journal.checkJournal({ status: 'Saved' });
    const answered = page.waitForResponse('**/api/journal');
    held.release();
    await (await answered).finished();

    await journal.checkJournal({ text: 'Newer than the load' });
});

// Test Description: a day with neither words nor mood has no entry.
test('an emptied day is removed', { tag: '@regression' }, async ({ page, api }) => {
    const journal = await openJournal(page);
    await journal.configureJournal({ mood: 'low', text: 'Second thoughts' });
    await journal.checkJournal({ status: 'Saved' });

    await journal.configureJournal({ mood: 'low', text: '' });

    await journal.checkJournal({ status: 'Saved', mood: 'none' });
    await expect.poll(() => savedEntries(api)).toEqual([]);
});

// Test Description: a day picked on a later page opens on the writing page with the focus on its heading.
test('an earlier day opens from the list', { tag: '@regression' }, async ({ page, api }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await api.loadSample();
    const journal = await openJournal(page);
    await journal.checkJournal({
        listed: ['2026-06-09', '2026-06-08', '2026-06-07', '2026-06-06'],
        entry: { date: YESTERDAY, ...SAMPLE.entry },
    });
    await journal.turnBook({ spreads: 1 });

    await journal.configureJournal({ open: '2026-06-02' });

    await journal.checkBook({ leftTabs: ['Today', 'Dashboard', 'Schedule', 'Notes', 'Money'] });
    await journal.checkJournal({ weekday: 'Tuesday', canGoForward: true, isHeadingFocused: true });
});

// Test Description: words typed just before everything is deleted do not come back.
test('deleting everything does not bring back words', { tag: '@regression' }, async ({ page, api }) => {
    await api.loadSample();
    const journal = await openJournal(page);
    const held = await holdRequest(page, 'PUT', SAVES);

    await journal.configureJournal({ text: 'Typed a moment before' });
    await journal.clearWorkspaceData({ answer: 'yes', journal: 'Personal Journal' });
    held.release();

    await expect.poll(() => savedEntries(api)).toEqual([]);
    await journal.checkJournal({ text: '', listed: [] });
});

// Test Description: a day being written on past midnight stays the same day until it is left.
test('writing past midnight stays on its day', { tag: '@regression' }, async ({ page, context, api }) => {
    const journal = await openJournal(page);
    await journal.configureJournal({ text: 'Late' });

    await context.clock.setFixedTime('2026-06-11T00:05:00Z');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await journal.checkJournal({ date: '10 Jun 2026', text: 'Late', canGoForward: true });
    await journal.configureJournal({ text: 'Late, and done', leave: true });
    await journal.configureJournal({ today: true });

    await journal.checkJournal({ date: '11 Jun 2026', text: '' });
    await expect.poll(() => savedEntries(api)).toEqual([{ date: TODAY, text: 'Late, and done' }]);
});

// Test Description: closing the page asks first while words are on their way, and not once they are saved.
test('the page asks before closing on unsaved words', { tag: '@regression' }, async ({ page }) => {
    const journal = await openJournal(page);
    /**
     * Announces that the page is about to close.
     * @returns Whether the page asked to stay.
     */
    const isAsked = () => page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
    await journal.configureJournal({ text: 'Not sent yet' });

    expect(await isAsked()).toBe(true);
    await journal.checkJournal({ status: 'Saved' });
    expect(await isAsked()).toBe(false);
});

// Test Description: a journal that did not load cannot be written over.
test('a journal that did not load takes no words', { tag: '@regression' }, async ({ page }) => {
    await page.route('**/api/journal', (route) => route.abort());
    const journal = await openJournal(page);

    await expect(journal.selectors.loadFailed).toBeVisible();

    await expect(journal.selectors.text).toHaveCount(0);
});

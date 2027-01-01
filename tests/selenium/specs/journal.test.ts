import { addDays } from '../../../shared/dates';
import { shownDate } from '../../format';
import { JournalPage } from '../pages/journalPage/journalPage';
import { readBrowserLocalDay } from '../utils/browser';
import { useBrowser } from '../utils/hooks';

describe('Journal', () => {
    const browser = useBrowser();

    // Test Description: write today and yesterday, keep both after a reload, open a day from the list and empty it.
    it('saves each day as it is written and opens an earlier one', async () => {
        const journal = new JournalPage(browser());
        const today = await readBrowserLocalDay(browser());
        const yesterday = addDays(today, -1);

        await journal.open();
        await journal.checkJournal({ date: shownDate(today), text: '', listed: [], canGoForward: false });
        await journal.configureJournal({ mood: 'good', text: 'A calm day.' });
        await journal.checkJournal({ status: 'Saved' });
        await journal.configureJournal({ days: -1, text: 'The day before.' });
        await journal.checkJournal({ status: 'Saved', canGoForward: true });
        await journal.configureJournal({ today: true });
        await journal.checkJournal({
            text: 'A calm day.',
            mood: 'good',
            listed: [yesterday],
            entry: { date: yesterday, text: 'The day before.' },
        });

        await browser().navigate().refresh();
        await journal.checkJournal({ text: 'A calm day.', mood: 'good', listed: [yesterday] });

        await journal.configureJournal({ open: yesterday });
        await journal.checkJournal({ text: 'The day before.', isHeadingFocused: true });
        await journal.configureJournal({ text: '' });

        await journal.checkJournal({ status: 'Saved', listed: [] });
    });
});

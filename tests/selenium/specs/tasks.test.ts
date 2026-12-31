import { localDate } from '../../../shared/dates';
import { TasksPage } from '../pages/tasksPage/tasksPage';
import { useBrowser } from '../utils/hooks';

describe('To-do page', () => {
    const browser = useBrowser();

    // Test Description: tasks added via the modal keep priority badges, move below open tasks when
    // ticked, persist across reload, and can be edited, reopened and deleted without affecting other tasks.
    it('adds, edits, ticks, reopens and deletes tasks', async () => {
        const tasks = new TasksPage(browser());
        const today = localDate(new Date()); // what the form offers
        const bill = `Pay the electricity bill Due ${today} High`;
        const plants = `Water the plants Due ${today} Low`;
        const balcony = `Water the balcony plants Due ${today} Normal`;

        await tasks.open();
        await tasks.addTask('Pay the electricity bill', 'high');
        await tasks.addTask('Water the plants', 'low');
        await tasks.verifyTasks([bill, plants]);

        await tasks.tick('Pay the electricity bill');
        await tasks.verifyDone('Pay the electricity bill', true);
        await tasks.verifyDone('Water the plants', false);
        await tasks.verifyTasks([plants, bill]);

        await browser().navigate().refresh();
        await tasks.verifyTasks([plants, bill]);
        await tasks.verifyDone('Pay the electricity bill', true);

        await tasks.editTask('Water the plants', 'Water the balcony plants', 'normal');
        await tasks.verifyTasks([balcony, bill]);

        await tasks.tick('Pay the electricity bill');
        await tasks.verifyDone('Pay the electricity bill', false);
        await tasks.deleteTask('Water the balcony plants');
        await tasks.verifyTasks([bill]);
    });
});

import { TasksPage } from '../pages/tasksPage/tasksPage';
import { useBrowser } from '../utils/hooks';

describe('Today tasks', () => {
    const browser = useBrowser();

    // Test Description: tasks added via the Today modal keep priority badges, move below open tasks when
    // ticked, persist across reload, and can be edited, reopened and deleted without affecting other tasks.
    it('adds, edits, ticks, reopens and deletes tasks', async () => {
        const tasks = new TasksPage(browser());
        const bill = 'Pay the electricity bill High';
        const plants = 'Water the plants Low';
        const balcony = 'Water the balcony plants Normal';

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

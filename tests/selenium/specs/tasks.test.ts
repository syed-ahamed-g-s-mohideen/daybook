import { TasksPage } from '../pages/tasksPage/tasksPage';
import { useBrowser } from '../utils/hooks';

describe('To-do', () => {
    const browser = useBrowser();

    // Test Description: a ticked task moves from Open to Done, stays ticked after a reload, and can be
    // reopened or deleted without touching the other task.
    it('ticks, filters, reopens and deletes tasks', async () => {
        const tasks = new TasksPage(browser());
        const bill = 'Pay the electricity bill high';
        const plants = 'Water the plants low';

        await tasks.open();
        await tasks.addTask('Pay the electricity bill', 'high');
        await tasks.addTask('Water the plants', 'low');
        await tasks.verifyTasks([bill, plants]);

        await tasks.tick('Pay the electricity bill');
        await tasks.verifyDone('Pay the electricity bill', true);
        await tasks.verifyDone('Water the plants', false);
        await tasks.filter('Open');
        await tasks.verifyTasks([plants]);
        await tasks.filter('Done');
        await tasks.verifyTasks([bill]);

        await browser().navigate().refresh();
        await tasks.verifyTasks([bill, plants]);
        await tasks.verifyDone('Pay the electricity bill', true);

        await tasks.tick('Pay the electricity bill');
        await tasks.verifyDone('Pay the electricity bill', false);
        await tasks.deleteTask('Water the plants');
        await tasks.verifyTasks([bill]);
    });
});

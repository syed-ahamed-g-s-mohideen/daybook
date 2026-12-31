import { TasksPage } from '../pages/tasksPage/tasksPage';
import { readBrowserLocalDay } from '../utils/browser';
import { useBrowser } from '../utils/hooks';

describe('To-do page', () => {
    const browser = useBrowser();

    // Test Description: tasks added via the modal keep priority badges, move below open tasks when
    // ticked, persist across reload, and can be edited, reopened and deleted without affecting other tasks.
    it('adds, edits, ticks, reopens and deletes tasks', async () => {
        const tasks = new TasksPage(browser());
        const bill = 'Pay the electricity bill';
        const plants = 'Water the plants';
        const balcony = 'Water the balcony plants';

        await tasks.open();
        const due = `Due ${await readBrowserLocalDay(browser())}`; // what the form offers
        await tasks.addTask({ title: bill, priority: 'high' });
        await tasks.addTask({ title: plants, priority: 'low' }, { submit: { times: 2 } });
        await tasks.checkTasks({ count: 2, order: [bill, plants] });
        await tasks.checkTask(bill, { done: false, priority: 'High', due });
        await tasks.checkTask(plants, { done: false, priority: 'Low', due });

        await tasks.configureTasks({ tick: [bill] });
        await tasks.checkTask(plants, { done: false });
        await tasks.checkTasks({ order: [plants, bill] });

        await browser().navigate().refresh();
        await tasks.checkTasks({ order: [plants, bill] });
        await tasks.checkTask(bill, { done: true, priority: 'High', due });

        await tasks.editTask(plants, { title: balcony, priority: 'normal' });
        await tasks.checkTasks({ order: [balcony, bill] });
        await tasks.checkTask(balcony, { done: false, priority: 'Normal', due });

        await tasks.configureTasks({ untick: [bill], remove: [balcony] });
        await tasks.checkTasks({ order: [bill] });
        await browser().navigate().refresh();
        await tasks.checkTasks({ order: [bill] });
        await tasks.checkTask(bill, { done: false, priority: 'High', due });
    });
});

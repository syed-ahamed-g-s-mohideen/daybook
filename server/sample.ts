import { addDays, addMonths } from '../shared/dates';
import { emptyData, type Data } from '../shared/schemas';
import { sampleRows } from './sampleRows';

/**
 * Made-up data that shows every part of the app.
 * @param today - Date to build around.
 * @returns The data.
 */
export function sampleData(today: string): Data {
    const month = today.slice(0, 8);
    const more = sampleRows(today);

    return {
        ...emptyData(),
        notes: [
            { id: 'n1', title: 'Ideas for the weekend', body: 'Cycle to the lake and read.', pinned: true },
            { id: 'n2', title: 'Book list', body: 'Borrow two from the library.', pinned: false },
            ...more.notes,
        ],
        todos: [
            { id: 't1', title: 'Renew the bike insurance', due: today, priority: 'high', done: false },
            { id: 't2', title: 'Call the plumber', due: addDays(today, 2), priority: 'normal', done: false },
            { id: 't3', title: 'Water the plants', priority: 'low', done: true },
            ...more.todos,
        ],
        checklists: [
            {
                id: 'c1',
                name: 'Packing',
                items: [
                    { id: 'i1', text: 'Charger', done: true },
                    { id: 'i2', text: 'Passport', done: false },
                ],
            },
            ...more.checklists,
        ],
        events: [
            { id: 'e1', title: 'Team stand-up', start: today, time: '09:30', repeat: 'daily' },
            { id: 'e2', title: 'Dentist', start: addDays(today, 3), time: '17:00', repeat: 'none' },
            ...more.events,
        ],
        accounts: [
            { id: 'a1', name: 'Bank', type: 'bank', opening: 5_000_000 },
            { id: 'a2', name: 'Cash', type: 'cash', opening: 200_000 },
            ...more.accounts,
        ],
        transactions: [
            {
                id: 'x1',
                date: `${month}01`,
                kind: 'income',
                amount: 6_000_000,
                accountId: 'a1',
                category: 'salary',
                note: 'Salary',
            },
            {
                id: 'x2',
                date: today,
                kind: 'expense',
                amount: 45_000,
                accountId: 'a2',
                category: 'food',
                note: 'Lunch',
            },
            {
                id: 'x3',
                date: today,
                kind: 'expense',
                amount: 230_000,
                accountId: 'a1',
                category: 'groceries',
                note: 'Weekly shop',
            },
            {
                id: 'x4',
                date: addMonths(`${month}05`, -2),
                kind: 'expense',
                amount: 1_500_000,
                accountId: 'a1',
                category: 'rent',
                note: 'Rent',
                recurringId: 'r1',
                due: addMonths(`${month}05`, -2),
            },
            {
                id: 'x5',
                date: addMonths(`${month}05`, -1),
                kind: 'expense',
                amount: 1_500_000,
                accountId: 'a1',
                category: 'rent',
                note: 'Rent',
                recurringId: 'r1',
                due: addMonths(`${month}05`, -1),
            },
            ...more.transactions,
        ],
        recurring: [
            {
                id: 'r1',
                name: 'Rent',
                kind: 'expense',
                amount: 1_500_000,
                accountId: 'a1',
                category: 'rent',
                every: 'monthly',
                start: addMonths(`${month}05`, -2),
            },
            {
                id: 'r2',
                name: 'Music',
                kind: 'expense',
                amount: 119_900,
                accountId: 'a1',
                category: 'entertainment',
                every: 'yearly',
                start: addDays(today, 6),
            },
            ...more.recurring,
        ],
        journal: more.journal,
    };
}

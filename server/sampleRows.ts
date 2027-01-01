import { addDays } from '../shared/dates';
import type { Data } from '../shared/schemas';

// Rows that fill each section past one page. A number is a count of days from today.
const PINNED = [
    ['Gift ideas', 'A film camera, a good notebook, a cooking class.'],
    ['Recipes to try', 'Lemon rice, bean stew, baked aubergine.'],
    ['Garden plan', 'Basil on the sill, tomatoes by the wall.'],
    ['Home repairs', 'Kitchen tap, balcony light, loose shelf.'],
    ['Trip planning', 'Compare trains with flights before booking.'],
];
const NOTES = [
    ['Films to watch', 'Two documentaries and one old comedy.'],
    ['Podcast list', 'History on Monday, science on Friday.'],
    ['Wifi at home', 'The guest network is printed under the router.'],
    ['Running goals', 'Five kilometres without stopping by spring.'],
    ['Desk setup', 'A lamp by the window, less cable on the floor.'],
    ['Birthday plan', 'Small dinner, one cake, no speeches.'],
    ['Plant care', 'The fern likes shade, the cactus does not.'],
    ['Spare keys', 'One with the neighbour, one in the hall drawer.'],
    ['Questions for the bank', 'Ask about the card fee and the savings rate.'],
    ['Learning list', 'Sketching, basic first aid, a little Spanish.'],
    ['Weekend walks', 'River path, hill loop, old market.'],
    ['Pantry stock', 'Rice, lentils, oil, two tins of tomatoes.'],
    ['Packing tips', 'Roll the shirts, shoes at the bottom.'],
];
const OPEN_TASKS: [string, number | null][] = [
    ['Book the train tickets', 1],
    ['Return the library books', 3],
    ['Pay the parking permit', 4],
    ['Order printer ink', 5],
    ['Clean the fridge', 6],
    ['Update the address at the bank', 8],
    ['Buy a birthday card', 9],
    ['Fix the kitchen tap', 10],
    ['Schedule the boiler check', 12],
    ['Back up the photos', 14],
    ['Renew the passport', 20],
    ['Sort the winter clothes', null],
    ['Plant the herbs', null],
    ['Write to the landlord', null],
    ['Compare phone plans', null],
    ['Donate old books', null],
];
const DONE_TASKS = [
    'Cancel the old subscription',
    'Charge the bike lights',
    'Collect the parcel',
    'Change the bed sheets',
    'Send the meter reading',
    'Refill the soap bottles',
    'Sharpen the kitchen knives',
    'Empty the recycling',
    'Wipe the windows',
    'Label the boxes',
    'Descale the kettle',
    'Oil the door hinge',
    'File the warranty papers',
    'Test the smoke alarm',
];
const CHECKLISTS = [
    ['Weekly cleaning', 'Floors', 'Bathroom', 'Dusting', 'Laundry', 'Bins', 'Mirrors'],
    [
        'Groceries',
        'Rice',
        'Lentils',
        'Oats',
        'Milk',
        'Eggs',
        'Apples',
        'Onions',
        'Garlic',
        'Coffee',
        'Bread',
        'Yoghurt',
    ],
    ['Car care', 'Tyre pressure', 'Oil level', 'Wiper fluid', 'Lights'],
    ['Camping', 'Tent', 'Sleeping bag', 'Torch', 'Stove', 'Water bottle', 'First aid kit', 'Map'],
    ['Morning routine', 'Stretch', 'Water', 'Plan the day', 'Walk'],
    ['Moving day', 'Keys', 'Meter photos', 'Post forwarding', 'Kettle box', 'Tool kit'],
];
const EVENTS = [
    ['Morning run', 0, '07:00', 'weekly'],
    ['Lunch with a friend', 0, '13:00', 'none'],
    ['Pick up the parcel', 0, '16:00', 'none'],
    ['Review the budget', 0, '18:00', 'none'],
    ['Call home', 0, '20:00', 'weekly'],
    ['Piano lesson', 1, '18:30', 'weekly'],
    ['Bin collection', 2, '06:30', 'weekly'],
    ['Car service', 4, '10:00', 'none'],
    ['Parent evening', 8, '17:30', 'none'],
    ['Book club', 10, '19:00', 'monthly'],
    ['Eye test', 12, '11:15', 'none'],
    ['Flight home', 15, '05:45', 'none'],
    ['Tax paperwork', 20, '14:00', 'none'],
    ['Housewarming', 24, '19:30', 'none'],
] as const;
const ACCOUNTS = [
    ['Savings', 'savings', 2_500_000],
    ['Travel card', 'card', 300_000],
    ['Coin jar', 'cash', 300_000],
    ['Emergency fund', 'savings', 1_200_000],
    ['Gift card', 'card', 0],
    ['Holiday fund', 'savings', 0],
] as const;
const SPENDING = [
    ['Metro card', 'transport', 90_000, 0, 'a1'],
    ['Coffee beans', 'food', 38_000, 0, 'a2'],
    ['Electric bulbs', 'shopping', 26_000, 0, 'a5'],
    ['Pharmacy', 'health', 54_000, 1, 'a1'],
    ['Cinema tickets', 'entertainment', 60_000, 1, 'a4'],
    ['Water filter', 'utilities', 75_000, 2, 'a1'],
    ['Course materials', 'education', 120_000, 2, 'a1'],
    ['Taxi', 'transport', 22_000, 3, 'a2'],
    ['Weekend market', 'groceries', 64_000, 3, 'a1'],
    ['Running shoes', 'shopping', 280_000, 4, 'a4'],
    ['Dinner out', 'food', 110_000, 4, 'a4'],
    ['Train to town', 'travel', 48_000, 5, 'a1'],
    ['Haircut', 'health', 35_000, 5, 'a2'],
    ['Stationery', 'education', 18_000, 6, 'a5'],
    ['Gas refill', 'utilities', 95_000, 6, 'a1'],
    ['Board game', 'entertainment', 85_000, 7, 'a1'],
    ['Fruit stall', 'groceries', 21_000, 8, 'a5'],
    ['Museum entry', 'travel', 30_000, 9, 'a5'],
] as const;
const RULES = [
    ['Cloud storage', 'expense', 'other', 19_900, 'monthly', 2],
    ['Internet', 'expense', 'utilities', 89_900, 'monthly', 1],
    ['Electricity', 'expense', 'utilities', 145_000, 'monthly', 3],
    ['Phone', 'expense', 'utilities', 49_900, 'monthly', 5],
    ['Gym membership', 'expense', 'health', 120_000, 'monthly', 9],
    ['Water bill', 'expense', 'utilities', 38_000, 'monthly', 12],
    ['Streaming', 'expense', 'entertainment', 64_900, 'monthly', 14],
    ['Car insurance', 'expense', 'transport', 890_000, 'yearly', 30],
    ['Flat share', 'income', 'other', 750_000, 'monthly', 2],
    ['Weekend tutoring', 'income', 'other', 400_000, 'monthly', 10],
    ['Deposit interest', 'income', 'other', 210_000, 'yearly', 18],
] as const;

// Past days of the journal: days before today, mood and text.
const JOURNAL = [
    [1, 'good', 'Slept well. Cleared the inbox before lunch and walked home by the river.'],
    [2, 'okay', 'A long day of small things. The kitchen tap still drips.'],
    [3, 'great', 'Cooked the bean stew from the list. It is staying.'],
    [4, '', 'Rain all afternoon. Read two chapters by the window.'],
    [6, 'good', 'Called home. Promised to send the photos at the weekend.'],
    [7, 'low', 'Headache by evening. Went to bed early and left the dishes.'],
    [8, 'good', 'Ran four kilometres without stopping. One more to go.'],
    [10, 'okay', 'Sorted the hall drawer and found both spare keys.'],
    [11, 'great', 'Picnic on the hill. The old market had fresh figs.'],
    [13, '', 'Planted basil on the sill. Tomatoes can wait a week.'],
    [14, 'good', 'Piano went better than last time, mostly the left hand.'],
    [16, 'bad', 'Missed the bus twice and lost the morning. Tomorrow is another one.'],
    [17, 'okay', 'Filed the warranty papers. Nobody will ever thank me.'],
    [19, 'good', 'New lamp on the desk. The corner feels like a room now.'],
    [21, '', 'Quiet Sunday. Laundry, soup and an old comedy.'],
    [23, 'great', 'The trip is booked. Trains both ways.'],
    [25, 'good', 'Finished the library book the night before it was due.'],
    [27, 'okay', 'Gym was busy. Kept it short and walked the rest.'],
    [29, 'low', 'Too much screen. Put the phone in the kitchen overnight.'],
    [32, 'good', 'Dinner with friends, one cake and no speeches.'],
    [35, '', 'Cleaned the bike and oiled the chain.'],
    [38, 'great', 'First swim of the year. Cold and worth it.'],
    [41, 'okay', 'Budget review. Food is up, taxis are down.'],
    [45, 'good', 'Started this journal. One honest line a day will do.'],
] as const;

/**
 * The extra rows of the made-up data.
 * @param today - Date to build around.
 * @returns Rows of each list.
 */
export function sampleRows(today: string) {
    /**
     * A day counted from today.
     * @param days - How many days on.
     * @returns The date.
     */
    const day = (days: number) => addDays(today, days);
    /**
     * A day of this month that is not after today.
     * @param days - How many days back.
     * @returns The date.
     */
    const spentOn = (days: number) => {
        const start = `${today.slice(0, 8)}01`;
        const date = day(-days);
        return date < start ? start : date;
    };

    return {
        notes: [...PINNED, ...NOTES].map(([title, body], index) => ({
            id: `n${index + 3}`,
            title,
            body,
            pinned: index < PINNED.length,
        })),
        todos: [
            ...OPEN_TASKS.map(([title, due], index) => ({
                id: `t${index + 4}`,
                title,
                ...(due === null ? {} : { due: day(due) }),
                priority: 'normal' as const,
                done: false,
            })),
            ...DONE_TASKS.map((title, index) => ({
                id: `d${index + 1}`,
                title,
                priority: 'low' as const,
                done: true,
            })),
        ],
        checklists: CHECKLISTS.map(([name, ...items], index) => ({
            id: `c${index + 2}`,
            name,
            items: items.map((text, place) => ({ id: `c${index + 2}-${place}`, text, done: place === 0 })),
        })),
        events: EVENTS.map(([title, start, time, repeat], index) => ({
            id: `e${index + 3}`,
            title,
            start: day(start),
            time,
            repeat,
        })),
        accounts: ACCOUNTS.map(([name, type, opening], index) => ({ id: `a${index + 3}`, name, type, opening })),
        transactions: SPENDING.map(([note, category, amount, daysAgo, accountId], index) => ({
            id: `x${index + 6}`,
            date: spentOn(daysAgo),
            kind: 'expense' as const,
            amount,
            accountId,
            category,
            note,
        })),
        recurring: RULES.map(([name, kind, category, amount, every, start], index) => ({
            id: `r${index + 3}`,
            name,
            kind,
            amount,
            accountId: 'a1',
            category,
            every,
            start: day(start),
        })),
        journal: JOURNAL.map(([daysAgo, mood, text]) => ({
            date: day(-daysAgo),
            text,
            ...(mood && { mood }),
        })),
    } satisfies Partial<Data>;
}

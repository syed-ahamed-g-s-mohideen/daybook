import { z } from 'zod';
import { CURRENCIES } from './money';
import { REPEATS } from './recurrence';

export const PRIORITIES = ['low', 'normal', 'high'] as const;
export const ACCOUNT_TYPES = ['cash', 'bank', 'card', 'savings'] as const;
export const KINDS = ['expense', 'income', 'transfer'] as const;
export const EVERY = ['weekly', 'monthly', 'yearly'] as const;
export const CATEGORIES = [
    'food',
    'groceries',
    'transport',
    'rent',
    'utilities',
    'shopping',
    'health',
    'entertainment',
    'travel',
    'education',
    'salary',
    'other',
] as const;

export type BuiltInCategory = (typeof CATEGORIES)[number];
export type Category = string;

export const MOODS = ['great', 'good', 'okay', 'low', 'bad'] as const;
export type Mood = (typeof MOODS)[number];

export const category = z.string().trim().min(1).max(40);
export const date = z.iso.date();
export const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
export const year = z.string().regex(/^\d{4}$/);

const id = z.string().min(1).max(64);
const title = z.string().trim().min(1).max(120);
const amount = z.number().int().positive().max(1_000_000_000_000);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export const noteInput = z.strictObject({ title, body: z.string().max(10_000), pinned: z.boolean() });

export const todoInput = z.strictObject({
    title,
    due: date.optional(),
    priority: z.enum(PRIORITIES),
    done: z.boolean(),
});

const checklistItem = z.strictObject({ id, text: title, done: z.boolean() });

// What is sent to add one item, and to tick or untick.
export const itemInput = checklistItem.pick({ text: true });
export const tickInput = checklistItem.pick({ done: true });

export const checklistInput = z.strictObject({
    name: title,
    items: z
        .array(checklistItem)
        .max(200)
        .refine((items) => new Set(items.map((item) => item.id)).size === items.length, 'must have unique ids'),
});

export const eventInput = z.strictObject({
    title,
    start: date,
    time: time.optional(),
    repeat: z.enum(REPEATS),
    end: date.optional(),
});

export const accountInput = z.strictObject({
    name: title,
    type: z.enum(ACCOUNT_TYPES),
    opening: z.number().int().min(-1_000_000_000_000).max(1_000_000_000_000),
});

export const transactionInput = z.strictObject({
    date,
    kind: z.enum(KINDS),
    amount,
    accountId: id,
    toAccountId: id.optional(),
    category,
    note: z.string().max(200),
    // Set when the purchase pays one occurrence of a recurring payment.
    recurringId: id.optional().describe('The recurring payment that this pays, together with due'),
    due: date.optional().describe('Which due date of the recurring payment this pays. Each one can be paid once.'),
});

export const recurringInput = z.strictObject({
    name: title,
    kind: z.enum(['expense', 'income']),
    amount,
    accountId: id,
    category,
    every: z.enum(EVERY),
    start: date,
    end: date.optional(),
});

export const settingsInput = z.strictObject({ currency: z.enum(CURRENCIES) });

// One entry for each day, so the date is its key.
export const journalInput = z.strictObject({ text: z.string().max(20_000), mood: z.enum(MOODS).optional() });
export const journalEntry = journalInput.extend({ date });

export const note = noteInput.extend({ id });
export const todo = todoInput.extend({ id });
export const checklist = checklistInput.extend({ id });
export const event = eventInput.extend({ id });
export const account = accountInput.extend({ id });
export const transaction = transactionInput.extend({ id });
export const recurring = recurringInput.extend({ id });

export type Note = z.infer<typeof note>;
export type Todo = z.infer<typeof todo>;
export type Checklist = z.infer<typeof checklist>;
export type Event = z.infer<typeof event>;
export type Account = z.infer<typeof account>;
export type Transaction = z.infer<typeof transaction>;
export type Recurring = z.infer<typeof recurring>;
export type Settings = z.infer<typeof settingsInput>;
export type JournalEntry = z.infer<typeof journalEntry>;

/**
 * Everything one person has.
 */
export type Data = {
    settings: Settings;
    notes: Note[];
    todos: Todo[];
    checklists: Checklist[];
    events: Event[];
    accounts: Account[];
    transactions: Transaction[];
    recurring: Recurring[];
    journal: JournalEntry[];
};

/**
 * Makes the data that a new workspace starts with.
 * @returns A person's data before anything is added.
 */
export function emptyData(): Data {
    return {
        settings: { currency: 'INR' },
        notes: [],
        todos: [],
        checklists: [],
        events: [],
        accounts: [],
        transactions: [],
        recurring: [],
        journal: [],
    };
}

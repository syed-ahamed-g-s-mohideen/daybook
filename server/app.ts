import { randomUUID } from './id';
import { Hono, type Context } from 'hono';
import { getCookie } from 'hono/cookie';
import { z } from 'zod';
import { balance, dueBetween, monthSummary, yearSummary } from '../shared/budget';
import { addDays, daysBetween } from '../shared/dates';
import { occurrences } from '../shared/recurrence';
import * as schemas from '../shared/schemas';
import type { Data } from '../shared/schemas';
import { openApi } from './openapi';
import { sampleData } from './sample';
import type { Store } from './store';
import type { Account, Accounts } from './accounts';
import { loginInput, signupInput } from '../shared/account';
import {
    addAccount,
    cookieSessions,
    describeAccount,
    digest,
    ensureOwner,
    hashPassword,
    randomHex,
    SESSION_SECONDS,
    type Sessions,
    storageName,
} from './auth';

type Collection = 'notes' | 'todos' | 'checklists' | 'events' | 'accounts' | 'transactions' | 'recurring';

const MAX_AGENDA_DAYS = 366;

/**
 * A request that cannot be met, with the status to answer.
 */
class Refusal extends Error {
    /**
     * A request that is turned down, with the status and the reason to answer with.
     * @param status - HTTP status.
     * @param message - Reason shown to the person.
     */
    constructor(
        readonly status: 400 | 401 | 403 | 404 | 409,
        message: string,
    ) {
        super(message);
    }
}

/**
 * Validates a value, refusing with its first error.
 * @param schema - What the value must look like.
 * @param value - What was sent.
 * @returns The value, checked.
 */
function check<T>(schema: z.ZodType<T>, value: unknown): T {
    const result = schema.safeParse(value);

    if (result.success) return result.data;

    const [issue] = result.error.issues;
    throw new Refusal(400, `${issue.path.join('.') || 'body'}: ${issue.message}`);
}

/**
 * Await before reading data, or a write made meanwhile is lost.
 * @param c - The request.
 * @returns What was sent.
 */
function sentJson(c: Context) {
    return c.req.json<unknown>().catch(() => {
        throw new Refusal(400, 'body: is not JSON');
    });
}

/**
 * Refuses an entry that names an account which is not there.
 * @param data - Everything the person has.
 * @param id - The account that is named.
 * @throws {Error} A refusal with status 400.
 */
function mustHaveAccount(data: Data, id: string) {
    if (!data.accounts.some((item) => item.id === id)) throw new Refusal(400, 'accountId: no such account');
}

// Rules that need more than one field or list.
const RULES: Partial<Record<Collection, (data: Data, item: never, previous?: never) => void>> = {
    /**
     * Refuses an event that ends before it starts.
     * @param _data - Everything the person has.
     * @param item - The event to save.
     */
    events: (_data, item: schemas.Event) => {
        if (item.end && item.end < item.start) throw new Refusal(400, 'end: is before the start');
    },
    /**
     * Refuses a recurring payment without an account or with reversed dates.
     * @param data - Everything the person has.
     * @param item - The payment to save.
     */
    recurring: (data, item: schemas.Recurring) => {
        mustHaveAccount(data, item.accountId);
        if (item.end && item.end < item.start) throw new Refusal(400, 'end: is before the start');
    },
    /**
     * Refuses a transaction its account, payment or kind does not allow.
     * @param data - Everything the person has.
     * @param item - The transaction to save.
     * @param previous - The transaction as it was, when it is changed.
     */
    transactions: (data, item: schemas.Transaction & { id: string }, previous?: schemas.Transaction) => {
        mustHaveAccount(data, item.accountId);
        if (Boolean(item.recurringId) !== Boolean(item.due)) {
            throw new Refusal(
                400,
                `${item.recurringId ? 'due' : 'recurringId'}: required when paying a recurring bill`,
            );
        }
        if (item.recurringId && item.due) {
            if (item.kind === 'transfer') throw new Refusal(400, 'kind: a transfer cannot pay a recurring payment');
            const bill = data.recurring.find((entry) => entry.id === item.recurringId);
            if (bill && bill.kind !== item.kind) throw new Refusal(400, 'kind: does not match the recurring payment');

            // The amount may differ, and a payment outlives its bill.
            const unchangedBill = previous?.recurringId === item.recurringId && previous.due === item.due;
            if (!unchangedBill) {
                if (!bill) throw new Refusal(400, 'recurringId: no such recurring payment');
                const valid = occurrences({ start: bill.start, end: bill.end, repeat: bill.every }, item.due, item.due);
                if (!valid.includes(item.due)) {
                    throw new Refusal(400, 'due: is not a due date of this recurring payment');
                }
            }
            const paidAlready = data.transactions.some(
                (other) => other.id !== item.id && other.recurringId === item.recurringId && other.due === item.due,
            );
            if (paidAlready) throw new Refusal(400, 'due: is already paid');
        }
        if (item.kind !== 'transfer') {
            if (item.toAccountId) throw new Refusal(400, 'toAccountId: only a transfer has one');
            return;
        }
        if (!item.toAccountId || item.toAccountId === item.accountId) {
            throw new Refusal(400, 'toAccountId: choose a different account');
        }
        mustHaveAccount(data, item.toAccountId);
    },
};

const INPUTS = {
    notes: schemas.noteInput,
    todos: schemas.todoInput,
    checklists: schemas.checklistInput,
    events: schemas.eventInput,
    accounts: schemas.accountInput,
    transactions: schemas.transactionInput,
    recurring: schemas.recurringInput,
};

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Extracts the host of an Origin header, or an empty string.
 * @param value - Raw Origin header value.
 * @returns Host string or empty string.
 */
const originHost = (value: string) => {
    try {
        return new URL(value).host;
    } catch {
        return '';
    }
};

/**
 * Builds the API. It runs the same way on a server and inside a browser.
 * @param store - Where data is kept.
 * @param accounts - Who may sign in.
 * @param sessions - How a session travels.
 * @returns The app.
 */
export function createApp(store: Store, accounts: Accounts, sessions: Sessions = cookieSessions) {
    const app = new Hono<{ Variables: { workspace: string; account: Account } }>().basePath('/api');

    app.onError((error, c) => {
        if (error instanceof Refusal) return c.json({ error: error.message }, error.status);
        console.error(error);
        return c.json({ error: 'Something went wrong' }, 500);
    });

    app.use(async (c, next) => {
        const origin = c.req.header('origin');
        if (origin && MUTATING.has(c.req.method) && originHost(origin) !== c.req.header('host')) {
            throw new Refusal(403, 'Cross-origin request refused');
        }
        await next();
    });

    app.use(async (c, next) => {
        // The page names its workspace itself, because all windows of a browser share the cookie.
        const workspace = c.req.header('x-workspace') ?? getCookie(c, 'workspace') ?? 'default';

        if (!/^[a-z0-9-]{1,64}$/.test(workspace)) throw new Refusal(400, 'workspace: is not a valid name');
        c.set('workspace', workspace);
        await next();
    });

    app.get('/openapi.json', (c) => c.json(openApi()));

    /**
     * Finds who sent a request.
     * @param c - The request.
     * @returns The account whose session came with it.
     */
    const sender = async (c: Context) => {
        const token = sessions.read(c);
        const account = token ? accounts.owner(await digest(token), Date.now()) : undefined;
        // All windows of a browser share the session, so a window says whose book it shows. Once someone else has
        // signed in, it may neither read nor write in that person's book.
        const shown = c.req.header('x-account');

        return shown === undefined || shown === account?.username ? account : undefined;
    };

    /**
     * Signs an account in.
     * @param c - The request.
     * @param account - The account.
     */
    const startSession = async (c: Context, account: Account) => {
        const token = randomHex();

        accounts.open(await digest(token), account.id, Date.now() + SESSION_SECONDS * 1000);
        sessions.open(c, token);
    };

    app.post('/auth/signup', async (c) => {
        const { username, email, password } = check(signupInput, await sentJson(c));

        await ensureOwner(accounts);
        const account = await addAccount(accounts, { username, email, password });
        if (account === 'username') throw new Refusal(409, 'username: is taken');
        if (account === 'email') throw new Refusal(409, 'email: already has an account');

        await startSession(c, account);
        return c.json(describeAccount(account), 201);
    });

    app.post('/auth/login', async (c) => {
        const { username, password } = check(loginInput, await sentJson(c));

        await ensureOwner(accounts);
        const account = accounts.find('username', username);
        // The hash is made for an unknown name too, so that the time taken does not tell which names exist.
        const hash = await hashPassword(password, account?.salt ?? '');
        if (!account || hash !== account.hash) throw new Refusal(401, 'Wrong username or password');

        await startSession(c, account);
        return c.json(describeAccount(account));
    });

    app.post('/auth/logout', async (c) => {
        const token = sessions.read(c);
        const isOfOther = c.req.header('x-account') !== undefined && !(await sender(c));

        // A window of an earlier account leaves the session of the one that is signed in now.
        if (isOfOther) return c.body(null, 204);
        if (token) accounts.close(await digest(token));
        sessions.close(c);
        return c.body(null, 204);
    });

    // Everything below needs a session.
    app.use(async (c, next) => {
        const account = await sender(c);

        if (!account) throw new Refusal(401, 'Sign in to open your book');
        c.set('account', account);
        await next();
    });

    app.get('/auth/me', (c) => c.json(describeAccount(c.get('account'))));

    /**
     * Names where the request's workspace is kept.
     * @param c - The request.
     * @returns The name in the store.
     */
    const bookName = (c: Context) => storageName(c.get('account') as Account, c.get('workspace') as string);

    /**
     * Reads the data of the workspace that asks.
     * @param c - The request.
     * @returns Its data.
     */
    const read = (c: Context) => store.read(bookName(c));

    /**
     * Saves the data of the workspace that asks.
     * @param c - The request.
     * @param data - What to keep.
     */
    const write = (c: Context, data: Data) => {
        store.write(bookName(c), data);
    };

    app.get('/settings', (c) => c.json(read(c).settings));
    app.put('/settings', async (c) => {
        const settings = check(schemas.settingsInput, await sentJson(c));
        const data = read(c);
        data.settings = settings;
        write(c, data);
        return c.json(data.settings);
    });

    for (const name of Object.keys(INPUTS) as Collection[]) {
        const input = INPUTS[name] as z.ZodObject;

        app.get(`/${name}`, (c) => {
            const data = read(c);

            if (name !== 'accounts') return c.json(data[name]);
            return c.json(data.accounts.map((item) => ({ ...item, balance: balance(item, data.transactions) })));
        });

        app.post(`/${name}`, async (c) => {
            const item = { ...check(input, await sentJson(c)), id: randomUUID() };
            const data = read(c);

            RULES[name]?.(data, item as never);
            (data[name] as object[]).push(item);
            write(c, data);
            return c.json(item, 201);
        });

        app.patch(`/${name}/:id`, async (c) => {
            const body = await sentJson(c);
            const data = read(c);
            const list = data[name] as { id: string }[];
            const index = list.findIndex((item) => item.id === c.req.param('id'));
            if (index < 0) throw new Refusal(404, 'No such item');

            const { id, ...current } = list[index];
            const sent = check(z.record(z.string(), z.unknown()), body);
            // A null removes an optional field.
            const merged = Object.fromEntries(Object.entries({ ...current, ...sent }).filter(([, v]) => v !== null));
            const item = { ...check(input, merged), id };

            RULES[name]?.(data, item as never, list[index] as never);
            list[index] = item;
            write(c, data);
            return c.json(item);
        });

        app.delete(`/${name}/:id`, (c) => {
            const data = read(c);
            const list = data[name] as { id: string }[];
            const id = c.req.param('id');
            if (!list.some((item) => item.id === id)) throw new Refusal(404, 'No such item');

            const used = [...data.transactions, ...data.recurring].some(
                (item) => item.accountId === id || ('toAccountId' in item && item.toAccountId === id),
            );
            if (name === 'accounts' && used) throw new Refusal(409, 'This account has payments. Remove them first.');

            data[name] = list.filter((item) => item.id !== id) as never;
            write(c, data);
            return c.body(null, 204);
        });
    }

    app.get('/journal', (c) => c.json(read(c).journal));

    // Writing the day again replaces its entry, and an empty one is removed.
    app.put('/journal/:date', async (c) => {
        const body = await sentJson(c);
        const { date } = check(z.object({ date: schemas.date }), c.req.param());
        const entry = { ...check(schemas.journalInput, body), date };
        const isBlank = !entry.text && !entry.mood;
        const data = read(c);

        data.journal = data.journal.filter((item) => item.date !== date);
        if (!isBlank) data.journal.push(entry);
        write(c, data);
        return isBlank ? c.body(null, 204) : c.json(entry);
    });

    // Items change one at a time, so another window's changes are kept.
    /**
     * Changes the items of the checklist that the address names, and saves the list.
     * @param c - The request.
     * @param change - Gives the new items from the saved ones.
     * @returns The saved list.
     */
    const changeItems = (c: Context, change: (items: schemas.Checklist['items']) => schemas.Checklist['items']) => {
        const data = read(c);
        const list = data.checklists.find((item) => item.id === c.req.param('id'));
        if (!list) throw new Refusal(404, 'No such item');

        list.items = change(list.items);
        check(schemas.checklistInput, { name: list.name, items: list.items });
        write(c, data);
        return list;
    };

    /**
     * Refuses a request for an item that the list does not hold.
     * @param c - The request, which names the item.
     * @param items - The items of the list.
     */
    const mustHold = (c: Context, items: schemas.Checklist['items']) => {
        if (!items.some((item) => item.id === c.req.param('itemId'))) throw new Refusal(404, 'No such item');
    };

    app.post('/checklists/:id/items', async (c) => {
        const item = { ...check(schemas.itemInput, await sentJson(c)), id: randomUUID(), done: false };
        const list = changeItems(c, (items) => [...items, item]);
        return c.json(list, 201);
    });

    app.patch('/checklists/:id/items', async (c) => {
        const { done } = check(schemas.tickInput, await sentJson(c));
        return c.json(changeItems(c, (items) => items.map((item) => ({ ...item, done }))));
    });

    app.patch('/checklists/:id/items/:itemId', async (c) => {
        const { done } = check(schemas.tickInput, await sentJson(c));
        const list = changeItems(c, (items) => {
            mustHold(c, items);
            return items.map((item) => (item.id === c.req.param('itemId') ? { ...item, done } : item));
        });
        return c.json(list);
    });

    app.delete('/checklists/:id/items/:itemId', (c) => {
        changeItems(c, (items) => {
            mustHold(c, items);
            return items.filter((item) => item.id !== c.req.param('itemId'));
        });
        return c.body(null, 204);
    });

    app.get('/agenda', (c) => {
        const { from, to } = check(z.object({ from: schemas.date, to: schemas.date }), c.req.query());
        const days = daysBetween(from, to);
        if (days < 0 || days > MAX_AGENDA_DAYS) throw new Refusal(400, 'to: choose up to a year after from');

        const entries = read(c)
            .events.flatMap((item) => occurrences(item, from, to).map((on) => ({ ...item, on })))
            .sort((a, b) => a.on.localeCompare(b.on) || (a.time ?? '').localeCompare(b.time ?? ''));
        return c.json(entries);
    });

    app.get('/summary/month', (c) => {
        const { month } = check(z.object({ month: schemas.month }), c.req.query());
        return c.json(monthSummary(read(c), month));
    });

    app.get('/summary/year', (c) => {
        const { year } = check(z.object({ year: schemas.year }), c.req.query());
        return c.json(yearSummary(read(c), year));
    });

    /**
     * Tells whether a workspace holds nothing.
     * @param data - Everything the person has.
     * @returns True when every list is empty.
     */
    const isEmpty = (data: schemas.Data) =>
        Object.values(data).every((value) => !Array.isArray(value) || !value.length);

    app.get('/today', (c) => {
        const { date } = check(z.object({ date: schemas.date }), c.req.query());
        const data = read(c);
        const month = monthSummary(data, date.slice(0, 7));

        return c.json({
            date,
            // Sample data replaces everything, so it is offered only for an empty journal.
            empty: isEmpty(data),
            tasks: data.todos.filter((item) => !item.done && item.due && item.due <= date),
            events: data.events
                .filter((item) => occurrences(item, date, date).length > 0)
                .sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '')),
            payments: dueBetween(data, date, addDays(date, 7)).filter((item) => !item.paid),
            overdue: dueBetween(data, addDays(date, -90), addDays(date, -1)).filter(
                (item) => item.kind === 'expense' && !item.paid,
            ),
            spent: month.expense,
            income: month.income,
        });
    });

    app.post('/data/sample', (c) => {
        const { date, replace } = check(
            z.object({ date: schemas.date, replace: z.enum(['true']).optional() }),
            c.req.query(),
        );
        if (!describeAccount(c.get('account')).isOwner) {
            throw new Refusal(403, 'Sample data belongs to the Admin book');
        }
        const current = read(c);
        if (!isEmpty(current) && replace !== 'true') {
            throw new Refusal(409, 'This workspace already has data');
        }
        write(c, { ...sampleData(date), settings: current.settings });
        return c.body(null, 204);
    });

    app.delete('/data', (c) => {
        write(c, schemas.emptyData());
        return c.body(null, 204);
    });

    // A route, since a mounted app loses its notFound handler.
    app.all('*', (c) => c.json({ error: 'No such address' }, 404));

    return app;
}

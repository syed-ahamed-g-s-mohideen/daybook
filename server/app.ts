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

/** Lists a person can add to, change and remove from. */
export type Collection = 'notes' | 'todos' | 'checklists' | 'events' | 'accounts' | 'transactions' | 'recurring';

/** The longest range the agenda works out in one go. */
const MAX_AGENDA_DAYS = 366;

/** A request that cannot be met, with the status to answer. */
class Refusal extends Error {
    /**
     * @param status - HTTP status.
     * @param message - Reason shown to the person.
     */
    constructor(
        readonly status: 400 | 404 | 409,
        message: string,
    ) {
        super(message);
    }
}

/**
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
 * Await this before reading the data. A write made while the body was still arriving would be lost.
 * @param c - The request.
 * @returns What was sent.
 */
function sentJson(c: Context) {
    return c.req.json<unknown>().catch(() => {
        throw new Refusal(400, 'body: is not JSON');
    });
}

/**
 * @param data - Everything the person has.
 * @param id - Account id that must exist.
 */
function mustHaveAccount(data: Data, id: string) {
    if (!data.accounts.some((item) => item.id === id)) throw new Refusal(400, 'accountId: no such account');
}

/** Rules that need more than one field or more than one list. */
const RULES: Partial<Record<Collection, (data: Data, item: never) => void>> = {
    events: (_data, item: schemas.Event) => {
        if (item.end && item.end < item.start) throw new Refusal(400, 'end: is before the start');
    },
    recurring: (data, item: schemas.Recurring) => {
        mustHaveAccount(data, item.accountId);
        if (item.end && item.end < item.start) throw new Refusal(400, 'end: is before the start');
    },
    transactions: (data, item: schemas.Transaction) => {
        mustHaveAccount(data, item.accountId);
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

/**
 * Builds the API. It runs the same way on a server and inside a browser.
 * @param store - Where data is kept.
 * @returns The app.
 */
export function createApp(store: Store) {
    const app = new Hono<{ Variables: { workspace: string } }>().basePath('/api');

    app.onError((error, c) => {
        if (error instanceof Refusal) return c.json({ error: error.message }, error.status);
        console.error(error);
        return c.json({ error: 'Something went wrong' }, 500);
    });

    app.use(async (c, next) => {
        const workspace = getCookie(c, 'workspace') ?? 'default';

        if (!/^[a-z0-9-]{1,64}$/.test(workspace)) throw new Refusal(400, 'workspace: is not a valid name');
        c.set('workspace', workspace);
        await next();
    });

    /**
     * @param c - The request.
     * @returns The caller's data.
     */
    const read = (c: Context) => store.read(c.get('workspace') as string);

    /**
     * @param c - The request.
     * @param data - Data to keep.
     */
    const write = (c: Context, data: Data) => {
        store.write(c.get('workspace') as string, data);
    };

    app.get('/openapi.json', (c) => c.json(openApi()));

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

            RULES[name]?.(data, item as never);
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

    app.get('/today', (c) => {
        const { date } = check(z.object({ date: schemas.date }), c.req.query());
        const data = read(c);
        const month = monthSummary(data, date.slice(0, 7));

        return c.json({
            date,
            // Loading sample data replaces everything, so it is offered only when there is nothing to lose.
            empty: Object.values(data).every((value) => !Array.isArray(value) || !value.length),
            tasks: data.todos.filter((item) => !item.done && item.due && item.due <= date),
            events: data.events
                .filter((item) => occurrences(item, date, date).length > 0)
                .sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '')),
            payments: dueBetween(data, date, addDays(date, 7)).filter((item) => !item.paid),
            spent: month.expense,
            income: month.income,
        });
    });

    app.post('/data/sample', (c) => {
        const { date } = check(z.object({ date: schemas.date }), c.req.query());
        write(c, sampleData(date));
        return c.body(null, 204);
    });

    app.delete('/data', (c) => {
        write(c, schemas.emptyData());
        return c.body(null, 204);
    });

    // A route, because a notFound handler is lost when this app is mounted inside another server.
    app.all('*', (c) => c.json({ error: 'No such address' }, 404));

    return app;
}

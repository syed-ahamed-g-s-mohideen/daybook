import { z } from 'zod';
import * as schemas from '../shared/schemas';

const amount = z.number().int();
const failure = z.strictObject({ error: z.string() });

const due = z.strictObject({
    recurringId: z.string(),
    name: z.string(),
    kind: z.enum(['expense', 'income']),
    amount,
    category: z.enum(schemas.CATEGORIES),
    accountId: z.string(),
    due: schemas.date,
    paid: z.boolean(),
});

const monthSummary = z.strictObject({
    month: schemas.month,
    income: amount,
    expense: amount,
    net: amount,
    stillToPay: amount,
    stillToReceive: amount,
    byCategory: z.array(z.strictObject({ category: z.enum(schemas.CATEGORIES), amount })),
    due: z.array(due),
});

const yearSummary = z.strictObject({
    year: schemas.year,
    months: z
        .array(
            z.strictObject({ month: schemas.month, income: amount, expense: amount, net: amount, stillToPay: amount }),
        )
        .length(12),
    income: amount,
    expense: amount,
    net: amount,
    stillToPay: amount,
    recurringPerYear: amount,
    recurringPerMonth: amount,
});

const today = z.strictObject({
    date: schemas.date,
    empty: z.boolean(),
    tasks: z.array(schemas.todo),
    events: z.array(schemas.event),
    payments: z.array(due),
    spent: amount,
    income: amount,
});

const COLLECTIONS = {
    notes: [schemas.noteInput, schemas.note],
    todos: [schemas.todoInput, schemas.todo],
    checklists: [schemas.checklistInput, schemas.checklist],
    events: [schemas.eventInput, schemas.event],
    accounts: [schemas.accountInput, schemas.account],
    transactions: [schemas.transactionInput, schemas.transaction],
    recurring: [schemas.recurringInput, schemas.recurring],
};

/**
 * @param schema - Shape of the value.
 * @returns The body description of a request or response.
 */
function json(schema: z.ZodType) {
    return { content: { 'application/json': { schema: z.toJSONSchema(schema, { io: 'input' }) } } };
}

/**
 * @param status - Status to describe.
 * @param description - When it is answered.
 * @param schema - Shape of the body, if it has one.
 * @returns One entry of the responses of an operation.
 */
function answer(status: number, description: string, schema?: z.ZodType) {
    return { [status]: { description, ...(schema && json(schema)) } };
}

/**
 * @param name - Query parameter name.
 * @param schema - Its shape.
 * @returns A required query parameter.
 */
function query(name: string, schema: z.ZodType) {
    return { name, in: 'query', required: true, schema: z.toJSONSchema(schema) };
}

/**
 * @returns The description of the API in OpenAPI 3.1.
 */
export function openApi() {
    const bad = answer(400, 'The request is not valid', failure);
    const missing = answer(404, 'No such item', failure);
    const id = { name: 'id', in: 'path', required: true, schema: { type: 'string' } };
    const collections = Object.entries(COLLECTIONS).flatMap(([name, [input, item]]) => {
        const listed = name === 'accounts' ? schemas.account.extend({ balance: amount }) : item;

        return [
            [
                `/api/${name}`,
                {
                    get: { responses: answer(200, 'Every item', z.array(listed)) },
                    post: { requestBody: json(input), responses: { ...answer(201, 'Added', item), ...bad } },
                },
            ],
            [
                `/api/${name}/{id}`,
                {
                    parameters: [id],
                    patch: { responses: { ...answer(200, 'Changed', item), ...bad, ...missing } },
                    delete: {
                        responses: {
                            ...answer(204, 'Removed'),
                            ...missing,
                            ...(name === 'accounts' && answer(409, 'The account is in use', failure)),
                        },
                    },
                },
            ],
        ];
    });

    /**
     * @param parameters - Query parameters.
     * @param schema - Shape of the answer.
     * @returns A read-only operation.
     */
    const read = (parameters: object[], schema: z.ZodType) => ({
        get: { parameters, responses: { ...answer(200, 'The result', schema), ...bad } },
    });

    return {
        openapi: '3.1.0',
        info: { title: 'Daybook API', version: '1.0.0' },
        paths: {
            ...(Object.fromEntries(collections) as Record<string, object>),
            '/api/settings': {
                get: { responses: answer(200, 'Settings', schemas.settingsInput) },
                put: {
                    requestBody: json(schemas.settingsInput),
                    responses: { ...answer(200, 'Saved', schemas.settingsInput), ...bad },
                },
            },
            '/api/agenda': read(
                [query('from', schemas.date), query('to', schemas.date)],
                z.array(schemas.event.extend({ on: schemas.date })),
            ),
            '/api/summary/month': read([query('month', schemas.month)], monthSummary),
            '/api/summary/year': read([query('year', schemas.year)], yearSummary),
            '/api/today': read([query('date', schemas.date)], today),
        },
    };
}

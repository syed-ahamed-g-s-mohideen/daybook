import { z } from 'zod';
import * as schemas from '../shared/schemas';
import { entered, loginInput, resetInput, signedIn, signupInput } from '../shared/account';

const amount = z.number().int();
const failure = z.strictObject({ error: z.string() });

const due = z.strictObject({
    recurringId: z.string(),
    name: z.string(),
    kind: z.enum(['expense', 'income']),
    amount,
    category: schemas.category,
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
    byCategory: z.array(z.strictObject({ category: schemas.category, amount })),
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
    overdue: z.array(due),
    spent: amount.describe('Expenses of the whole month of the date'),
    income: amount.describe('Income of the whole month of the date'),
});

const description = z.looseObject({
    openapi: z.string(),
    info: z.looseObject({}),
    paths: z.looseObject({}),
});

type Operation = { responses: object };
type Path = { parameters?: object[] } & Partial<Record<'get' | 'post' | 'put' | 'patch' | 'delete', Operation>>;

const workspaceName = { type: 'string', pattern: '^[a-z0-9-]{1,64}$' };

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
 * Describes a JSON body.
 * @param schema - What the body looks like.
 * @returns The content entry of OpenAPI.
 */
function json(schema: z.ZodType) {
    return { content: { 'application/json': { schema: z.toJSONSchema(schema, { io: 'input' }) } } };
}

/**
 * Builds a PATCH schema with every field optional.
 * @param input - Full collection input schema.
 * @returns Partial PATCH schema.
 */
function patchSchema(input: z.ZodObject<z.ZodRawShape>) {
    const shape = Object.fromEntries(
        Object.entries(input.shape).map(([key, field]) => {
            const zodField = field as z.ZodType;
            return [
                key,
                zodField instanceof z.ZodOptional
                    ? (zodField.unwrap() as z.ZodType).nullable().optional()
                    : zodField.optional(),
            ];
        }),
    );
    return z.strictObject(shape);
}

/**
 * Describes one answer of an operation.
 * @param status - HTTP status.
 * @param description - What the status means.
 * @param schema - Body of the answer, if it has one.
 * @returns The answer under its status.
 */
function answer(status: number, description: string, schema?: z.ZodType) {
    return { [status]: { description, ...(schema && json(schema)) } };
}

/**
 * Describes a part of the query that must be given.
 * @param name - Name of the part.
 * @param schema - What its value looks like.
 * @returns The parameter of OpenAPI.
 */
function query(name: string, schema: z.ZodType) {
    return { name, in: 'query', required: true, schema: z.toJSONSchema(schema) };
}

/**
 * Describes every address of the API, built from the schemas that it checks with.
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
                    get: { responses: { ...answer(200, 'Every item', z.array(listed)), ...bad } },
                    post: { requestBody: json(input), responses: { ...answer(201, 'Added', item), ...bad } },
                },
            ],
            [
                `/api/${name}/{id}`,
                {
                    parameters: [id],
                    patch: {
                        requestBody: json(patchSchema(input)),
                        responses: { ...answer(200, 'Changed', item), ...bad, ...missing },
                    },
                    delete: {
                        responses: {
                            ...answer(204, 'Removed'),
                            ...bad,
                            ...missing,
                            ...(name === 'accounts' && answer(409, 'The account is in use', failure)),
                        },
                    },
                },
            ],
        ];
    });

    // One item of a checklist at a time, or every tick at once.
    const full = { ...bad, ...missing };
    const items = {
        '/api/checklists/{id}/items': {
            parameters: [id],
            post: {
                requestBody: json(schemas.itemInput),
                responses: { ...answer(201, 'Added', schemas.checklist), ...full },
            },
            patch: {
                requestBody: json(schemas.tickInput),
                responses: { ...answer(200, 'Changed', schemas.checklist), ...full },
            },
        },
        '/api/checklists/{id}/items/{itemId}': {
            parameters: [id, { ...id, name: 'itemId' }],
            patch: {
                requestBody: json(schemas.tickInput),
                responses: { ...answer(200, 'Changed', schemas.checklist), ...full },
            },
            delete: { responses: { ...answer(204, 'Removed'), ...full } },
        },
    };

    const journal = {
        '/api/journal': {
            get: { responses: { ...answer(200, 'Every entry', z.array(schemas.journalEntry)), ...bad } },
        },
        '/api/journal/{date}': {
            parameters: [{ name: 'date', in: 'path', required: true, schema: z.toJSONSchema(schemas.date) }],
            put: {
                requestBody: json(schemas.journalInput),
                responses: {
                    ...answer(200, 'Saved', schemas.journalEntry),
                    ...answer(204, 'The entry was empty and is gone'),
                    ...bad,
                },
            },
        },
    };

    /**
     * Describes an address that is only read.
     * @param parameters - Parts of the query.
     * @param schema - Body of the answer.
     * @returns The path entry with its GET operation.
     */
    const read = (parameters: object[], schema: z.ZodType) => ({
        get: { parameters, responses: { ...answer(200, 'The result', schema), ...bad } },
    });

    const wrong = answer(401, 'Not signed in', failure);
    const locked = answer(429, 'Too many wrong tries; Retry-After says how long to wait', failure);
    const open = {
        '/api/auth/signup': {
            post: {
                security: [],
                requestBody: json(signupInput),
                responses: {
                    ...answer(201, 'Signed up and signed in, with a recovery code to write down', entered),
                    ...bad,
                    ...answer(409, 'The name or email is taken', failure),
                },
            },
        },
        '/api/auth/login': {
            post: {
                security: [],
                requestBody: json(loginInput),
                responses: {
                    ...answer(200, 'Signed in, with a recovery code if none has been written down yet', entered),
                    ...bad,
                    ...answer(401, 'Wrong username or password', failure),
                    ...locked,
                },
            },
        },
        '/api/auth/reset': {
            post: {
                security: [],
                requestBody: json(resetInput),
                responses: {
                    ...answer(200, 'The password is changed, and the code with it', entered),
                    ...bad,
                    ...answer(401, 'Wrong username or recovery code', failure),
                    ...locked,
                },
            },
        },
        '/api/auth/logout': { post: { security: [], responses: { ...answer(204, 'Signed out'), ...bad } } },
    };

    const paths = {
        '/api/auth/me': { get: { responses: { ...answer(200, 'Who is signed in', signedIn), ...bad } } },
        '/api/auth/recovery/kept': {
            post: { responses: { ...answer(204, 'The recovery code is written down'), ...bad } },
        },
        ...(Object.fromEntries(collections) as Record<string, Path>),
        ...items,
        ...journal,
        '/api/settings': {
            get: { responses: { ...answer(200, 'Settings', schemas.settingsInput), ...bad } },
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
        '/api/data': { delete: { responses: { ...answer(204, 'Everything was removed'), ...bad } } },
        '/api/data/sample': {
            post: {
                parameters: [
                    query('date', schemas.date),
                    { name: 'replace', in: 'query', required: false, schema: { type: 'string', enum: ['true'] } },
                ],
                responses: {
                    ...answer(204, 'Sample data loaded'),
                    ...bad,
                    ...answer(409, 'The workspace already has data', failure),
                },
            },
        },
        '/api/openapi.json': read([], description),
    } as Record<string, Path>;

    // Everything but signing in needs a session, and the description of the API itself.
    for (const [address, path] of Object.entries(paths)) {
        if (address === '/api/openapi.json') continue;
        for (const method of ['get', 'post', 'put', 'patch', 'delete'] as const) {
            Object.assign(path[method]?.responses ?? {}, wrong);
        }
    }
    Object.assign(paths, open as Record<string, Path>);

    // Every request belongs to a workspace, and a change that another site sends is refused.
    for (const path of Object.values(paths)) {
        path.parameters = [
            { $ref: '#/components/parameters/workspace' },
            { $ref: '#/components/parameters/pageWorkspace' },
            ...(path.parameters ?? []),
        ];
        for (const method of ['post', 'put', 'patch', 'delete'] as const) {
            Object.assign(path[method]?.responses ?? {}, answer(403, 'Sent by another site', failure));
        }
    }

    return {
        openapi: '3.1.0',
        info: { title: 'Daybook API', version: '1.0.0' },
        security: [{ session: [] }],
        components: {
            securitySchemes: {
                session: {
                    type: 'apiKey',
                    in: 'cookie',
                    name: 'session',
                    description: 'Set by signing in. The demo, which runs in the browser, sends it as a bearer token.',
                },
            },
            parameters: {
                workspace: {
                    name: 'workspace',
                    in: 'cookie',
                    required: false,
                    description: 'Workspace identifier isolating one profile from another.',
                    schema: workspaceName,
                },
                pageWorkspace: {
                    name: 'X-Workspace',
                    in: 'header',
                    required: false,
                    description: 'The same, and used before the cookie. All windows of a browser share its cookies.',
                    schema: workspaceName,
                },
                pageAccount: {
                    name: 'X-Account',
                    in: 'header',
                    required: false,
                    description: 'Whose book the window shows. Refused with 401 when the session is of someone else.',
                    schema: { type: 'string' },
                },
            },
        },
        paths,
    };
}

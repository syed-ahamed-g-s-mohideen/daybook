import { readFileSync } from 'node:fs';
import { expect } from '@playwright/test';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

type Responses = Record<string, { content?: { 'application/json': { schema: object } } }>;
type Operations = Record<string, { responses: Responses }>;

const spec = JSON.parse(readFileSync(new URL('../../../openapi.json', import.meta.url), 'utf8')) as {
    paths: Record<string, Operations>;
};

const ajv = new Ajv2020({ allErrors: true });
addFormats(ajv);

const failure = {
    type: 'object',
    properties: { error: { type: 'string', minLength: 1 } },
    required: ['error'],
    additionalProperties: false,
};

// Answers missing from openapi.json. Delete a line once the document covers it; null is an empty body.
const UNDOCUMENTED: Record<string, Record<number, object | null>> = {
    'POST /api/data/sample': { 204: null, 400: failure },
    'DELETE /api/data': { 204: null },
    'GET /api/openapi.json': { 200: { type: 'object', required: ['openapi', 'info', 'paths'] } },
    'GET /api/nothing': { 404: failure },
    // The workspace cookie is checked on every operation.
    'GET /api/notes': { 400: failure },
    'GET /api/settings': { 400: failure },
    'DELETE /api/notes/{id}': { 400: failure },
};

/**
 * @param path - Request path without the query.
 * @returns The path as openapi.json writes it.
 */
function template(path: string) {
    const known = Object.keys(spec.paths).find((candidate) =>
        new RegExp(`^${candidate.replace('{id}', '[^/]+')}$`).test(path),
    );

    return known ?? path;
}

/**
 * @param operation - Method and templated path.
 * @param status - Status answered.
 * @returns The body's schema, or null when it must be empty.
 */
function schemaFor(operation: string, status: number) {
    const [method, path] = operation.split(' ');
    const documented = spec.paths[path]?.[method.toLowerCase()]?.responses[status];

    if (documented) return documented.content?.['application/json'].schema ?? null;

    const gap = UNDOCUMENTED[operation]?.[status];
    if (gap === undefined) throw new Error(`openapi.json has no ${status} answer for ${operation}`);
    return gap;
}

/**
 * Checks one response against the description of its method, path and status.
 * @param method - Method sent.
 * @param url - Address called.
 * @param status - Status answered.
 * @param contentType - Content type answered.
 * @param text - Body answered.
 * @returns The parsed body, or undefined when empty.
 */
export function verifyContract(method: string, url: string, status: number, contentType = '', text = ''): unknown {
    const operation = `${method} ${template(new URL(url, 'http://localhost').pathname)}`;
    const schema = schemaFor(operation, status);

    if (schema === null) {
        expect(text, `${operation} body`).toBe('');
        return undefined;
    }

    expect(contentType, `${operation} content type`).toContain('application/json');
    const body: unknown = JSON.parse(text);
    const valid = ajv.validate(schema, body);

    expect(valid, `${operation} ${status}: ${ajv.errorsText()} in ${text}`).toBe(true);
    return body;
}

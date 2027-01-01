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

/**
 * Replaces the ids of a path by their names.
 * @param path - Request path without the query.
 * @returns The path as openapi.json writes it.
 */
function template(path: string) {
    const known = Object.keys(spec.paths).find((candidate) =>
        new RegExp(`^${candidate.replace(/\{\w+\}/g, '[^/]+')}$`).test(path),
    );

    return known ?? path;
}

/**
 * Finds what openapi.json promises for one answer.
 * @param operation - Method and templated path.
 * @param status - Status answered.
 * @returns The body's schema, or null when it must be empty.
 */
function schemaFor(operation: string, status: number) {
    const [method, path] = operation.split(' ');
    const documented = spec.paths[path]?.[method.toLowerCase()]?.responses[status];

    if (!documented) throw new Error(`openapi.json has no ${status} answer for ${operation}`);
    return documented.content?.['application/json'].schema ?? null;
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

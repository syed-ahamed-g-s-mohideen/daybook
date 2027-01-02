import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { openApi } from '../../server/openapi';

describe('openapi.json', () => {
    it('matches the API (run "npm run openapi" after changing it)', () => {
        const saved: unknown = JSON.parse(readFileSync(new URL('../../openapi.json', import.meta.url), 'utf8'));

        expect(saved).toEqual(JSON.parse(JSON.stringify(openApi())));
    });

    it('describes request bodies for every POST, PUT and PATCH that accepts JSON, including nullable optional fields', () => {
        const spec = openApi();
        const withoutBody = new Set(['POST /api/data/sample', 'POST /api/auth/logout', 'POST /api/auth/recovery/kept']);

        for (const [path, operations] of Object.entries(spec.paths)) {
            for (const [method, operation] of Object.entries(operations as Record<string, { requestBody?: unknown }>)) {
                const upper = method.toUpperCase();
                if (!['POST', 'PUT', 'PATCH'].includes(upper)) continue;
                if (withoutBody.has(`${upper} ${path}`)) continue;
                expect(operation.requestBody, `${upper} ${path} must document requestBody`).toBeDefined();
            }
        }

        const paths = spec.paths as unknown as Record<
            string,
            { patch: { requestBody: { content: { 'application/json': { schema: object } } } } }
        >;
        const todoPatch = paths['/api/todos/{id}'].patch.requestBody.content['application/json'].schema;

        const ajv = addFormats(new Ajv2020({ strict: false }));
        const validate = ajv.compile(todoPatch);
        expect(validate({ due: null })).toBe(true);
        expect(validate({ title: 'Updated' })).toBe(true);
    });

    it('tells for every request which workspace it belongs to, and that a change from another site is refused', () => {
        for (const [path, { parameters, ...operations }] of Object.entries(openApi().paths)) {
            expect(parameters, path).toContainEqual({ $ref: '#/components/parameters/workspace' });

            for (const [method, { responses }] of Object.entries(operations)) {
                expect(Object.keys(responses).includes('403'), `${method} ${path}`).toBe(method !== 'get');
            }
        }
    });
});

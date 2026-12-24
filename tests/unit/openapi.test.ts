import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { openApi } from '../../server/openapi';

describe('openapi.json', () => {
    it('matches the API (run "npm run openapi" after changing it)', () => {
        const saved: unknown = JSON.parse(readFileSync(new URL('../../openapi.json', import.meta.url), 'utf8'));

        expect(saved).toEqual(JSON.parse(JSON.stringify(openApi())));
    });
});

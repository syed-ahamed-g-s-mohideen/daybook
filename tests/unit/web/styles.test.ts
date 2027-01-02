import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const WEB = join(import.meta.dirname, '../../../web/src');

describe('styles', () => {
    /*
     * 100vh on a phone is the height without the bars of its browser. What is made that tall reaches behind them, and
     * the page scrolls. No desktop browser has such bars, so no browser test can see it.
     */
    it('takes no height from behind the bars of a phone', () => {
        const files = readdirSync(WEB, { recursive: true, encoding: 'utf8' }).filter((file) =>
            /\.(css|tsx?)$/.test(file),
        );
        const tooTall = files.filter((file) =>
            /\b\d+vh\b|\b(min-|max-)?h-screen\b/.test(readFileSync(join(WEB, file), 'utf8')),
        );

        expect(files.length).toBeGreaterThan(100);
        expect(tooTall).toEqual([]);
    });
});

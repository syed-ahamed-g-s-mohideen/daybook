import { globSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

/**
 * Replaces the parts of a name that are only known when the page runs.
 * @param text - A name as written in the code, where `${...}` stands for a value.
 * @param value - What to put in its place.
 * @returns The name.
 */
const fill = (text: string, value: string) => text.replace(/\$\{[^}]*\}/g, value);

/**
 * Finds the names the pages give to their elements. An attribute can hold a condition, so every text in it counts.
 * @returns The names as written in the code.
 */
function namesInPages() {
    const names = new Set<string>();

    for (const file of globSync('web/src/**/*.tsx')) {
        for (const [, plain, computed] of readFileSync(file, 'utf8').matchAll(
            /\sdata-test=(?:"([^"]+)"|\{((?:[^{}]|\{[^{}]*\})*)\})/g,
        )) {
            const texts = plain ? [plain] : [...computed.matchAll(/`([^`]+)`|'([^']+)'/g)].map((m) => m[1] ?? m[2]);
            for (const text of texts) names.add(text);
        }
    }
    return [...names];
}

/**
 * Finds the names the browser tests look for.
 * @returns File, name, and whether only the start of the name is given.
 */
function namesInTests() {
    const files = globSync(['cypress/**/*.ts', 'tests/playwright/**/*.ts', 'tests/selenium/**/*.ts']);

    return files.flatMap((file) =>
        [
            ...readFileSync(file, 'utf8').matchAll(/\[data-test(\^?)="([^"]+)"\]|getByTestId\(['"`]([^'"`]+)['"`]\)/g),
        ].map((match) => ({ file, name: match[2] ?? match[3], isStart: match[1] === '^' })),
    );
}

it('looks only for elements that the pages have', () => {
    const pages = namesInPages();
    const tests = namesInTests();

    // Either side can hold a value: the page may write `peel-prev` and the test `peel-${dir}`, or the other way round.
    /**
     * Whether a name fits a pattern, where `${...}` in either stands for part of a name.
     * @param text - The name.
     * @param pattern - The pattern.
     * @returns True when it fits.
     */
    const fits = (text: string, pattern: string) => new RegExp(`^${fill(pattern, '[^-]+')}$`).test(fill(text, 'x'));
    const unknown = tests.filter(({ name, isStart }) => {
        const wanted = isStart ? `${name}x` : name;
        return !pages.some((page) => fits(wanted, page) || fits(page, wanted));
    });

    expect(pages.length).toBeGreaterThan(100);
    expect(tests.length).toBeGreaterThan(100);
    expect(unknown.map(({ file, name }) => `${file}: ${name}`)).toEqual([]);
});

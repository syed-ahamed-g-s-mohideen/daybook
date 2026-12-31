import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import ts from 'typescript';

// Compares the tests of a change with those of the branch it goes to, and fails when they check less than before.
// Usage: tsx scripts/check-tests-kept.ts <folder before> <folder after>

const LABEL = 'tests-changed-on-purpose';
const LIMIT_FILES = ['vitest.config.ts', '.nycrc.json'];
const SUITES = ['cypress', 'tests/playwright', 'tests/selenium', 'tests/unit'];
const EXACT = new Set([
    ...['toBe', 'toEqual', 'toStrictEqual', 'toHaveText', 'toHaveCount', 'toHaveValue', 'toHaveLength'],
    ...['toHaveAttribute', 'toHaveURL', 'strictEqual', 'deepStrictEqual', 'eq', 'equal', 'have.length', 'have.text'],
    ...['have.value', 'have.attr', 'deep.equal'],
]);
const LOOSE = new Set([
    ...['toBeTruthy', 'toBeDefined', 'toContain', 'toContainText', 'toMatch', 'toMatchObject', 'toBeGreaterThan'],
    ...['toBeGreaterThanOrEqual', 'toBeLessThan', 'toBeLessThanOrEqual', 'toBeAttached', 'ok', 'match', 'contain'],
    ...['include', 'contain.text', 'include.text', 'exist', 'gt', 'gte', 'be.gt', 'be.gte', 'have.length.gt'],
    ...['have.length.gte', 'have.length.at.least', 'be.greaterThan', 'be.at.least'],
]);

export type Measures = {
    /**
     * Tests in the file. A table of cases counts once for each row.
     */
    tests: number;
    /**
     * Ways to pass without checking, and how often the file uses each.
     */
    shortcuts: Map<string, number>;
    exact: number;
    loose: number;
};

/**
 * The files of one version: path and text.
 */
export type Version = Map<string, string>;

/**
 * Tells whether a name starts a test.
 * @param text - Name of a function.
 * @returns True for "it" and "test".
 */
const isTestName = (text: string) => ['it', 'test'].includes(text);
/**
 * Tells whether a name starts a test or a group of tests.
 * @param text - Name of a function.
 * @returns True for a test or a group.
 */
const isGroupName = (text: string) => isTestName(text) || ['describe', 'context'].includes(text);

/**
 * Finds the function that a chain like `test.describe.skip` starts from.
 * @param node - What is called.
 * @returns The first name, and the names after it.
 */
function readChain(node: ts.Expression): string[] {
    if (ts.isIdentifier(node)) return [node.text];
    if (ts.isPropertyAccessExpression(node)) return [...readChain(node.expression), node.name.text];
    return [];
}

/**
 * Counts the tests that one call adds.
 * @param node - A call.
 * @returns The rows of an `each` table, 1 for a plain test and 0 for any other call.
 */
function countTests(node: ts.CallExpression): number {
    if (ts.isCallExpression(node.expression)) {
        const [root, ...rest] = readChain(node.expression.expression);
        const [table] = node.expression.arguments;
        if (!isTestName(root ?? '') || rest.at(-1) !== 'each') return 0;
        return table && ts.isArrayLiteralExpression(table) ? table.elements.length : 1;
    }
    const [root, ...rest] = readChain(node.expression);
    const hasBody = node.arguments.some((part) => ts.isArrowFunction(part) || ts.isFunctionExpression(part));
    const isPlain = rest.length === 0 || (rest.length === 1 && ['only', 'skip', 'fixme', 'fail'].includes(rest[0]));
    return isTestName(root ?? '') && isPlain && hasBody && node.arguments.length > 1 ? 1 : 0;
}

/**
 * Names the way in which a piece of code lets a test pass without checking.
 * @param node - Any part of the code.
 * @returns Its name, or undefined when there is nothing wrong with it.
 */
function nameShortcut(node: ts.Node): string | undefined {
    if (!ts.isCallExpression(node)) return undefined;

    const [root = '', ...rest] = readChain(node.expression);
    const last = ts.isPropertyAccessExpression(node.expression) ? node.expression.name.text : '';
    // `trigger` sends a bare event, which has no place on the page that something could cover
    const isForced = node.arguments.some((part) => /\bforce: *true\b/.test(part.getText()));
    if (isForced && ts.isObjectLiteralExpression(node.arguments.at(-1)!) && last !== 'trigger') return 'force: true';
    if (['xit', 'xtest', 'xdescribe', 'xcontext'].includes(root)) return root;
    if (isGroupName(root) && rest.length > 0 && ['skip', 'only', 'fixme', 'fail', 'todo'].includes(last))
        return `.${last}`;
    if (last === 'waitForTimeout') return 'fixed wait';
    if (root === 'cy' && last === 'wait' && node.arguments[0] && ts.isNumericLiteral(node.arguments[0])) {
        return 'fixed wait';
    }
    return undefined;
}

/**
 * Lists the comments that tell a tool to look away.
 * @param source - The parsed file.
 * @returns The name of each.
 */
function findIgnoreComments(source: ts.SourceFile): string[] {
    const text = source.text;
    const comments = new Map<number, string>();

    /**
     * Collects the comments before each token. Text inside strings and between tags has none.
     * @param node - The part of the code to look in.
     */
    const visit = (node: ts.Node): void => {
        const parts = node.getChildren(source);
        if (parts.length === 0 && !ts.isJsxText(node)) {
            const ranges = [ts.getTrailingCommentRanges(text, node.pos), ts.getLeadingCommentRanges(text, node.pos)];
            for (const { pos, end } of ranges.flatMap((range) => range ?? [])) comments.set(pos, text.slice(pos, end));
        }
        parts.forEach(visit);
    };

    visit(source);
    return [...comments.values()].flatMap(
        (comment) =>
            comment.match(/(?:istanbul|c8|v8) ignore|eslint-disable|@ts-(?:ignore|expect-error|nocheck)/g) ?? [],
    );
}

/**
 * Measures how much a file checks.
 * @param path - Path of the file, which tells its language.
 * @param text - Its code.
 * @returns The counts.
 */
export function measure(path: string, text: string): Measures {
    const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
    const found: Measures = { tests: 0, shortcuts: new Map(), exact: 0, loose: 0 };
    /**
     * Counts one more shortcut of a kind.
     * @param name - Kind of shortcut.
     */
    const add = (name: string) => {
        found.shortcuts.set(name, (found.shortcuts.get(name) ?? 0) + 1);
    };

    /**
     * Counts a part of the code and all parts in it.
     * @param node - The part.
     */
    const visit = (node: ts.Node): void => {
        const shortcut = nameShortcut(node);
        if (shortcut) add(shortcut);

        if (ts.isCallExpression(node)) {
            found.tests += countTests(node);
            // Cypress names its check in the first text, as in should('have.length', 2)
            const last = ts.isPropertyAccessExpression(node.expression) ? node.expression.name.text : '';
            const [first] = node.arguments;
            const isWorded = ['should', 'and'].includes(last) && first && ts.isStringLiteral(first);
            const matcher = isWorded ? first.text.replace(/^not\./, '') : last;
            if (EXACT.has(matcher)) found.exact += 1;
            if (LOOSE.has(matcher)) found.loose += 1;
        }
        ts.forEachChild(node, visit);
    };

    visit(source);
    findIgnoreComments(source).forEach(add);
    return found;
}

/**
 * Reads the coverage limits and the lists of covered files from a config.
 * @param text - The config, or an empty text when there is none.
 * @returns Each limit, and the entries of `include` and `exclude`.
 */
function readLimits(text: string) {
    const all = /\b100:\s*true/.test(text) ? 100 : 0;
    /**
     * Reads one coverage limit.
     * @param name - Kind of coverage, such as "lines".
     * @returns The limit in percent.
     */
    const limit = (name: string) => Number(new RegExp(`\\b${name}"?:\\s*(\\d+)`).exec(text)?.[1] ?? all);
    /**
     * Reads the entries of every list of one name.
     * @param name - Name of the list, such as "include".
     * @returns The quoted entries.
     */
    const list = (name: string) =>
        [...text.matchAll(new RegExp(`\\b${name}"?:\\s*\\[([^\\]]*)\\]`, 'g'))].flatMap(([, entries]) =>
            [...entries.matchAll(/['"]([^'"]+)['"]/g)].map(([, entry]) => entry),
        );
    const limits = ['lines', 'functions', 'branches', 'statements'].map((name) => ({ name, value: limit(name) }));

    return { limits, include: list('include'), exclude: list('exclude') };
}

/**
 * Compares the coverage rules of both versions.
 * @param before - Files of the branch that the change goes to.
 * @param after - Files with the change.
 * @returns What became weaker, one line each.
 */
function compareLimits(before: Version, after: Version): string[] {
    return LIMIT_FILES.filter((path) => before.has(path)).flatMap((path) => {
        const old = readLimits(before.get(path) ?? '');
        const now = readLimits(after.get(path) ?? '');
        const lowered = old.limits.flatMap(({ name, value }, index) =>
            now.limits[index].value < value ? [`${name} went from ${value}% to ${now.limits[index].value}%`] : [],
        );
        const left = old.include.filter((entry) => !now.include.includes(entry)).map((entry) => `${entry} is left out`);
        const hidden = now.exclude.filter((entry) => !old.exclude.includes(entry)).map((entry) => `${entry} is hidden`);

        return [...lowered, ...left, ...hidden].map((what) => `${path}: coverage checks less, ${what}`);
    });
}

/**
 * Compares two versions of the code.
 * @param before - Files of the branch that the change goes to.
 * @param after - Files with the change.
 * @returns What became weaker, one line each. Empty when nothing did.
 */
export function compareVersions(before: Version, after: Version): string[] {
    /**
     * Tells whether a file holds code.
     * @param path - Path of the file.
     * @returns True for JavaScript and TypeScript.
     */
    const isCode = (path: string) => /\.(?:[cm]?[jt]s|tsx)$/.test(path);
    /**
     * Measures every code file of a version.
     * @param version - The files of that version.
     * @returns The counts of each file, by path.
     */
    const measureAll = (version: Version) =>
        new Map([...version].filter(([path]) => isCode(path)).map(([path, text]) => [path, measure(path, text)]));
    const old = measureAll(before);
    const now = measureAll(after);
    const findings: string[] = [];

    for (const suite of SUITES) {
        /**
         * Counts the tests of the suite in turn.
         * @param files - The counts of each file.
         * @returns Number of tests under the folder of the suite.
         */
        const count = (files: Map<string, Measures>) =>
            [...files].reduce((sum, [path, { tests }]) => sum + (path.startsWith(`${suite}/`) ? tests : 0), 0);
        if (count(now) < count(old)) findings.push(`${suite}: ${count(old)} tests became ${count(now)}`);
    }

    for (const [path, { shortcuts, exact, loose }] of now) {
        const past = old.get(path);
        for (const [name, times] of shortcuts) {
            const more = times - (past?.shortcuts.get(name) ?? 0);
            if (more > 0) findings.push(`${path}: ${more} new "${name}"`);
        }
        if (past && exact < past.exact && loose > past.loose) {
            findings.push(`${path}: ${past.exact - exact} exact checks fewer, ${loose - past.loose} loose ones more`);
        }
    }
    return [...findings, ...compareLimits(before, after)];
}

/**
 * Finds the reason that a person gave for weaker tests.
 * @param labels - Labels of the pull request.
 * @param body - Its description.
 * @returns The reason, or undefined when the label or the line is missing.
 */
export function readReason(labels: string[], body: string): string | undefined {
    if (!labels.includes(LABEL)) return undefined;
    return /^Tests changed: *(\S.{9,})$/m.exec(body.replaceAll('\r', ''))?.[1];
}

/**
 * Reads the files that git knows in a folder.
 * @param folder - Root of a checkout.
 * @returns Path and text of every code file and config.
 */
function readVersion(folder: string): Version {
    const paths = execFileSync('git', ['ls-files'], { cwd: folder, encoding: 'utf8' }).split('\n');
    const wanted = paths.filter((path) => /\.(?:[cm]?[jt]s|tsx)$/.test(path) || LIMIT_FILES.includes(path));

    return new Map(
        wanted
            .filter((path) => existsSync(join(folder, path)))
            .map((path) => [path, readFileSync(join(folder, path), 'utf8')]),
    );
}

/**
 * Compares the two folders given on the command line and sets the exit code.
 */
function main(): void {
    const [before, after] = process.argv.slice(2);
    if (!before || !after) throw new Error('Give the folder before the change and the folder after it.');

    const findings = compareVersions(readVersion(before), readVersion(after));
    if (findings.length === 0) {
        console.log('The tests check at least as much as before.');
        return;
    }
    findings.forEach((finding) => console.log(finding));

    const reason = readReason(JSON.parse(process.env.PR_LABELS || '[]') as string[], process.env.PR_BODY ?? '');
    if (reason) {
        console.log(`\nAllowed with the label "${LABEL}": ${reason}`);
        return;
    }
    console.log(
        `\nThe tests check less than before. When that is right, a person adds the label "${LABEL}" and a line ` +
            'to the description that starts with "Tests changed:" and gives the reason.',
    );
    process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) main();

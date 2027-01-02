import { readFileSync } from 'node:fs';
import { relative } from 'node:path';

type Share = { pct: number };
type Summary = Record<string, { statements: Share; branches: Share; functions: Share; lines: Share }>;

const KINDS = ['statements', 'branches', 'functions', 'lines'] as const;

/*
 * The code that turns the paper under a hand. Its tests drag real pages with the clock stopped, and do not reach every
 * way in which a turn can be broken off. It counts in the report as it is, and may not fall below these shares.
 */
const TURNING: Record<string, { statements: number; branches: number }> = {};

const summary = JSON.parse(readFileSync('coverage/web/coverage-summary.json', 'utf8')) as Summary;
const files = Object.entries(summary)
    .filter(([file]) => file !== 'total')
    .map(([file, found]) => ({ file: relative('web/src', file).replaceAll('\\', '/'), found }));
const problems = files.flatMap(({ file, found }) =>
    KINDS.flatMap((kind) => {
        const floor = TURNING[file] ? (kind in TURNING[file] ? TURNING[file][kind as 'statements'] : 0) : 100;

        return found[kind].pct < floor ? [`${file}: ${found[kind].pct}% of ${kind}, at least ${floor}% asked`] : [];
    }),
);
const gone = Object.keys(TURNING).filter((name) => !files.some(({ file }) => file === name));

for (const name of gone) problems.push(`${name}: is not in the report`);
console.log(`Coverage of ${files.length} files: ${summary.total.statements.pct}% of the statements.`);
if (problems.length) {
    console.error(problems.join('\n'));
    process.exitCode = 1;
}

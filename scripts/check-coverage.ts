import { readFileSync } from 'node:fs';
import { relative } from 'node:path';

type Share = { pct: number };
type Summary = Record<string, { statements: Share; branches: Share; functions: Share; lines: Share }>;

const KINDS = ['statements', 'branches', 'functions', 'lines'] as const;

/*
 * The code that turns the paper under a hand. Its tests drag real pages with the clock stopped, and do not reach every
 * way in which a turn can be broken off. It counts in the report as it is, and may not fall below these shares.
 */
const TURNING: Record<string, { statements: number; branches: number }> = {
    'physics/coverOpen.ts': { statements: 94, branches: 82 },
    'physics/gestures/closeStripDrags.ts': { statements: 89, branches: 85 },
    'physics/gestures/closedCoverDrag.ts': { statements: 92, branches: 85 },
    'physics/gestures/padCoverDrag.ts': { statements: 88, branches: 77 },
    'physics/gestures/padRimDrags.ts': { statements: 93, branches: 74 },
    'physics/gestures/pageDrags.ts': { statements: 87, branches: 85 },
    'physics/gestures/ribbonDrag.ts': { statements: 87, branches: 64 },
    'physics/motion.ts': { statements: 92, branches: 87 },
    'physics/padCoverClose.ts': { statements: 87, branches: 81 },
    'physics/padFlip.ts': { statements: 91, branches: 82 },
    'physics/padRoll.ts': { statements: 94, branches: 76 },
    'physics/pageCopies.ts': { statements: 90, branches: 80 },
    'physics/pageTurns.ts': { statements: 86, branches: 84 },
    'physics/pcCoverClose.ts': { statements: 93, branches: 92 },
    'physics/pcCurl.ts': { statements: 92, branches: 90 },
    'physics/pcSheet.ts': { statements: 99, branches: 96 },
};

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

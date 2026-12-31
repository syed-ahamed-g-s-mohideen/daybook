import { readFileSync } from 'node:fs';

// Prints the results of one run as JSON, to be published beside the reports: `results.ts <reports folder>`.
// The folder holds what the Playwright, Cypress and mutation jobs uploaded.
/**
 * Reads one report of a test run.
 * @param file - Name of the file in the folder of results.
 * @returns The parsed content.
 */
const read = (file: string) => JSON.parse(readFileSync(`${process.argv[2]}/${file}`, 'utf8'));

const { stats } = read('playwright-report/test-results/playwright.json') as {
    stats: { expected: number; unexpected: number; flaky: number; skipped: number };
};
const { total } = read('cypress-coverage/coverage/web/coverage-summary.json') as {
    total: Record<'lines' | 'branches', { pct: number }>;
};
const { files } = read('mutation-report/mutation.json') as {
    files: Record<string, { mutants: { status: string }[] }>;
};
const states = Object.values(files).flatMap(({ mutants }) => mutants.map(({ status }) => status));
const caught = states.filter((state) => state === 'Killed' || state === 'Timeout').length;
const missed = states.filter((state) => state === 'Survived' || state === 'NoCoverage').length;

const { GITHUB_SERVER_URL, GITHUB_REPOSITORY, GITHUB_RUN_ID, GITHUB_SHA } = process.env;

console.log(
    JSON.stringify(
        {
            date: new Date().toISOString(),
            commit: GITHUB_SHA,
            run: `${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}`,
            playwright: {
                passed: stats.expected,
                failed: stats.unexpected,
                flaky: stats.flaky,
                skipped: stats.skipped,
            },
            pageCoverage: { lines: total.lines.pct, branches: total.branches.pct },
            plantedFaults: { caught, missed },
        },
        null,
        4,
    ),
);

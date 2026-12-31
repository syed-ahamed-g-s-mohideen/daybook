import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import cypress from 'cypress';

/**
 * Runs the same ten journeys in Playwright, Cypress and Selenium against a server that is already running, and prints a
 * Markdown table: `REPEAT=50 npm run test:compare`. The tools take turns, each in one process with one browser at a time.
 */
const URL = process.env.BASE_URL ?? 'http://localhost:4360';
const FOLDER = 'test-results/compare';
const JOURNEYS = 10;
const STARTS = 3; // how often the ten journeys are run once, from a cold start

type Outcome = { passed: number; failed: number; errors: string[] };
type Tool = { name: string; file: string; run: (repeat: number) => Promise<Outcome> };

/**
 * Runs a tool through npx and waits until it ends, however it ends.
 * @param args - The tool and its arguments.
 * @param env - Variables added for this run.
 * @returns Resolves when the process is gone.
 */
const start = (args: string[], env: Record<string, string>) =>
    new Promise<void>((resolve) => {
        const child = spawn('npx', args, { env: { ...process.env, BASE_URL: URL, ...env }, stdio: 'inherit' });
        child.on('close', () => resolve()); // a failed test is counted from the report
    });
/**
 * Reads a report that a tool wrote.
 * @param file - Path of the JSON file.
 * @returns The parsed content.
 */
const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'));

const TOOLS: Tool[] = [
    {
        name: 'Playwright',
        file: 'tests/playwright/compare/journeys.spec.ts',
        /**
         * Runs the journeys with Playwright.
         * @param repeat - How often each journey runs.
         * @returns What passed and failed.
         */
        async run(repeat) {
            const report = `${process.cwd()}/${FOLDER}/playwright.json`;
            const config = 'tests/playwright/compare/playwright.config.ts';
            await start(['playwright', 'test', '-c', config, `--repeat-each=${repeat}`], { REPORT: report });
            const text = readFileSync(report, 'utf8');
            const { stats } = JSON.parse(text) as { stats: { expected: number; unexpected: number } };
            const errors = [...text.matchAll(/"message": "(Error[^"]{0,200})/g)].map(([, message]) => message);
            return { passed: stats.expected, failed: stats.unexpected, errors };
        },
    },
    {
        name: 'Cypress',
        file: 'cypress/compare/journeys.cy.ts',
        /**
         * Runs the journeys with Cypress.
         * @param repeat - How often each journey runs.
         * @returns What passed and failed.
         */
        async run(repeat) {
            process.env.REPEAT = String(repeat); // read by the config
            const results = await cypress.run({
                browser: 'chrome',
                configFile: 'cypress/compare/cypress.config.ts',
                config: { e2e: { baseUrl: URL } },
            });
            if (!('runs' in results)) throw new Error(results.message);
            const errors = results.runs.flatMap((run) => run.tests.flatMap((test) => test.displayError ?? []));
            return { passed: results.totalPassed, failed: results.totalFailed, errors };
        },
    },
    {
        name: 'Selenium',
        file: 'tests/selenium/compare/journeys.test.ts',
        /**
         * Runs the journeys with Selenium.
         * @param repeat - How often each journey runs.
         * @returns What passed and failed.
         */
        async run(repeat) {
            const report = `${FOLDER}/selenium.json`;
            const options = ['--no-config', '--node-option', 'import=tsx', '--timeout', '60000', '--reporter', 'json'];
            await start(['mocha', ...options, '--reporter-option', `output=${report}`, this.file], {
                REPEAT: String(repeat),
            });
            const { stats, failures } = read(report) as {
                stats: { passes: number; failures: number };
                failures: { fullTitle: string; err: { message: string } }[];
            };
            const errors = failures.map(({ fullTitle, err }) => `${fullTitle}: ${err.message}`);
            return { passed: stats.passes, failed: stats.failures, errors };
        },
    },
];

/**
 * Measures how long a piece of work takes.
 * @param work - What to time.
 * @returns Its answer and the seconds it took.
 */
async function timed<T>(work: () => Promise<T>) {
    const started = performance.now();
    const answer = await work();
    return { answer, seconds: (performance.now() - started) / 1000 };
}

/**
 * Counts the lines of a file that are neither blank nor comment.
 * @param file - Path of the file.
 * @returns Number of lines.
 */
const codeLines = (file: string) =>
    readFileSync(file, 'utf8')
        .split('\n')
        .filter((line) => line.trim() && !/^(\/\/|\/?\*)/.test(line.trim())).length;

const repeat = Number(process.env.REPEAT ?? 50);
mkdirSync(FOLDER, { recursive: true });

const starts = new Map(TOOLS.map(({ name }) => [name, [] as number[]]));
for (let round = 0; round < STARTS; round += 1) {
    for (const tool of TOOLS) {
        const { name } = tool;
        const { answer, seconds } = await timed(() => tool.run(1));
        if (answer.failed || answer.passed !== JOURNEYS) throw new Error(`${name}: ${JSON.stringify(answer)}`);
        starts.get(name)!.push(seconds);
    }
}

const rows = [];
for (const tool of TOOLS) {
    const { answer, seconds } = await timed(() => tool.run(repeat));
    if (answer.passed + answer.failed !== repeat * JOURNEYS) throw new Error(`${tool.name} did not run every journey`);
    const [, median] = starts.get(tool.name)!.toSorted((a, b) => a - b);
    rows.push({
        tool: tool.name,
        once: median,
        each: seconds / (repeat * JOURNEYS),
        lines: codeLines(tool.file),
        ...answer,
    });
}

writeFileSync(`${FOLDER}/results.json`, JSON.stringify(rows, null, 4));
console.log(`\n### Ten journeys in installed Chrome, ${repeat} times each\n`);
console.log('| Tool | Ten journeys, from a cold start | One journey in a long run | Failed | Lines of code |');
console.log('| --- | ---: | ---: | ---: | ---: |');
for (const { tool, once, each, failed, lines } of rows) {
    console.log(
        `| ${tool} | ${once.toFixed(1)} s | ${each.toFixed(2)} s | ${failed} of ${repeat * JOURNEYS} | ${lines} |`,
    );
}
for (const { tool, errors } of rows.filter(({ failed }) => failed)) {
    console.log(`\n${tool} failed with:\n`);
    for (const error of errors.slice(0, 10)) console.log(`- ${error.split('\n')[0].slice(0, 300)}`);
}

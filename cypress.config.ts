import { appendFileSync } from 'node:fs';
import codeCoverage from '@cypress/code-coverage/task';
import { defineConfig } from 'cypress';

export default defineConfig({
    retries: { runMode: 1, openMode: 0 },
    e2e: {
        baseUrl: 'http://localhost:4320',
        specPattern: 'cypress/e2e/**/*.cy.ts',
        /**
         * Wires coverage collection and the report of flaky tests into the run.
         * @param on - Registers tasks and run hooks.
         * @param config - The resolved configuration.
         * @returns The configuration, with coverage collection and flaky-test reporting added.
         */
        setupNodeEvents(on, config) {
            codeCoverage(on, config);
            on('after:run', (results) => {
                if (!('runs' in results)) return;

                const flaky = results.runs.flatMap((run) =>
                    run.tests
                        .filter((test) => test.state === 'passed' && test.attempts.length > 1)
                        .map((test) => ({
                            spec: run.spec.relative,
                            title: test.title.join(' > '),
                            attempts: test.attempts.length,
                        })),
                );
                if (!flaky.length) return;

                const lines = [
                    '### Flaky Cypress tests',
                    '',
                    '| Spec | Test | Attempts |',
                    '| --- | --- | --- |',
                    ...flaky.map((item) => `| \`${item.spec}\` | ${item.title} | ${item.attempts} |`),
                    '',
                ];
                for (const item of flaky) {
                    console.warn(
                        `::warning file=${item.spec},title=Flaky Cypress test::${item.title} passed on attempt ${item.attempts}`,
                    );
                }
                if (process.env.GITHUB_STEP_SUMMARY) {
                    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join('\n')}\n`);
                }
                if (process.env.CI) {
                    throw new Error(`${flaky.length} flaky Cypress test(s) passed only on retry`);
                }
            });
            return config;
        },
    },
});

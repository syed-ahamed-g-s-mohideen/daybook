import codeCoverage from '@cypress/code-coverage/task';
import { defineConfig } from 'cypress';

export default defineConfig({
    allowCypressEnv: false,
    retries: { runMode: 1, openMode: 0 },
    e2e: {
        baseUrl: 'http://localhost:4320',
        specPattern: 'cypress/e2e/**/*.cy.ts',
        /**
         * @param on - Registers tasks.
         * @param config - The resolved configuration.
         * @returns The configuration, with coverage collection added.
         */
        setupNodeEvents(on, config) {
            codeCoverage(on, config);
            return config;
        },
    },
});

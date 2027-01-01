import { defineConfig } from 'cypress';

// Run by scripts/compare-tools.ts, on the Chrome that is installed, like the other two tools.
export default defineConfig({
    retries: 0,
    expose: { repeat: Number(process.env.REPEAT) },
    video: false,
    screenshotOnRunFailure: false,
    viewportWidth: 1280,
    viewportHeight: 900,
    e2e: {
        specPattern: 'cypress/compare/*.cy.ts',
        supportFile: false,
        /**
         * Keeps the pages still, so that no journey waits for an animation.
         * @param on - Registers run hooks.
         */
        setupNodeEvents(on) {
            on('before:browser:launch', (_browser, options) => {
                options.args.push('--force-prefers-reduced-motion');
                return options;
            });
        },
    },
});

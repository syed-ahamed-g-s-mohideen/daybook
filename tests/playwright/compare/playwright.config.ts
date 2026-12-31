import { defineConfig } from '@playwright/test';

// Run by scripts/compare-tools.ts, on the Chrome that is installed, like the other two tools.
export default defineConfig({
    testDir: '.',
    workers: 1,
    retries: 0,
    reporter: [['json', { outputFile: process.env.REPORT }]],
    outputDir: '../../../test-results/compare/playwright',
    use: {
        baseURL: process.env.BASE_URL,
        channel: 'chrome',
        viewport: { width: 1280, height: 900 },
        contextOptions: { reducedMotion: 'reduce' },
    },
});

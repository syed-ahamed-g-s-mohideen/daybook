import { defineConfig, devices } from '@playwright/test';

const SERVER = 'http://localhost:4330';
// DEMO_URL points the demo tests at the published page instead of a local build.
const LIVE = process.env.DEMO_URL;
const DEMO = LIVE ?? 'http://localhost:4311';
const CI = !!process.env.CI;
// Serves the build that Cypress has made to count coverage, and adds what these tests reach to its report.
const COVERAGE = !!process.env.COVERAGE;

export default defineConfig({
    testDir: 'tests/playwright',
    fullyParallel: true,
    forbidOnly: CI,
    failOnFlakyTests: CI,
    retries: CI ? 1 : 0,
    workers: CI ? 2 : 3,
    reporter: [
        ['list'],
        ['html', { open: 'never' }],
        ...(CI ? ([['github'], ['json', { outputFile: 'test-results/playwright.json' }]] as const) : []),
    ],
    use: {
        baseURL: SERVER,
        testIdAttribute: 'data-test',
        // With the fixed clock in the fixtures, "today" is the same date on every machine.
        timezoneId: 'UTC',
        contextOptions: { reducedMotion: 'reduce' },
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
    },
    projects: [
        { name: 'api', testDir: 'tests/playwright/api' },
        { name: 'chromium', testDir: 'tests/playwright/ui', use: devices['Desktop Chrome'] },
        { name: 'firefox', testDir: 'tests/playwright/ui', use: devices['Desktop Firefox'] },
        { name: 'webkit', testDir: 'tests/playwright/ui', use: devices['Desktop Safari'] },
        { name: 'phone', testDir: 'tests/playwright/ui', use: devices['Pixel 7'] },
        {
            name: 'motion', // the page turns themselves, which every other project leaves out
            testDir: 'tests/playwright/motion',
            timeout: 90_000, // a machine with no graphics card draws the turning paper in software
            use: { ...devices['Desktop Chrome'], contextOptions: { reducedMotion: 'no-preference' } },
        },
        { name: 'accessibility', testDir: 'tests/playwright/a11y', use: devices['Desktop Chrome'] },
        { name: 'demo', testDir: 'tests/playwright/demo', use: { ...devices['Desktop Chrome'], baseURL: DEMO } },
    ],
    webServer: LIVE
        ? []
        : COVERAGE
          ? { command: 'npx tsx server/main.ts 4330 dist-coverage localhost data/playwright', url: SERVER }
          : [
                {
                    command: 'npm run build && npx tsx server/main.ts 4330 dist',
                    url: SERVER,
                    env: { DATA_DIR: 'data/playwright' },
                    reuseExistingServer: !CI,
                    timeout: 180_000,
                },
                {
                    command: 'npm run build:demo && npx vite preview --mode demo --outDir ../dist-demo --port 4311',
                    url: DEMO,
                    reuseExistingServer: !CI,
                    timeout: 180_000,
                },
            ],
});

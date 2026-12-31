import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        include: ['tests/unit/**/*.test.ts'],
        coverage: {
            provider: 'istanbul',
            include: ['shared/**/*.ts', 'server/**/*.ts', 'web/src/foldGeometry.ts', 'web/src/utils/**/*.ts'],
            // The entry that only starts the server.
            exclude: ['server/main.ts'],
            reporter: ['text', 'html', 'json-summary'],
            reportsDirectory: 'coverage/unit',
            thresholds: { 100: true },
        },
    },
});

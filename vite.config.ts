import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import istanbul from 'vite-plugin-istanbul';

/**
 * @param path - Path from the project root.
 * @returns The full path.
 */
const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// Modes: "production" talks to the server, "coverage" is the same with the code instrumented, and
// "demo" runs the API inside the page.
export default defineConfig(({ mode }) => ({
    root: 'web',
    base: './',
    resolve: {
        alias: { '#transport': at(mode === 'demo' ? './server/browser.ts' : './web/src/transport.ts') },
    },
    plugins: [
        tailwindcss(),
        mode === 'coverage' &&
            istanbul({ cwd: at('.'), include: 'web/src/**', extension: ['.ts', '.tsx'], forceBuildInstrument: true }),
    ],
    build: { outDir: at({ demo: './dist-demo', coverage: './dist-coverage' }[mode] ?? './dist'), emptyOutDir: true },
    server: { port: 5173, proxy: { '/api': 'http://localhost:4310' } },
    preview: { port: 4311, strictPort: true },
}));

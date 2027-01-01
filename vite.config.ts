import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import istanbul from 'vite-plugin-istanbul';

/**
 * Resolves a path that is given from this config.
 * @param path - Path relative to the repository.
 * @returns The absolute path.
 */
const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// "production" uses the server, "coverage" is instrumented, "demo" runs the API in the page.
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
    server: {
        port: 5173,
        // The server refuses other origins, so it must know the page's.
        proxy: { '/api': { target: 'http://localhost:4310', changeOrigin: false } },
    },
    preview: { port: 4311, strictPort: true },
}));

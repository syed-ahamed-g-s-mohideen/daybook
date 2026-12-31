import { fileStore } from './fileStore';
import { startServer } from './node';

const [
    port = process.env.PORT ?? '4310',
    webRoot = 'dist',
    host = process.env.HOST ?? 'localhost',
    folder = process.env.DATA_DIR ?? 'data',
] = process.argv.slice(2);

startServer(fileStore(folder), webRoot, Number(port), host);
console.log(`Daybook is on http://${host}:${port}`);

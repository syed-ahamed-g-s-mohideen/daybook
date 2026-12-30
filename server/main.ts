import { fileStore } from './fileStore';
import { startServer } from './node';

const [port = process.env.PORT ?? '4310', webRoot = 'dist'] = process.argv.slice(2);
const host = process.env.HOST ?? 'localhost';

startServer(fileStore(process.env.DATA_DIR ?? 'data'), webRoot, Number(port), host);
console.log(`Daybook is on http://${host}:${port}`);

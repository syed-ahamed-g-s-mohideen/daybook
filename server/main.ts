import { fileStore } from './fileStore';
import { startServer } from './node';

const [port = process.env.PORT ?? '4310', webRoot = 'dist'] = process.argv.slice(2);

startServer(fileStore(process.env.DATA_DIR ?? 'data'), webRoot, Number(port));
console.log(`Daybook is on http://localhost:${port}`);

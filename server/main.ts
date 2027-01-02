import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { localDate } from '../shared/dates';
import { fileStore } from './fileStore';
import { startServer } from './node';
import { sampleData } from './sample';
import { sqliteAccounts } from './sqliteAccounts';

const [
    port = process.env.PORT ?? '4310',
    webRoot = 'dist',
    host = process.env.HOST ?? 'localhost',
    folder = process.env.DATA_DIR ?? 'data',
] = process.argv.slice(2);

const store = fileStore(folder);
// The first run of the app itself starts the Admin book with the sample data; test servers start empty.
if (folder === 'data' && !existsSync(join(folder, 'default.json'))) {
    store.write('default', sampleData(localDate(new Date())));
}
startServer(store, sqliteAccounts(join(folder, 'accounts.db')), webRoot, Number(port), host);
console.log(`Daybook is on http://${host}:${port}`);

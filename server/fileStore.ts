import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseData, type Store } from './store';

/**
 * One JSON file for each workspace. The app checks workspace names before they reach here.
 * @param folder - Where the files are kept.
 * @returns The store.
 */
export function fileStore(folder: string): Store {
    mkdirSync(folder, { recursive: true });

    return {
        read(workspace) {
            const file = join(folder, `${workspace}.json`);

            return parseData(existsSync(file) ? readFileSync(file, 'utf8') : undefined);
        },
        write(workspace, data) {
            writeFileSync(join(folder, `${workspace}.json`), JSON.stringify(data, null, 2));
        },
    };
}

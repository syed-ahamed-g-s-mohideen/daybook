import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseData, type Store } from './store';

/**
 * One JSON file for each workspace. Writes go through a sibling temporary file and atomic rename so an
 * interrupted save cannot empty or truncate an existing data file.
 * @param folder - Where the files are kept.
 * @returns The store.
 */
export function fileStore(folder: string): Store {
    mkdirSync(folder, { recursive: true });

    return {
        /**
         * Reads the data of a workspace from its file.
         * @param workspace - Name of the workspace.
         * @returns The saved data, or an empty set when there is no file.
         * @throws {Error} When the file is there but empty.
         */
        read(workspace) {
            const file = join(folder, `${workspace}.json`);
            if (!existsSync(file)) return parseData(undefined);

            const text = readFileSync(file, 'utf8');
            if (!text.trim()) throw new Error(`Saved data file is empty: ${file}`);
            return parseData(text);
        },
        /**
         * Saves the data of a workspace, so that a reader sees either the old file or the new one.
         * @param workspace - Name of the workspace.
         * @param data - What to keep.
         */
        write(workspace, data) {
            const file = join(folder, `${workspace}.json`);
            const temp = join(folder, `.${workspace}.${process.pid}.tmp`);

            writeFileSync(temp, JSON.stringify(data, null, 2));
            renameSync(temp, file);
        },
    };
}

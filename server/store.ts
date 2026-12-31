import { emptyData, type Data } from '../shared/schemas';

/**
 * Where each workspace's data is kept.
 */
export interface Store {
    read(workspace: string): Data;
    write(workspace: string, data: Data): void;
}

// An older save may lack some lists.
/**
 * Reads saved data, filling in what an older version did not save.
 * @param text - The saved JSON, or nothing.
 * @returns The data.
 */
export function parseData(text: string | null | undefined): Data {
    return { ...emptyData(), ...(text ? (JSON.parse(text) as Partial<Data>) : {}) };
}

/**
 * Makes a store that keeps the data in memory.
 * @returns A store that lasts as long as the process, for tests.
 */
export function memoryStore(): Store {
    const saved = new Map<string, string>();

    return {
        /**
         * Reads the data of a workspace.
         * @param workspace - Name of the workspace.
         * @returns Its data.
         */
        read: (workspace) => parseData(saved.get(workspace)),
        /**
         * Saves the data of a workspace.
         * @param workspace - Name of the workspace.
         * @param data - What to keep.
         */
        write: (workspace, data) => {
            saved.set(workspace, JSON.stringify(data));
        },
    };
}

/**
 * Makes a store over a key and text storage, such as the one of a browser.
 * @param storage - Holds each workspace's data as text.
 * @param firstVisit - What a workspace starts with if nothing was ever saved. An emptied one was saved.
 * @returns A store over that text.
 */
export function browserStore(
    storage: Pick<Storage, 'getItem' | 'setItem'>,
    firstVisit?: (workspace: string) => Data,
): Store {
    /**
     * Names the entry that holds a workspace.
     * @param workspace - Name of the workspace.
     * @returns The key.
     */
    const key = (workspace: string) => `daybook:${workspace}`;
    /**
     * Saves the data of a workspace as text.
     * @param workspace - Name of the workspace.
     * @param data - What to keep.
     */
    const write = (workspace: string, data: Data) => {
        storage.setItem(key(workspace), JSON.stringify(data));
    };

    return {
        /**
         * Reads a workspace, and saves what it starts with on the first visit.
         * @param workspace - Name of the workspace.
         * @returns Its data.
         */
        read: (workspace) => {
            if (firstVisit && storage.getItem(key(workspace)) === null) write(workspace, firstVisit(workspace));

            return parseData(storage.getItem(key(workspace)));
        },
        write,
    };
}

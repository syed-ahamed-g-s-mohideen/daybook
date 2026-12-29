import { emptyData, type Data } from '../shared/schemas';

/** Where each workspace's data is kept. */
export interface Store {
    read(workspace: string): Data;
    write(workspace: string, data: Data): void;
}

// An older save may lack some lists.
export function parseData(text: string | null | undefined): Data {
    return { ...emptyData(), ...(text ? (JSON.parse(text) as Partial<Data>) : {}) };
}

/**
 * @returns A store that lasts as long as the process, for tests.
 */
export function memoryStore(): Store {
    const saved = new Map<string, string>();

    return {
        read: (workspace) => parseData(saved.get(workspace)),
        write: (workspace, data) => void saved.set(workspace, JSON.stringify(data)),
    };
}

/**
 * @param storage - Holds each workspace's data as text.
 * @param firstVisit - What a workspace starts with if nothing was ever saved. An emptied one was saved.
 * @returns A store over that text.
 */
export function browserStore(
    storage: Pick<Storage, 'getItem' | 'setItem'>,
    firstVisit?: (workspace: string) => Data,
): Store {
    const key = (workspace: string) => `daybook:${workspace}`;
    const write = (workspace: string, data: Data) => storage.setItem(key(workspace), JSON.stringify(data));

    return {
        read: (workspace) => {
            if (firstVisit && storage.getItem(key(workspace)) === null) write(workspace, firstVisit(workspace));

            return parseData(storage.getItem(key(workspace)));
        },
        write,
    };
}

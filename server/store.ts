import { emptyData, type Data } from '../shared/schemas';

/** Where each workspace's data is kept. */
export interface Store {
    read(workspace: string): Data;
    write(workspace: string, data: Data): void;
}

/**
 * @param text - Saved data, if any.
 * @returns The data, filling in anything an older save lacks.
 */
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
 * @param storage - The browser's storage.
 * @returns A store that stays on this device.
 */
export function browserStore(storage: Pick<Storage, 'getItem' | 'setItem'>): Store {
    return {
        read: (workspace) => parseData(storage.getItem(`daybook:${workspace}`)),
        write: (workspace, data) => storage.setItem(`daybook:${workspace}`, JSON.stringify(data)),
    };
}

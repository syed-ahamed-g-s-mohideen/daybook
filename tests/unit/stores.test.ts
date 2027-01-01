import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fileStore } from '../../server/fileStore';
import { browserStore, memoryStore, parseData, type Store } from '../../server/store';
import { emptyData, type Data } from '../../shared/schemas';
import { tempFolder } from './helpers';

/**
 * Makes text storage in memory, like the one of a browser.
 * @returns Its getter and setter.
 */
const fakeStorage = () => {
    const saved = new Map<string, string>();

    return {
        /**
         * Reads an entry.
         * @param key - Entry name.
         * @returns Its text, or null.
         */
        getItem: (key: string) => saved.get(key) ?? null,
        /**
         * Keeps an entry.
         * @param key - Entry name.
         * @param value - Text to keep.
         */
        setItem: (key: string, value: string) => {
            saved.set(key, value);
        },
    };
};

const note = { id: 'n1', title: 'Kept', body: '', pinned: false };

let folder: ReturnType<typeof tempFolder>;

beforeEach(() => {
    folder = tempFolder();
});
afterEach(() => folder.remove());

describe.each<[string, () => Store]>([
    ['memory store', () => memoryStore()],
    ['browser store', () => browserStore(fakeStorage())],
    ['file store', () => fileStore(folder.path)],
])('%s', (_, create) => {
    it('starts a new workspace with empty data', () => {
        expect(create().read('new')).toEqual(emptyData());
    });

    it('returns what was written', () => {
        const store = create();
        const data: Data = { ...emptyData(), settings: { currency: 'EUR' }, notes: [note] };

        store.write('one', data);

        expect(store.read('one')).toEqual(data);
    });

    it('keeps workspaces apart', () => {
        const store = create();

        store.write('one', { ...emptyData(), notes: [note] });

        expect(store.read('two')).toEqual(emptyData());
    });

    it('does not keep a change that was never written', () => {
        const store = create();

        store.read('one').notes.push(note);

        expect(store.read('one').notes).toEqual([]);
    });

    it('fills in the lists an older save does not have', () => {
        const store = create();

        store.write('old', { notes: [note] } as unknown as Data);

        expect(store.read('old')).toEqual({ ...emptyData(), notes: [note] });
    });
});

describe('file store', () => {
    it('creates its folder and keeps one file for each workspace', () => {
        const nested = join(folder.path, 'a', 'b');

        fileStore(nested).write('one', emptyData());

        expect(readdirSync(nested)).toEqual(['one.json']);
    });

    it('still has the data after a restart', () => {
        fileStore(folder.path).write('one', { ...emptyData(), notes: [note] });

        expect(fileStore(folder.path).read('one').notes).toEqual([note]);
    });

    it.each(['', ' \n'])(
        'throws when an existing data file is empty (%j) instead of opening an empty workspace',
        (text) => {
            writeFileSync(join(folder.path, 'broken.json'), text);

            expect(() => fileStore(folder.path).read('broken')).toThrow('Saved data file is empty');
        },
    );

    it('leaves the existing file readable when writing the temporary file fails mid-save', () => {
        const store = fileStore(folder.path);
        store.write('safe', { ...emptyData(), notes: [note] });

        // Block the sibling temp file path with a directory so writeFileSync fails before rename.
        mkdirSync(join(folder.path, `.safe.${process.pid}.tmp`));

        expect(() => store.write('safe', emptyData())).toThrow();
        expect(store.read('safe').notes).toEqual([note]);
    });
});

describe('data saved before the journal', () => {
    it('loads with an empty journal beside what was saved', () => {
        const old: Partial<Data> = { ...emptyData(), notes: [note] };
        delete old.journal;
        writeFileSync(join(folder.path, 'old.json'), JSON.stringify(old));

        expect(fileStore(folder.path).read('old')).toEqual({ ...emptyData(), notes: [note], journal: [] });
    });
});

describe('browser store', () => {
    it('names its entries after the app and the workspace', () => {
        const storage = fakeStorage();

        browserStore(storage).write('one', emptyData());

        expect(JSON.parse(storage.getItem('daybook:one')!)).toEqual(emptyData());
    });
});

describe('parseData', () => {
    it.each([undefined, null, ''])('treats %j as nothing saved', (text) => {
        expect(parseData(text)).toEqual(emptyData());
    });
});

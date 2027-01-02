/**
 * Keeps what is typed until the server has it, one day at a time.
 */
import type { JournalEntry } from '../../../shared/schemas';

export type Draft = Omit<JournalEntry, 'date'>;
export type SaveState = 'saving' | 'saved' | 'failed';
export type Unsaved = { workspace: string; date: string; draft: Draft; state: SaveState; problem: string };
export type Sent = { workspace: string; entry: JournalEntry };

type Item = Unsaved & { owner: string; timer?: ReturnType<typeof setTimeout>; sending?: Promise<void> };

/**
 * Makes a saver that sends each day's words after a pause in typing.
 * @param send - Stores one entry of a profile, in the book of the account that wrote it.
 * @param delay - Pause in milliseconds before sending.
 * @param owner - Names who is signed in. What one account could not save waits for it, unseen by the next one.
 * @returns The saver.
 */
export function createSaver(
    send: (workspace: string, entry: JournalEntry, account: string) => Promise<unknown>,
    delay: number,
    owner: () => string,
) {
    const items = new Map<string, Item>();
    const listeners = new Set<(sent?: Sent) => void>();
    /**
     * Names the day of a profile.
     * @param workspace - Id of the profile.
     * @param date - The day.
     * @returns The key.
     */
    const keyOf = (workspace: string, date: string) => `${owner()} ${workspace} ${date}`;
    /**
     * Tells the listeners that something changed.
     * @param sent - The entry that the server has just taken.
     * @returns Nothing.
     */
    const tell = (sent?: Sent) => listeners.forEach((listener) => listener(sent));

    /**
     * Sends a day until the server has its newest words, one request at a time.
     * @param item - What is typed there.
     */
    const deliver = async (item: Item) => {
        try {
            let draft: Draft;
            do {
                clearTimeout(item.timer);
                draft = item.draft;
                const entry = { date: item.date, ...draft };
                await send(item.workspace, entry, item.owner);
                tell({ workspace: item.workspace, entry });
            } while (draft !== item.draft);
            item.state = 'saved';
        } catch (error) {
            item.state = 'failed';
            item.problem = (error as Error).message;
        }
        item.sending = undefined;
        tell();
    };

    /**
     * Sends a day now, or waits for the request that is on its way.
     * @param key - The day.
     * @returns Once the server has answered.
     */
    const save = (key: string) => {
        const item = items.get(key)!;
        clearTimeout(item.timer);
        item.state = 'saving';
        item.sending ??= deliver(item);
        tell();
        return item.sending;
    };

    /**
     * Finds the days of one profile, or of all.
     * @param workspace - Id of the profile, if only one.
     * @returns Their keys and what is typed there.
     */
    const days = (workspace?: string) =>
        [...items].filter(
            ([, item]) => item.owner === owner() && (workspace === undefined || item.workspace === workspace),
        );

    /**
     * Sends at once whatever the server does not have.
     * @param workspace - Id of the profile, if only one.
     * @returns Once the server has answered.
     */
    const flush = async (workspace?: string) => {
        await Promise.all(
            days(workspace)
                .filter(([, item]) => item.state !== 'saved')
                .map(([key]) => save(key)),
        );
    };

    return {
        flush,
        /**
         * Takes what was typed for a day.
         * @param workspace - Id of the profile.
         * @param date - The day.
         * @param draft - Words and mood.
         */
        edit(workspace: string, date: string, draft: Draft) {
            const key = keyOf(workspace, date);
            const item: Item = items.get(key) ?? {
                owner: owner(),
                workspace,
                date,
                draft,
                state: 'saving',
                problem: '',
            };
            clearTimeout(item.timer);
            item.draft = draft;
            item.state = 'saving';
            // Someone else may have signed in by then; the words wait for their own writer.
            item.timer = setTimeout(() => void (item.owner === owner() && save(key)), delay);
            items.set(key, item);
            tell();
        },
        /**
         * What was typed for a day.
         * @param workspace - Id of the profile.
         * @param date - The day.
         * @returns It, if anything was typed since the app opened.
         */
        read: (workspace: string, date: string): Unsaved | undefined => items.get(keyOf(workspace, date)),
        /**
         * The days that could not be saved.
         * @param workspace - Id of the profile.
         * @returns Them.
         */
        failed: (workspace: string): Unsaved[] =>
            days(workspace)
                .map(([, item]) => item)
                .filter((item) => item.state === 'failed'),
        /**
         * Whether closing now would lose words.
         * @returns True when the server does not have everything.
         */
        isUnsaved: () => days().some(([, item]) => item.state !== 'saved'),
        /**
         * Makes a change that replaces the profile's data, so that no earlier words come back after it.
         * @param workspace - Id of the profile.
         * @param change - Replaces the data.
         */
        async replace(workspace: string, change: () => Promise<unknown>) {
            await flush(workspace);
            await change();
            for (const [key, item] of days(workspace)) {
                clearTimeout(item.timer);
                items.delete(key);
            }
            tell();
        },
        /**
         * Listens for changes.
         * @param listener - Hears of each change, with the entry once the server has it.
         * @returns Stops listening.
         */
        subscribe(listener: (sent?: Sent) => void) {
            listeners.add(listener);
            return () => void listeners.delete(listener);
        },
    };
}

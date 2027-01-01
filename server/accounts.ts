/**
 * A person who can sign in. The password is kept only as its salted hash.
 */
export type Account = { id: number; username: string; email: string; salt: string; hash: string };

/**
 * Where accounts and their sessions are kept. A session is named by the digest of its token, never by the token.
 */
export interface Accounts {
    find(field: 'username' | 'email', value: string): Account | undefined;
    add(account: Omit<Account, 'id'>): Account;
    open(session: string, account: number, expires: number): void;
    owner(session: string, now: number): Account | undefined;
    close(session: string): void;
}

type Saved = { accounts: Account[]; sessions: Record<string, { account: number; expires: number }> };

export const ACCOUNTS_KEY = 'daybook:accounts';

/**
 * Keeps the accounts as one text, in storage such as that of a browser.
 * @param storage - Holds the text.
 * @returns The accounts.
 */
export function storageAccounts(storage: Pick<Storage, 'getItem' | 'setItem'>): Accounts {
    /**
     * Reads everything that is kept.
     * @returns It, or nothing at all on the first visit.
     */
    const read = (): Saved => JSON.parse(storage.getItem(ACCOUNTS_KEY) ?? '{"accounts":[],"sessions":{}}') as Saved;
    /**
     * Changes what is kept.
     * @param change - Makes the change.
     */
    const update = (change: (saved: Saved) => void) => {
        const saved = read();

        change(saved);
        storage.setItem(ACCOUNTS_KEY, JSON.stringify(saved));
    };

    return {
        /**
         * Finds an account, whatever the case of the letters.
         * @param field - What is looked at.
         * @param value - What it must be.
         * @returns The account, if there is one.
         */
        find: (field, value) => read().accounts.find((account) => account[field].toLowerCase() === value.toLowerCase()),
        /**
         * Keeps a new account.
         * @param account - The account.
         * @returns It with its number.
         */
        add(account) {
            const added = { ...account, id: read().accounts.length + 1 };

            update((saved) => saved.accounts.push(added));
            return added;
        },
        /**
         * Starts a session.
         * @param session - Digest of its token.
         * @param account - Number of the account.
         * @param expires - When it ends, in milliseconds.
         */
        open(session, account, expires) {
            update((saved) => {
                saved.sessions[session] = { account, expires };
            });
        },
        /**
         * Finds whose session this is.
         * @param session - Digest of its token.
         * @param now - The time, in milliseconds.
         * @returns The account, if the session is open.
         */
        owner(session, now) {
            const { accounts, sessions } = read();
            const open = sessions[session];

            return open && open.expires > now ? accounts.find((account) => account.id === open.account) : undefined;
        },
        /**
         * Ends a session.
         * @param session - Digest of its token.
         */
        close(session) {
            update((saved) => {
                delete saved.sessions[session];
            });
        },
    };
}

/**
 * Keeps the accounts in memory.
 * @returns Accounts that last as long as the process, for tests.
 */
export function memoryAccounts(): Accounts {
    const saved = new Map<string, string>();

    return storageAccounts({
        /**
         * Reads a text.
         * @param key - Its name.
         * @returns It, if it was saved.
         */
        getItem: (key) => saved.get(key) ?? null,
        /**
         * Saves a text.
         * @param key - Its name.
         * @param value - The text.
         */
        setItem: (key, value) => {
            saved.set(key, value);
        },
    });
}

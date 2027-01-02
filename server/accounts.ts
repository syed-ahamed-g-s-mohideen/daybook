/**
 * A person who can sign in. The password is kept only as its salted hash, and the recovery code only as its digest.
 * `kept` is 1 once the person has said that the code is written down.
 */
export type Account = {
    id: number;
    username: string;
    email: string;
    salt: string;
    hash: string;
    recovery: string | null;
    kept: 0 | 1;
};

/**
 * Wrong tries in a row for one name, and the time in milliseconds before which there is no other try.
 */
export type Tries = { wrong: number; until: number };

/**
 * Where accounts and their sessions are kept. A session is named by the digest of its token, never by the token.
 */
export interface Accounts {
    find(field: 'username' | 'email', value: string): Account | undefined;
    add(account: Omit<Account, 'id'>): Account;
    setPassword(id: number, salt: string, hash: string): void;
    setRecovery(id: number, recovery: string | null, kept: 0 | 1): void;
    tries(name: string): Tries | undefined;
    setTries(name: string, tries: Tries): void;
    forgetTries(name: string): void;
    forgetOld(now: number, triesBefore: number): void;
    open(session: string, account: number, expires: number): void;
    owner(session: string, now: number): Account | undefined;
    close(session: string): void;
}

type Saved = {
    accounts: Account[];
    sessions: Record<string, { account: number; expires: number }>;
    tries: Record<string, Tries>;
};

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
    const read = (): Saved => ({
        accounts: [],
        sessions: {},
        tries: {}, // not there in what was saved before tries were counted
        ...(JSON.parse(storage.getItem(ACCOUNTS_KEY) ?? '{}') as Partial<Saved>),
    });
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
         * Gives an account another password, and ends every session that the old one opened.
         * @param id - Number of the account.
         * @param salt - Salt of the new password.
         * @param hash - Hash of the new password.
         */
        setPassword(id, salt, hash) {
            update((saved) => {
                Object.assign(
                    saved.accounts.find((account) => account.id === id)!,
                    { salt, hash },
                );
                saved.sessions = Object.fromEntries(
                    Object.entries(saved.sessions).filter(([, { account }]) => account !== id),
                );
            });
        },
        /**
         * Keeps the recovery code of an account.
         * @param id - Number of the account.
         * @param recovery - Digest of the code.
         * @param kept - Whether the person has written it down.
         */
        setRecovery(id, recovery, kept) {
            update((saved) => {
                Object.assign(
                    saved.accounts.find((account) => account.id === id)!,
                    { recovery, kept },
                );
            });
        },
        /**
         * Reads the wrong tries for a name.
         * @param name - What was tried.
         * @returns They, if there are any.
         */
        tries: (name) => read().tries[name],
        /**
         * Keeps the wrong tries for a name.
         * @param name - What was tried.
         * @param tries - How many, and until when there is no other.
         */
        setTries(name, tries) {
            update((saved) => {
                saved.tries[name] = tries;
            });
        },
        /**
         * Forgets the wrong tries for a name.
         * @param name - What was tried.
         */
        forgetTries(name) {
            update((saved) => {
                delete saved.tries[name];
            });
        },
        /**
         * Drops sessions that are over and tries of long ago.
         * @param now - The time, in milliseconds.
         * @param triesBefore - Tries whose wait ended before this are dropped.
         */
        forgetOld(now, triesBefore) {
            update((saved) => {
                saved.sessions = Object.fromEntries(
                    Object.entries(saved.sessions).filter(([, { expires }]) => expires > now),
                );
                saved.tries = Object.fromEntries(
                    Object.entries(saved.tries).filter(([, { until }]) => until >= triesBefore),
                );
            });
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

import { DatabaseSync } from 'node:sqlite';
import type { Account, Accounts } from './accounts';

/**
 * Keeps accounts and sessions in an SQLite file.
 * @param file - The database, made if it is not there.
 * @returns The accounts.
 */
export function sqliteAccounts(file: string): Accounts {
    const db = new DatabaseSync(file);

    db.exec(`
        CREATE TABLE IF NOT EXISTS accounts (
            id INTEGER PRIMARY KEY,
            username TEXT NOT NULL UNIQUE COLLATE NOCASE,
            email TEXT NOT NULL UNIQUE COLLATE NOCASE,
            salt TEXT NOT NULL,
            hash TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS sessions (
            session TEXT PRIMARY KEY,
            account INTEGER NOT NULL REFERENCES accounts (id),
            expires INTEGER NOT NULL
        );
    `);

    // The column is one of two names fixed here, never text that was sent.
    const byField = {
        username: db.prepare('SELECT * FROM accounts WHERE username = ?'),
        email: db.prepare('SELECT * FROM accounts WHERE email = ?'),
    };
    const insert = db.prepare('INSERT INTO accounts (username, email, salt, hash) VALUES (?, ?, ?, ?)');
    const start = db.prepare('INSERT INTO sessions (session, account, expires) VALUES (?, ?, ?)');
    const owner = db.prepare(
        'SELECT accounts.* FROM accounts JOIN sessions ON sessions.account = accounts.id ' +
            'WHERE session = ? AND expires > ?',
    );
    const end = db.prepare('DELETE FROM sessions WHERE session = ?');

    return {
        /**
         * Finds an account, whatever the case of the letters.
         * @param field - What is looked at.
         * @param value - What it must be.
         * @returns The account, if there is one.
         */
        find: (field, value) => byField[field].get(value) as Account | undefined,
        /**
         * Keeps a new account.
         * @param account - The account.
         * @returns It with its number.
         */
        add(account) {
            const { lastInsertRowid } = insert.run(account.username, account.email, account.salt, account.hash);

            return { ...account, id: Number(lastInsertRowid) };
        },
        /**
         * Starts a session.
         * @param session - Digest of its token.
         * @param account - Number of the account.
         * @param expires - When it ends, in milliseconds.
         */
        open(session, account, expires) {
            start.run(session, account, expires);
        },
        /**
         * Finds whose session this is.
         * @param session - Digest of its token.
         * @param now - The time, in milliseconds.
         * @returns The account, if the session is open.
         */
        owner: (session, now) => owner.get(session, now) as Account | undefined,
        /**
         * Ends a session.
         * @param session - Digest of its token.
         */
        close(session) {
            end.run(session);
        },
    };
}

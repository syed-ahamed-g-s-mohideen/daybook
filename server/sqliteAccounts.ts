import { DatabaseSync } from 'node:sqlite';
import type { Account, Accounts, Tries } from './accounts';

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
        CREATE TABLE IF NOT EXISTS tries (
            name TEXT PRIMARY KEY,
            wrong INTEGER NOT NULL,
            until INTEGER NOT NULL
        );
    `);
    // A database made before there were recovery codes.
    if (!db.prepare("SELECT 1 FROM pragma_table_info('accounts') WHERE name = 'recovery'").get()) {
        db.exec(`
            ALTER TABLE accounts ADD COLUMN recovery TEXT;
            ALTER TABLE accounts ADD COLUMN kept INTEGER NOT NULL DEFAULT 0;
        `);
    }

    // The column is one of two names fixed here, never text that was sent.
    const byField = {
        username: db.prepare('SELECT * FROM accounts WHERE username = ?'),
        email: db.prepare('SELECT * FROM accounts WHERE email = ?'),
    };
    const insert = db.prepare(
        'INSERT INTO accounts (username, email, salt, hash, recovery, kept) VALUES (?, ?, ?, ?, ?, ?)',
    );
    const password = db.prepare('UPDATE accounts SET salt = ?, hash = ? WHERE id = ?');
    const endAll = db.prepare('DELETE FROM sessions WHERE account = ?');
    const recover = db.prepare('UPDATE accounts SET recovery = ?, kept = ? WHERE id = ?');
    const readTries = db.prepare('SELECT wrong, until FROM tries WHERE name = ?');
    const writeTries = db.prepare('INSERT OR REPLACE INTO tries (name, wrong, until) VALUES (?, ?, ?)');
    const dropTries = db.prepare('DELETE FROM tries WHERE name = ?');
    const dropOldSessions = db.prepare('DELETE FROM sessions WHERE expires <= ?');
    const dropOldTries = db.prepare('DELETE FROM tries WHERE until < ?');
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
            const { username, email, salt, hash, recovery, kept } = account;
            const { lastInsertRowid } = insert.run(username, email, salt, hash, recovery, kept);

            return { ...account, id: Number(lastInsertRowid) };
        },
        /**
         * Gives an account another password, and ends every session that the old one opened.
         * @param id - Number of the account.
         * @param salt - Salt of the new password.
         * @param hash - Hash of the new password.
         */
        setPassword(id, salt, hash) {
            password.run(salt, hash, id);
            endAll.run(id);
        },
        /**
         * Keeps the recovery code of an account.
         * @param id - Number of the account.
         * @param recovery - Digest of the code.
         * @param kept - Whether the person has written it down.
         */
        setRecovery(id, recovery, kept) {
            recover.run(recovery, kept, id);
        },
        /**
         * Reads the wrong tries for a name.
         * @param name - What was tried.
         * @returns They, if there are any.
         */
        tries: (name) => readTries.get(name) as Tries | undefined,
        /**
         * Keeps the wrong tries for a name.
         * @param name - What was tried.
         * @param tries - How many, and until when there is no other.
         */
        setTries(name, tries) {
            writeTries.run(name, tries.wrong, tries.until);
        },
        /**
         * Forgets the wrong tries for a name.
         * @param name - What was tried.
         */
        forgetTries(name) {
            dropTries.run(name);
        },
        /**
         * Drops sessions that are over and tries of long ago.
         * @param now - The time, in milliseconds.
         * @param triesBefore - Tries whose wait ended before this are dropped.
         */
        forgetOld(now, triesBefore) {
            dropOldSessions.run(now);
            dropOldTries.run(triesBefore);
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

import type { SignedIn } from '../../shared/account';

// Set before the book of an account is drawn.
let account: SignedIn = { username: '', isOwner: true };

/**
 * Makes what the browser keeps belong to this account from now on.
 * @param next - Who signed in.
 */
export function enterScope(next: SignedIn): void {
    account = next;
}

/**
 * Who is signed in.
 * @returns The account.
 */
export const signedInAs = () => account;

/**
 * Names what the browser keeps for the signed-in account. The Admin keeps the plain names.
 * @param key - Name of the entry.
 * @returns The name for this account.
 */
export const scoped = (key: string) => (account.isOwner ? key : `${key}:${account.username.toLowerCase()}`);

import { z } from 'zod';

/**
 * The account that holds the sample book. It is made when the app first runs, and may be signed in to by anyone.
 */
export const OWNER = { username: 'Admin', password: 'Admin', email: 'admin@example.com' };

/**
 * What a new password must have, each rule with the words that show it.
 */
export const PASSWORD_RULES = [
    { id: 'length', label: 'At least 8 characters', pattern: /^.{8,}$/ },
    { id: 'upper', label: 'A capital letter', pattern: /[A-Z]/ },
    { id: 'lower', label: 'A small letter', pattern: /[a-z]/ },
    { id: 'number', label: 'A number', pattern: /\d/ },
    { id: 'symbol', label: 'A symbol, such as ! or #', pattern: /[^A-Za-z0-9]/ },
];

/**
 * What a new username must look like, with the words that show it.
 */
export const USERNAME_RULE = { label: '3 to 20 letters, numbers, - or _', pattern: /^[A-Za-z0-9_-]{3,20}$/ };

/**
 * Wrong tries in a row before anyone has to wait.
 */
export const FREE_TRIES = 5;

/**
 * Tells how long a name is locked after wrong tries: a minute at first, twice as long each time, an hour at most.
 * @param wrong - Wrong tries in a row.
 * @returns Minutes, 0 while there are tries left.
 */
export const lockMinutes = (wrong: number) => (wrong < FREE_TRIES ? 0 : Math.min(60, 2 ** (wrong - FREE_TRIES)));

const username = z.string().regex(USERNAME_RULE.pattern, USERNAME_RULE.label);
const password = z.string().max(128, 'up to 128 characters');

const newPassword = password.refine(
    (value) => PASSWORD_RULES.every((rule) => rule.pattern.test(value)),
    'does not follow every rule',
);
const knownName = z.string().min(1).max(20);

export const signupInput = z.strictObject({
    username,
    email: z.email('not an email address').max(254),
    password: newPassword,
});

export const loginInput = z.strictObject({ username: knownName, password: password.min(1) });

export const resetInput = z.strictObject({
    username: knownName,
    code: z.string().min(1).max(40),
    password: newPassword,
});

export const signedIn = z.strictObject({ username: z.string(), isOwner: z.boolean() });

/**
 * Who is signed in.
 */
export type SignedIn = z.infer<typeof signedIn>;

export const entered = signedIn.extend({ recoveryCode: z.string().optional() });

/**
 * Who has just signed in, with a recovery code until the person has said that it is written down.
 */
export type Entered = z.infer<typeof entered>;

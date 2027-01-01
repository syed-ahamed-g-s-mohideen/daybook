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

const username = z.string().regex(/^[A-Za-z0-9_-]{3,20}$/, '3 to 20 letters, numbers, - or _');
const password = z.string().max(128, 'up to 128 characters');

export const signupInput = z.strictObject({
    username,
    email: z.email('not an email address').max(254),
    password: password.refine(
        (value) => PASSWORD_RULES.every((rule) => rule.pattern.test(value)),
        'does not follow every rule',
    ),
});

export const loginInput = z.strictObject({ username: z.string().min(1).max(20), password: password.min(1) });

export const signedIn = z.strictObject({ username: z.string(), isOwner: z.boolean() });

/**
 * Who is signed in.
 */
export type SignedIn = z.infer<typeof signedIn>;

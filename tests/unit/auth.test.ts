import { pbkdf2Sync } from 'node:crypto';
import { expect, it } from 'vitest';
import { hashPassword } from '../../server/auth';

it('hashes a password with its salt over 600,000 rounds', async () => {
    const expected = pbkdf2Sync('Passw0rd!', 'salt', 600_000, 32, 'sha256').toString('hex');

    expect(await hashPassword('Passw0rd!', 'salt')).toBe(expected);
});

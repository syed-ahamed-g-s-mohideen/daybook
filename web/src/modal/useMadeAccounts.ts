import type { Account } from '../../../shared/schemas';
import { api } from '../api';
import { useRef } from 'react';

/**
 * Creates the accounts typed into a form.
 * @returns Makes one account.
 */
export function useMadeAccounts() {
    // Kept so a retry does not create them again.
    const madeAccounts = useRef<Partial<Record<'from' | 'to', Account>>>({});

    /**
     * Creates a typed account once.
     * @param side - Which account of the entry it is.
     * @param name - Its name.
     * @param type - Its type.
     * @returns The account.
     */
    const makeAccount = async (side: 'from' | 'to', name: string, type: Account['type']) => {
        const made = madeAccounts.current[side];
        if (made?.name === name) return made;
        const account = made
            ? await api<Account>(`/accounts/${made.id}`, 'PATCH', { name })
            : await api<Account>('/accounts', 'POST', { name, type, opening: 0 });
        madeAccounts.current[side] = account;
        return account;
    };

    return makeAccount;
}

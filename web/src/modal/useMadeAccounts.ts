import type { Account } from '../../../shared/schemas';
import { api } from '../api';
import { useRef } from 'react';

/**
 * Makes the accounts that are typed into a form, and remembers them for the next try.
 * @returns Makes one account.
 */
export function useMadeAccounts() {
    // Accounts made for an entry that was then refused, so that the next try does not make them again.
    const madeAccounts = useRef<Partial<Record<'from' | 'to', Account>>>({});

    /**
     * Makes the account that is typed into the form, or gives the one that an earlier try made.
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

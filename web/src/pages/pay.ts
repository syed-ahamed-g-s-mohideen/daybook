import type { Due } from '../../../shared/budget';
import { localDate } from '../../../shared/dates';
import { api } from '../api';

/**
 * Records today's payment of one due date.
 * @param due - What is being paid.
 * @returns The saved transaction.
 */
export function payDue({ recurringId, name, kind, amount, accountId, category, due }: Due) {
    return api('/transactions', 'POST', {
        date: localDate(new Date()),
        kind,
        amount,
        accountId,
        category,
        note: name,
        recurringId,
        due,
    });
}

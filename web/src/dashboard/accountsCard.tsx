import type { Chapter } from '../book/chapter';
import { displayLabel, iconForAccount } from '../utils/labels';

/**
 * The accounts with their balances.
 * @param chapter - The book and what the pages need of it.
 * @returns What it shows.
 */
export function accountsCard(chapter: Chapter) {
    const { data, meta, waitFor, fmt } = chapter;
    return (
        <section data-test="dash-accounts" className="journal-card flex min-w-0 flex-col rounded-lg p-2.5">
            <h3 className="mb-1.5 font-serif text-[13px] font-bold">Accounts</h3>
            {waitFor('accounts') ? (
                waitFor('accounts')
            ) : data.accounts.length > 0 ? (
                <div className="max-h-[112px] space-y-1.5 overflow-y-auto pr-0.5">
                    {data.accounts.map((acc) => (
                        <div
                            key={acc.id}
                            className="flex items-center justify-between gap-2 rounded-md border border-[var(--paper-border)] px-2.5 py-1.5"
                        >
                            <div className="flex min-w-0 items-center gap-2">
                                <span className="shrink-0 text-xs" aria-hidden>
                                    {iconForAccount(acc, meta)}
                                </span>
                                <div className="min-w-0">
                                    <p className="truncate text-xs leading-tight font-semibold">{acc.name}</p>
                                    <p className="truncate text-[10px] text-[var(--ink-muted)]">
                                        {displayLabel(acc.type)}
                                    </p>
                                </div>
                            </div>
                            <span className="shrink-0 truncate font-mono text-xs font-bold whitespace-nowrap">
                                {fmt(acc.balance)}
                            </span>
                        </div>
                    ))}
                </div>
            ) : (
                <p className="text-[11px] text-[var(--ink-muted)]">No accounts yet.</p>
            )}
        </section>
    );
}

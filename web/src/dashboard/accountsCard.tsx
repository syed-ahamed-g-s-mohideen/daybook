import { type Chapter, onFirst, ruled } from '../book/chapter';
import type { ListPage } from '../utils/bookSpreads';
import { displayLabel, iconForAccount } from '../utils/labels';

/**
 * The accounts with their balances.
 * @param chapter - The book and what the pages need of it.
 * @param page - Their part on a later page.
 * @returns What it shows.
 */
export function accountsCard(chapter: Chapter, page?: ListPage) {
    const { data, meta, waitFor, fmt, sheet } = chapter;
    const accounts = page ? data.accounts.slice(page.from, page.to) : onFirst(chapter, 'accounts', data.accounts);
    return (
        <section
            data-test="dash-accounts"
            className={`journal-card flex min-w-0 flex-col rounded-lg p-2.5 ${ruled(chapter, 'accounts')}`}
        >
            <h3 className="mb-1.5 font-serif text-[13px] font-bold">Accounts</h3>
            {waitFor('accounts') ? (
                waitFor('accounts')
            ) : data.accounts.length > 0 ? (
                <div className={`page-rows space-y-1.5 pr-0.5 ${sheet ? '' : 'max-h-[112px] overflow-y-auto'}`}>
                    {accounts.map((acc) => (
                        <div key={acc.id} className="flex items-center justify-between gap-2 ink-box py-1.5">
                            <div className="flex min-w-0 items-center gap-2">
                                <span className="shrink-0 text-xs" aria-hidden>
                                    {iconForAccount(acc, meta)}
                                </span>
                                <div className="min-w-0">
                                    <p className="truncate text-xs leading-tight font-semibold">{acc.name}</p>
                                    <p className="truncate text-[12px] text-[var(--ink-muted)]">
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
                <p className="text-[12px] text-[var(--ink-muted)]">No accounts yet.</p>
            )}
        </section>
    );
}

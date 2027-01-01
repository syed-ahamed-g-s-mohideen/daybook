import { type Chapter, onFirst, ruled } from '../book/chapter';
import type { ListPage } from '../utils/bookSpreads';
import { iconForAccount } from '../utils/labels';

/**
 * The balance of each account.
 * @param chapter - The book and what the pages need of it.
 * @param page - Their part on a later page.
 * @returns What it shows.
 */
export function accountTiles(chapter: Chapter, page?: ListPage) {
    const { data, meta, waitFor, fmt, sheet } = chapter;
    const accounts = page ? data.accounts.slice(page.from, page.to) : onFirst(chapter, 'tiles', data.accounts);
    return (
        <div
            data-test="money-accounts-grid"
            className={`grid auto-rows-fr grid-cols-2 gap-2 pr-0.5 ${ruled(chapter, 'tiles')} ${
                sheet ? '' : 'max-h-[108px] overflow-y-auto'
            }`}
        >
            {waitFor('accounts')}
            {accounts.map((acc) => (
                <div
                    key={acc.id}
                    data-test="money-account-tile"
                    className="journal-card flex min-w-0 flex-col justify-center rounded-xl px-2.5 py-1.5"
                >
                    <p className="truncate text-[12px] font-semibold uppercase text-[var(--ink-muted)]">
                        {iconForAccount(acc, meta)} {acc.name}
                    </p>
                    <p
                        className="mt-0.5 truncate font-mono text-xs font-bold whitespace-nowrap tabular-nums sm:text-[13px]"
                        title={fmt(acc.balance)}
                    >
                        {fmt(acc.balance)}
                    </p>
                </div>
            ))}
        </div>
    );
}

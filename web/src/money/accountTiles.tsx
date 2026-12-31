import type { Chapter } from '../book/chapter';
import { iconForAccount } from '../utils/labels';

/**
 * The balance of each account.
 * @param chapter - The book and what the pages need of it.
 * @returns What it shows.
 */
export function accountTiles(chapter: Chapter) {
    const { data, meta, waitFor, fmt } = chapter;
    return (
        <div
            data-test="money-accounts-grid"
            className="grid max-h-[108px] auto-rows-fr grid-cols-2 gap-2 overflow-y-auto pr-0.5"
        >
            {waitFor('accounts')}
            {data.accounts.map((acc) => (
                <div
                    key={acc.id}
                    data-test="money-account-tile"
                    className="journal-card flex min-w-0 flex-col justify-center rounded-xl px-2.5 py-1.5"
                >
                    <p className="truncate text-[9.5px] font-semibold uppercase text-[var(--ink-muted)]">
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

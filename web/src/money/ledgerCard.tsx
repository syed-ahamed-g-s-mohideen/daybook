import type { Chapter } from '../book/chapter';
import { EditIcon, TrashIcon } from '../icons';
import { InlinePager } from '../book/InlinePager';
import type { LedgerFigures } from './ledgerFigures';
import { displayLabel, iconForCategory } from '../utils/labels';
import { formatMonthLabel } from '../utils/dates';

/**
 * The entries of the ledger.
 * @param chapter - The book and what the pages need of it.
 * @param figures - What the ledger adds up.
 * @returns What it shows.
 */
export function ledgerCard(chapter: Chapter, figures: LedgerFigures) {
    const { meta, moneyMonth, accById, isReady, waitFor, fmt, onSubPageTurn, onOpenModal, onDeleteTransaction } =
        chapter;
    const { txPages, safeTxPage, filtered, visibleTx } = figures;
    return (
        <section data-test="ledger-card" className="journal-card flex flex-1 flex-col rounded-xl p-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="font-serif text-base font-bold">{formatMonthLabel(moneyMonth)} Ledger</h3>
                {txPages > 1 ? (
                    <InlinePager
                        pageKey="money"
                        safePage={safeTxPage}
                        pages={txPages}
                        label="ledger page"
                        onSubPageTurn={onSubPageTurn}
                    />
                ) : (
                    <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                        {isReady('transactions') ? filtered.length : '…'} entries
                    </span>
                )}
            </div>
            <div className="space-y-1.5">
                {waitFor('transactions') ? (
                    waitFor('transactions')
                ) : visibleTx.length > 0 ? (
                    visibleTx.map((t) => {
                        const sign = t.kind === 'income' ? '+' : t.kind === 'expense' ? '-' : '';
                        const color =
                            t.kind === 'income'
                                ? 'var(--positive)'
                                : t.kind === 'expense'
                                  ? 'var(--negative)'
                                  : 'var(--ink)';
                        const fromName = accById.get(t.accountId)?.name ?? 'Account';
                        const toName = t.toAccountId ? (accById.get(t.toAccountId)?.name ?? 'Account') : '';
                        const detail =
                            t.kind === 'transfer' ? `${t.date} · ${fromName} → ${toName}` : `${t.date} · ${fromName}`;
                        return (
                            <div
                                key={t.id}
                                data-test="ledger-row"
                                className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-lg border border-[var(--paper-border)] px-2.5 py-1.5"
                            >
                                <div className="min-w-0 flex-1 overflow-hidden">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <p className="max-w-full truncate text-[12.5px] font-semibold">
                                            {t.note || displayLabel(t.category)}
                                        </p>
                                        <span
                                            className="shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium"
                                            style={{
                                                background: 'var(--accent-soft)',
                                                color: 'var(--accent-ink)',
                                            }}
                                        >
                                            {iconForCategory(t.category, meta)} {displayLabel(t.category)}
                                        </span>
                                    </div>
                                    <p className="truncate text-[10.5px] text-[var(--ink-muted)]">{detail}</p>
                                </div>
                                <div className="flex shrink-0 items-center gap-1.5">
                                    <span
                                        className="mr-0.5 font-mono text-[12.5px] font-bold whitespace-nowrap tabular-nums"
                                        style={{ color }}
                                    >
                                        {sign}
                                        {fmt(t.amount)}
                                    </span>
                                    <button
                                        type="button"
                                        data-test={`edit-tx-${t.id}`}
                                        aria-label={`Edit ${t.note || displayLabel(t.category)}`}
                                        title="Edit"
                                        className="icon-action"
                                        onClick={() => onOpenModal({ type: 'tx', editing: t })}
                                    >
                                        <EditIcon />
                                    </button>
                                    <button
                                        type="button"
                                        data-test={`del-tx-${t.id}`}
                                        aria-label={`Delete ${t.note || displayLabel(t.category)}`}
                                        title="Delete"
                                        className="icon-action icon-action-danger"
                                        onClick={() => onDeleteTransaction(t.id)}
                                    >
                                        <TrashIcon />
                                    </button>
                                </div>
                            </div>
                        );
                    })
                ) : (
                    <p className="py-6 text-center text-xs text-[var(--ink-muted)]">
                        No entries for {formatMonthLabel(moneyMonth)}.
                    </p>
                )}
            </div>
        </section>
    );
}

import { type Chapter, addButton, onFirst, ruled } from '../book/chapter';
import type { ListPage } from '../utils/bookSpreads';
import { EditIcon, TrashIcon } from '../icons';
import { InlinePager } from '../book/InlinePager';
import type { LedgerFigures } from './ledgerFigures';
import { displayLabel, iconForCategory } from '../utils/labels';
import { formatMonthLabel } from '../utils/dates';

/**
 * The entries of the ledger.
 * @param chapter - The book and what the pages need of it.
 * @param figures - What the ledger adds up.
 * @param page - Their part on a later page.
 * @returns What it shows.
 */
export function ledgerCard(chapter: Chapter, figures: LedgerFigures, page?: ListPage) {
    const { meta, moneyMonth, accById, isReady, waitFor, fmt, onSubPageTurn, onOpenModal, onDeleteTransaction } =
        chapter;
    const { sheet, sheetCount } = chapter;
    const { filtered } = figures;
    const entries = page ? filtered.slice(page.from, page.to) : onFirst(chapter, 'ledger', filtered);
    return (
        <section
            data-test="ledger-card"
            className={`journal-card flex flex-1 flex-col rounded-xl p-3.5 ${ruled(chapter, 'ledger')}`}
        >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-serif text-base font-bold">{formatMonthLabel(moneyMonth)} Ledger</h3>
                {/* A page of the notebook is reached without passing the button on the page before. */}
                {!page && chapter.mode !== 'pc' && (
                    <span className="ml-auto">
                        {addButton('money-new-tx', '+ Transaction', () => onOpenModal({ type: 'tx' }))}
                    </span>
                )}
                {page ? null : sheetCount > 1 ? (
                    <InlinePager
                        pageKey="money"
                        safePage={sheet.page}
                        pages={sheetCount}
                        label="ledger page"
                        onSubPageTurn={onSubPageTurn}
                    />
                ) : (
                    <span className="font-mono text-[12px] text-[var(--ink-muted)]">
                        {isReady('transactions') ? filtered.length : '…'} entries
                    </span>
                )}
            </div>
            <div className="page-rows space-y-1.5">
                {waitFor('transactions') ? (
                    waitFor('transactions')
                ) : entries.length > 0 ? (
                    entries.map((t) => {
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
                                className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 ink-box px-2.5 py-1.5"
                            >
                                <div className="min-w-0 flex-1 overflow-hidden">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <p className="max-w-full truncate text-[12.5px] font-semibold">
                                            {t.note || displayLabel(t.category)}
                                        </p>
                                        <span
                                            className="shrink-0 rounded-full px-1.5 py-0.5 text-[12px] font-medium"
                                            style={{
                                                background: 'var(--accent-soft)',
                                                color: 'var(--accent-ink)',
                                            }}
                                        >
                                            {iconForCategory(t.category, meta)} {displayLabel(t.category)}
                                        </span>
                                    </div>
                                    <p className="truncate text-[12px] text-[var(--ink-muted)]">{detail}</p>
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

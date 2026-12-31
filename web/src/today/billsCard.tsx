import type { Chapter } from '../book/chapter';
import { EditIcon, TrashIcon } from '../icons';
import { billList } from '../../../shared/budget';
import { displayLabel } from '../modal/labels';

/**
 * The bills that wait to be paid.
 * @param chapter - The book and what the pages need of it.
 * @returns What it shows.
 */
export function billsCardOf(chapter: Chapter) {
    const { data, isReady, waitFor, fmt, onOpenModal, onMarkBillPaid, onDeleteRecurring } = chapter;
    const recById = new Map(data.recurring.map((r) => [r.id, r]));
    const bills = billList(data, data.today);
    const overdueCount = bills.filter((b) => b.state === 'overdue').length;
    const unpaidCount = bills.filter((b) => b.state === 'coming' || b.state === 'later').length;
    return (
        <section data-test="bills-card" className="journal-card flex min-h-0 flex-1 flex-col rounded-xl p-3">
            <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-1.5">
                <div className="flex min-w-0 items-center gap-1.5">
                    <h3 className="truncate font-serif text-sm font-bold sm:text-base">Bills Needing Action</h3>
                    {isReady('recurring', 'transactions') &&
                        bills.length > 0 &&
                        (overdueCount > 0 ? (
                            <span
                                className="shrink-0 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10.5px] font-semibold"
                                style={{ color: 'var(--danger-ink)' }}
                            >
                                {overdueCount} Overdue
                            </span>
                        ) : unpaidCount > 0 ? (
                            <span
                                className="shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold"
                                style={{ background: 'var(--accent-soft)', color: 'var(--accent-ink)' }}
                            >
                                {unpaidCount} Upcoming
                            </span>
                        ) : (
                            <span
                                className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-semibold"
                                style={{ color: 'var(--positive)' }}
                            >
                                All Paid ✓
                            </span>
                        ))}
                </div>
                <button
                    type="button"
                    data-test="open-bill-modal"
                    className="shrink-0 cursor-pointer rounded-lg border border-[var(--paper-border)] bg-[var(--paper-card)] px-2 py-0.5 text-[11px] font-semibold"
                    onClick={() => onOpenModal({ type: 'bill' })}
                >
                    + Recurring
                </button>
            </div>
            <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-0.5">
                {waitFor('recurring', 'transactions') ? (
                    waitFor('recurring', 'transactions')
                ) : bills.length > 0 ? (
                    bills.map((bill) => {
                        const rule = recById.get(bill.recurringId)!;
                        return (
                            <div
                                key={`${bill.recurringId}-${bill.due}`}
                                data-test="bill-row"
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--paper-border)] px-2.5 py-1.5"
                            >
                                <div className="min-w-0">
                                    <div className="flex min-w-0 items-center gap-1.5">
                                        <p className="truncate text-xs font-semibold sm:text-[13px]">{bill.name}</p>
                                        {bill.state === 'overdue' && (
                                            <span
                                                className="shrink-0 rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold"
                                                style={{ color: 'var(--danger-ink)' }}
                                            >
                                                Overdue
                                            </span>
                                        )}
                                    </div>
                                    <p className="truncate font-mono text-[10.5px] text-[var(--ink-muted)]">
                                        {bill.state === 'ended' ? 'Ended' : 'Due'} {bill.due} ·{' '}
                                        {displayLabel(rule.every)}
                                    </p>
                                </div>
                                <div className="flex flex-wrap items-center justify-end gap-1">
                                    <span className="mr-0.5 font-mono text-xs font-bold whitespace-nowrap">
                                        {fmt(bill.amount)}
                                    </span>
                                    {bill.paid ? (
                                        <span data-test="stamp-paid" className="stamp-paid">
                                            PAID ✓
                                        </span>
                                    ) : bill.state === 'ended' ? null : (
                                        <button
                                            type="button"
                                            data-test={`pay-bill-${bill.recurringId}`}
                                            aria-label={`Mark Paid: ${bill.name} of ${bill.due}`}
                                            className="cursor-pointer rounded-lg px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-white"
                                            style={{ background: 'var(--accent-btn)' }}
                                            onClick={() => onMarkBillPaid(bill)}
                                        >
                                            Mark Paid
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        data-test={`edit-bill-${rule.id}`}
                                        aria-label={`Edit ${bill.name}`}
                                        title="Edit"
                                        className="icon-action"
                                        onClick={() => onOpenModal({ type: 'bill', editing: rule })}
                                    >
                                        <EditIcon />
                                    </button>
                                    <button
                                        type="button"
                                        data-test={`del-bill-${rule.id}`}
                                        aria-label={`Delete ${bill.name}`}
                                        title="Delete"
                                        className="icon-action icon-action-danger"
                                        onClick={() => onDeleteRecurring(rule.id)}
                                    >
                                        <TrashIcon />
                                    </button>
                                </div>
                            </div>
                        );
                    })
                ) : (
                    <p className="py-3 text-center text-xs text-[var(--ink-muted)]">
                        No recurring bills — click + Recurring.
                    </p>
                )}
            </div>
        </section>
    );
}

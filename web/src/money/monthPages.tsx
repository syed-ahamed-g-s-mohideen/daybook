import { AMOUNT, CARD, DETAIL, HEADING, LIST, NAME, ROW, nothing } from './rows';
import type { BookData } from '../book/types';
import { type Due, monthSummary, yearSummary } from '../../../shared/budget';
import { MONTHS_LONG, MONTHS_SHORT } from '../utils/dates';
import { MonthPicker } from './MonthPicker';
import type { ReactNode } from 'react';
import { formatMoney } from '../../../shared/money';

/**
 * Builds the Month page: what came in, what went out and what is still to pay, beside the twelve months of the year.
 * @param props - The book, the month, what to show while it loads, and what to do.
 * @param props.data - The book.
 * @param props.month - Month shown, as YYYY-MM.
 * @param props.waiting - Stands in while the data loads, else nothing.
 * @param props.onPick - Shows another month.
 * @param props.onPay - Enters the payment of a bill.
 * @returns The left and the right page.
 */
export function monthPages({
    data,
    month,
    waiting,
    onPick,
    onPay,
}: {
    data: BookData;
    month: string;
    waiting: ReactNode;
    onPick: (month: string) => void;
    onPay: (due: Due) => void;
}) {
    /**
     * An amount of this book in its currency.
     * @param cents - The amount in cents.
     * @returns The text shown.
     */
    const money = (cents: number) => formatMoney(cents, data.settings.currency);
    const summary = monthSummary(data, month);
    const year = yearSummary(data, month.slice(0, 4));
    const totals = [
        { test: 'income', label: 'Received', amount: summary.income },
        { test: 'expense', label: 'Spent', amount: summary.expense },
        { test: 'net', label: 'Left over', amount: summary.net },
        { test: 'to-pay', label: 'Still to pay', amount: summary.stillToPay },
    ];

    return {
        left: (
            <>
                <MonthPicker month={month} onPick={onPick} />
                {waiting ?? (
                    <>
                        <div className="mb-2.5 grid shrink-0 grid-cols-2 gap-2">
                            {totals.map(({ test, label, amount }) => (
                                <div key={test} className="journal-card min-w-0 rounded-xl px-2.5 py-1.5">
                                    <p className="text-[12px] font-semibold tracking-wide uppercase text-[var(--ink-muted)]">
                                        {label}
                                    </p>
                                    <p
                                        data-test={`month-${test}`}
                                        title={money(amount)}
                                        className="truncate font-mono text-sm font-bold tabular-nums"
                                    >
                                        {money(amount)}
                                    </p>
                                </div>
                            ))}
                        </div>
                        <section data-test="due-card" className={`${CARD} flex flex-col lg:min-h-0 lg:flex-1`}>
                            <h3 className={HEADING}>Due in {MONTHS_LONG[Number(month.slice(5)) - 1]}</h3>
                            {summary.due.length === 0 && nothing('No recurring payment in this month.')}
                            <ul className={LIST}>
                                {summary.due.map((item) => (
                                    <li key={`${item.recurringId} ${item.due}`} data-test="due-row" className={ROW}>
                                        <div className="min-w-0 flex-1">
                                            <p className={NAME}>{item.name}</p>
                                            <p className={DETAIL}>{item.due}</p>
                                        </div>
                                        <span className="flex shrink-0 items-center gap-1">
                                            <span className={AMOUNT}>
                                                {item.kind === 'income' && '+'}
                                                {money(item.amount)}
                                            </span>
                                            {item.paid ? (
                                                <span className="stamp-paid">PAID ✓</span>
                                            ) : (
                                                <button
                                                    type="button"
                                                    aria-label={`Mark Paid: ${item.name} of ${item.due}`}
                                                    className="cursor-pointer rounded-lg bg-[var(--accent-btn)] px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap text-white"
                                                    onClick={() => onPay(item)}
                                                >
                                                    Mark Paid
                                                </button>
                                            )}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    </>
                )}
            </>
        ),
        right: !waiting && (
            <section data-test="year-card" className={CARD}>
                <h3 className={HEADING}>Year {year.year}</h3>
                {/* Large amounts scroll inside the card instead of being broken in the middle. */}
                <div tabIndex={0} role="region" aria-label={`Months of ${year.year}`} className="overflow-x-auto">
                    <table className="w-full text-right text-xs whitespace-nowrap [&_td]:py-1 sm:[&_td+td]:pl-3 sm:[&_th+th]:pl-3 [&_td+td]:pl-2 [&_th+th]:pl-2">
                        <thead className="text-[12px] tracking-wide uppercase text-[var(--ink-muted)]">
                            <tr>
                                <th className="text-left">Month</th>
                                <th>Received</th>
                                <th>Spent</th>
                                <th>Left over</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--paper-border)] font-mono tabular-nums">
                            {year.months.map((row, index) => (
                                <tr
                                    key={row.month}
                                    data-test="year-row"
                                    className={row.month === month ? 'bg-[var(--accent-soft)] font-bold' : ''}
                                >
                                    <td className="text-left font-sans font-semibold">{MONTHS_SHORT[index]}</td>
                                    <td>{money(row.income)}</td>
                                    <td>{money(row.expense)}</td>
                                    <td>{money(row.net)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>
        ),
    };
}

import { AMOUNT, CARD, HEADING, LIST, NAME, ROW, RowButtons, nothing } from './rows';
import type { BookData, SpreadProps } from '../book/types';
import type { ListPage } from '../utils/bookSpreads';
import { onFirst, ruled } from '../book/chapter';
import type { ReactNode } from 'react';
import type { Recurring } from '../../../shared/schemas';
import type { SaveChange } from '../forms';
import type { WorkspaceMeta } from '../profiles';
import { api } from '../api';
import { displayLabel, iconForCategory } from '../utils/labels';
import { formatMoney } from '../../../shared/money';
import { yearSummary } from '../../../shared/budget';

/**
 * Recurring payments and income.
 * @param props - Data and actions.
 * @param props.data - The book.
 * @param props.meta - What this profile stores in the browser.
 * @param props.waiting - Loading placeholder.
 * @param props.onEdit - Opens the form of a rule.
 * @param props.onSave - Sends a change.
 * @param props.sheet - The open spread of a computer.
 * @param props.later - The rules of a later page, which then stand alone on the left.
 * @returns The left and the right page.
 */
export function recurringPages({
    data,
    meta,
    waiting,
    onEdit,
    onSave,
    sheet,
    later,
}: {
    data: BookData;
    meta: WorkspaceMeta;
    waiting: ReactNode;
    onEdit: (rule: Recurring) => void;
    onSave: SaveChange;
    sheet: SpreadProps['sheet'];
    later?: ListPage;
}) {
    const { today, recurring } = data;
    /**
     * An amount of this book in its currency.
     * @param cents - The amount in cents.
     * @returns The text shown.
     */
    const money = (cents: number) => formatMoney(cents, data.settings.currency);
    const year = yearSummary(data, today.slice(0, 4));

    /**
     * The card of the rules of one kind.
     * @param kind - Bills or income.
     * @param title - Heading of the card.
     * @param empty - Said when there is none.
     * @returns The card.
     */
    const list = (kind: Recurring['kind'], title: string, empty: string) => {
        const rules = recurring.filter((rule) => rule.kind === kind);
        const shown = later ? rules.slice(later.from, later.to) : onFirst({ sheet }, kind, rules);

        return (
            <section
                data-test={`recurring-${kind}`}
                className={`${CARD} flex flex-col lg:min-h-0 ${ruled({ sheet }, kind)}`}
            >
                <h3 className={HEADING}>{title}</h3>
                {rules.length === 0 && nothing(empty)}
                <ul className={LIST}>
                    {shown.map((rule) => (
                        <li key={rule.id} data-test="payment-row" className={ROW}>
                            <div className="min-w-0 flex-1 basis-40">
                                <p className={NAME}>
                                    {iconForCategory(rule.category, meta)} {rule.name}
                                </p>
                                <p className="font-mono text-[12px] text-[var(--ink-muted)]">
                                    {displayLabel(rule.every)} from{' '}
                                    <span className="whitespace-nowrap">{rule.start}</span>
                                    {rule.end && ' until '}
                                    <span className="whitespace-nowrap">{rule.end}</span>
                                </p>
                            </div>
                            <span className="flex shrink-0 items-center gap-1">
                                <span className={AMOUNT}>{money(rule.amount)}</span>
                                {rule.start <= today && (!rule.end || rule.end > today) && (
                                    <button
                                        type="button"
                                        data-test="stop"
                                        aria-label={`Stop ${rule.name}`}
                                        title="No more payments after today"
                                        className="cursor-pointer pen-button px-2 py-0.5 text-[12px] font-semibold"
                                        onClick={() =>
                                            void onSave(`stop ${rule.id}`, () =>
                                                api(`/recurring/${rule.id}`, 'PATCH', { end: today }),
                                            )
                                        }
                                    >
                                        Stop
                                    </button>
                                )}
                                <RowButtons
                                    name={rule.name}
                                    onEdit={() => onEdit(rule)}
                                    onDelete={() =>
                                        void onSave(`delete ${rule.id}`, () => api(`/recurring/${rule.id}`, 'DELETE'))
                                    }
                                />
                            </span>
                        </li>
                    ))}
                </ul>
            </section>
        );
    };

    if (later) {
        const isBills = later.key === 'expense';
        return {
            left: list(isBills ? 'expense' : 'income', isBills ? 'Going out' : 'Coming in', ''),
            right: null,
        };
    }

    return {
        left: waiting ?? (
            <>
                <p data-test="recurring-cost" className="mb-2 shrink-0 text-xs">
                    Recurring payments cost <b className="whitespace-nowrap">{money(year.recurringPerYear)}</b> in{' '}
                    {year.year}, <b className="whitespace-nowrap">{money(year.recurringPerMonth)}</b> a month on
                    average.
                </p>
                {list('expense', 'Going out', 'No recurring expenses yet.')}
            </>
        ),
        right: !waiting && list('income', 'Coming in', 'No recurring income yet.'),
    };
}

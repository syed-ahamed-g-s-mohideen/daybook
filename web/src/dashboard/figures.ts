import type { Chapter } from '../book/chapter';
import { formatDisplayDate, formatMonthLabel, formatShortMonth } from '../utils/dates';
import { totalOf, totalsByCategory } from '../utils/money';
import type { Transaction } from '../../../shared/schemas';
import { addMonths, monthRange } from '../../../shared/dates';
import { dueBetween } from '../../../shared/budget';

/**
 * Adds up what the Dashboard shows for the chosen account and range.
 * @param chapter - The book and what the pages need of it.
 * @returns What it shows.
 */
export function dashboardFigures(
    chapter: Pick<
        Chapter,
        'data' | 'mode' | 'accById' | 'currentYm' | 'selectedAccount' | 'dashRange' | 'dashFrom' | 'dashTo'
    >,
) {
    const { data, mode, accById, currentYm, selectedAccount, dashRange, dashFrom, dashTo } = chapter;
    const pickedAccount = accById.get(selectedAccount); // None for "all" or a deleted account.
    const validAccFilter = pickedAccount ? selectedAccount : 'all';
    const curMonthBounds = monthRange(currentYm);
    const threeMonthsStart = `${addMonths(`${currentYm}-01`, -2).slice(0, 7)}-01`;
    const yearStr = data.today.slice(0, 4);
    const billsThisYear = data.recurring.filter(
        (rule) =>
            rule.kind === 'expense' &&
            dueBetween({ recurring: [rule], transactions: [] }, `${yearStr}-01-01`, `${yearStr}-12-31`).length > 0,
    ).length;

    let fromBound = '';
    let toBound = '';
    let rangeLabel = 'All Time';
    switch (dashRange) {
        case 'month':
            ({ from: fromBound, to: toBound } = curMonthBounds);
            rangeLabel = formatMonthLabel(currentYm);
            break;
        case '3m':
            [fromBound, toBound] = [threeMonthsStart, curMonthBounds.to];
            rangeLabel = 'Last 3 Months';
            break;
        case 'year':
            [fromBound, toBound] = [`${yearStr}-01-01`, `${yearStr}-12-31`];
            rangeLabel = `Full Year ${yearStr}`;
            break;
        case 'custom':
            [fromBound, toBound] = dashFrom <= dashTo ? [dashFrom, dashTo] : [dashTo, dashFrom];
            rangeLabel = `${formatDisplayDate(fromBound)} – ${formatDisplayDate(toBound)}`;
            break;
    }

    let totalInc = 0;
    let totalExp = 0;
    const expensesInRange: Transaction[] = [];
    const monthlySpend = new Map<string, number>();

    for (const tx of data.transactions) {
        const accMatch = validAccFilter === 'all' || tx.accountId === validAccFilter;
        if (tx.kind === 'expense' && accMatch) {
            const ym = tx.date.slice(0, 7);
            monthlySpend.set(ym, (monthlySpend.get(ym) ?? 0) + tx.amount);
        }
        const inRange = (!fromBound || tx.date >= fromBound) && (!toBound || tx.date <= toBound);
        if (!inRange || !accMatch) continue;
        switch (tx.kind) {
            case 'income':
                totalInc += tx.amount;
                break;
            case 'expense':
                totalExp += tx.amount;
                expensesInRange.push(tx);
                break;
        }
    }

    const totalAllBal = totalOf(data.accounts.map((a) => a.balance));
    const netWorth = pickedAccount ? pickedAccount.balance : totalAllBal;
    const cashFlow = totalInc - totalExp;
    const cats = totalsByCategory(expensesInRange).map(([cat, amt]) => ({
        cat,
        amt,
        pct: Math.round((amt / totalExp) * 100),
    }));
    const topExpenses = [...expensesInRange].sort((a, b) => b.amount - a.amount).slice(0, 3);
    const trend = [...monthlySpend.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .slice(-3)
        .map(([ym, amt]) => ({ ym, label: formatShortMonth(ym), amt }));
    const maxTrend = Math.max(1, ...trend.map((x) => x.amt));
    const isTablet = mode === 'tablet';

    return {
        pickedAccount,
        validAccFilter,
        billsThisYear,
        rangeLabel,
        totalInc,
        totalExp,
        netWorth,
        cashFlow,
        cats,
        topExpenses,
        trend,
        maxTrend,
        isTablet,
    };
}

/**
 * What the cards of the Dashboard are drawn from.
 */
export type Figures = ReturnType<typeof dashboardFigures>;

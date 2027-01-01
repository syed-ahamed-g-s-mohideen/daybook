import { totalOf } from '../utils/money';
import type { Chapter } from '../book/chapter';
import type { DropdownOption } from '../modal/types';
import { TYPE_CATEGORIES, displayLabel, iconForCategory } from '../utils/labels';
import type { Transaction } from '../../../shared/schemas';

/**
 * Filters the ledger and adds up the chosen month.
 * @param chapter - The book and what the pages need of it.
 * @returns What it shows.
 */
export function ledgerFigures(
    chapter: Pick<Chapter, 'data' | 'meta' | 'mode' | 'subPages' | 'moneyMonth' | 'moneyKind' | 'moneyCategory'>,
) {
    const { data, meta, mode, subPages, moneyMonth, moneyKind, moneyCategory } = chapter;
    const byMonth =
        moneyMonth === 'all' ? data.transactions : data.transactions.filter((t) => t.date.startsWith(moneyMonth));
    const monthInc = totalOf(byMonth.filter((t) => t.kind === 'income').map((t) => t.amount));
    const monthExp = totalOf(byMonth.filter((t) => t.kind === 'expense').map((t) => t.amount));
    const monthNet = monthInc - monthExp;

    const byType = moneyKind === 'all' ? byMonth : byMonth.filter((t) => t.kind === moneyKind);
    const dynamicCats = [...new Set(data.transactions.map((t) => t.category))];
    const baseCats =
        moneyKind === 'all'
            ? [...TYPE_CATEGORIES.expense, ...TYPE_CATEGORIES.income]
            : TYPE_CATEGORIES[moneyKind as Transaction['kind']];
    const catChoices = [...new Set([...baseCats, ...dynamicCats])];
    const validCat = catChoices.includes(moneyCategory) ? moneyCategory : 'all';
    const filtered = (validCat === 'all' ? byType : byType.filter((t) => t.category === validCat))
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date));

    const typeOpts: DropdownOption[] = [
        { value: 'all', label: 'All Types', icon: '📑' },
        { value: 'expense', label: 'Expense', icon: '💸' },
        { value: 'income', label: 'Income', icon: '💰' },
        { value: 'transfer', label: 'Transfer', icon: '⇄' },
    ];
    const catOpts: DropdownOption[] = [
        {
            value: 'all',
            label: moneyKind === 'all' ? 'All Categories' : `All ${displayLabel(moneyKind)} Categories`,
            icon: '✨',
        },
        ...catChoices.map((c) => ({ value: c, label: displayLabel(c), icon: iconForCategory(c, meta) })),
    ];

    const txPerPage = mode === 'pc' ? 7 : mode === 'tablet' ? 4 : 3;
    const txPages = Math.max(1, Math.ceil(filtered.length / txPerPage));
    const safeTxPage = Math.min(subPages.money, txPages - 1);
    const visibleTx = filtered.slice(safeTxPage * txPerPage, (safeTxPage + 1) * txPerPage);
    const isTabletMoney = mode === 'tablet';

    return {
        monthInc,
        monthExp,
        monthNet,
        validCat,
        filtered,
        typeOpts,
        catOpts,
        txPages,
        safeTxPage,
        visibleTx,
        isTabletMoney,
    };
}

/**
 * What the two ledger pages are drawn from.
 */
export type LedgerFigures = ReturnType<typeof ledgerFigures>;

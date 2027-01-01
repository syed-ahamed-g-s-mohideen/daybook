import type { Chapter } from '../book/chapter';
import type { LedgerFigures } from './ledgerFigures';
import { MoneyFilterDropdown } from './MoneyFilterDropdown';

/**
 * The filters of the ledger by type and category.
 * @param chapter - The book and what the pages need of it.
 * @param figures - What the ledger adds up.
 * @returns What it shows.
 */
export function ledgerFilters(chapter: Chapter, figures: LedgerFigures) {
    const { moneyKind, openMoneyDd, setOpenMoneyDd, onChangeMoneyKind, onChangeMoneyCategory } = chapter;
    const { validCat, typeOpts, catOpts } = figures;
    return (
        <section className="journal-card relative z-20 flex flex-col justify-center rounded-xl p-2.5">
            <div className="mb-1.5 flex items-center justify-between">
                <p className="text-[12px] font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
                    Filter Ledger
                </p>
                {(moneyKind !== 'all' || validCat !== 'all') && (
                    <button
                        type="button"
                        data-test="money-filter-reset"
                        className="cursor-pointer text-[12px] font-semibold text-[var(--accent-ink)]"
                        onClick={() => {
                            onChangeMoneyKind('all');
                            onChangeMoneyCategory('all');
                        }}
                    >
                        Reset
                    </button>
                )}
            </div>
            <div className="grid grid-cols-2 gap-2">
                <MoneyFilterDropdown
                    which="type"
                    label="Type"
                    options={typeOpts}
                    value={moneyKind}
                    openWhich={openMoneyDd}
                    onToggle={(w) => setOpenMoneyDd((cur) => (cur === w ? null : w))}
                    onPick={(val) => {
                        onChangeMoneyKind(val);
                        setOpenMoneyDd(null);
                    }}
                />
                <MoneyFilterDropdown
                    which="category"
                    label="Category"
                    options={catOpts}
                    value={validCat}
                    openWhich={openMoneyDd}
                    onToggle={(w) => setOpenMoneyDd((cur) => (cur === w ? null : w))}
                    onPick={(val) => {
                        onChangeMoneyCategory(val);
                        setOpenMoneyDd(null);
                    }}
                />
            </div>
        </section>
    );
}

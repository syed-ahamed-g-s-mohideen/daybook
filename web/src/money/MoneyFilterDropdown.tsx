import type { DropdownOption } from '../modal/types';
import { moveInList } from '../focus';

/**
 * Custom compact ledger filter dropdown for Chapter 5 (Money).
 * @param props - Filter key, label, options, current value, open dropdown state, and callbacks.
 * @param props.which - Name of this filter.
 * @param props.label - Its label.
 * @param props.options - What can be chosen.
 * @param props.value - What is chosen.
 * @param props.openWhich - The filter whose list is open.
 * @param props.onToggle - Opens or closes a list.
 * @param props.onPick - Takes the value chosen.
 * @returns Book-themed filter dropdown.
 */
export function MoneyFilterDropdown({
    which,
    label,
    options,
    value,
    openWhich,
    onToggle,
    onPick,
}: {
    which: 'type' | 'category';
    label: string;
    options: DropdownOption[];
    value: string;
    openWhich: 'type' | 'category' | null;
    onToggle: (w: 'type' | 'category') => void;
    onPick: (val: string) => void;
}) {
    const isOpen = openWhich === which;
    const activeOpt = options.find((o) => o.value === value)!;
    const alignClass = which === 'category' ? 'book-dd-menu-right' : 'book-dd-menu-left';

    return (
        <div
            className="relative min-w-0 flex-1"
            onKeyDown={(ev) => {
                if (ev.key === 'Escape' && isOpen) {
                    onToggle(which);
                    ev.currentTarget.querySelector('button')!.focus();
                }
                moveInList(ev, isOpen, () => onToggle(which));
            }}
        >
            <p
                id={`label-filter-${which}`}
                className="mb-1 text-[12px] font-semibold tracking-wider uppercase text-[var(--ink-muted)]"
            >
                {label}
            </p>
            <button
                type="button"
                data-test={`money-filter-${which}`}
                aria-labelledby={`label-filter-${which} value-filter-${which}`}
                aria-expanded={isOpen}
                className="book-dd-trigger w-full !rounded-lg !px-2.5 !py-1.5 text-xs"
                onClick={(ev) => {
                    ev.stopPropagation();
                    onToggle(which);
                }}
            >
                <span className="flex min-w-0 items-center gap-1.5 truncate">
                    <span className="inline-flex w-5 shrink-0 justify-center" aria-hidden>
                        {activeOpt.icon}
                    </span>
                    <span id={`value-filter-${which}`} className="truncate">
                        {activeOpt.label}
                    </span>
                </span>
                <svg
                    className="dd-chev h-3.5 w-3.5 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden
                >
                    <path d="m6 9 6 6 6-6" />
                </svg>
            </button>
            {isOpen && (
                <div
                    data-test={`money-menu-${which}`}
                    className={`book-dd-menu ${alignClass} book-dd-menu-filter`}
                    onClick={(ev) => ev.stopPropagation()}
                >
                    {options.map((opt) => (
                        <button
                            key={opt.value}
                            type="button"
                            data-test={`money-opt-${which}-${opt.value}`}
                            data-choice
                            aria-current={opt.value === value}
                            className={`book-dd-option ${opt.value === value ? 'selected' : ''}`}
                            onClick={() => onPick(opt.value)}
                        >
                            <span className="flex items-center gap-2 whitespace-nowrap">
                                <span className="inline-flex w-5 shrink-0 justify-center" aria-hidden>
                                    {opt.icon}
                                </span>
                                <span>{opt.label}</span>
                            </span>
                            {opt.value === value && <span className="text-xs font-bold">✓</span>}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

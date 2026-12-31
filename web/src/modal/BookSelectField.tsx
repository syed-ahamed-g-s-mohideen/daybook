import type { DropdownOption } from './types';
import { moveInList } from '../focus';

/**
 * Custom book-themed dropdown select widget matching the redesign preview.
 * @param props - Field key, label, options, current value, open dropdown state, and selection callback.
 * @param props.fieldKey - Name of the field, which says whether it is the open one.
 * @param props.label - Label of the field.
 * @param props.options - What can be chosen.
 * @param props.value - What is chosen.
 * @param props.openKey - The field whose list is open.
 * @param props.onToggle - Opens or closes a list.
 * @param props.onPick - Takes the value chosen.
 * @returns Book-themed dropdown field.
 */
export function BookSelectField({
    fieldKey,
    label,
    options,
    value,
    openKey,
    onToggle,
    onPick,
}: {
    fieldKey: string;
    label: string;
    options: DropdownOption[];
    value: string;
    openKey: string | null;
    onToggle: (key: string) => void;
    onPick: (val: string) => void;
}) {
    const isOpen = openKey === fieldKey;
    const activeOpt = options.find((opt) => opt.value === value) ?? { icon: '', label: 'Choose one' }; // it may be deleted by now

    return (
        <div className="block text-[12px] font-semibold tracking-wide uppercase ink-muted">
            <span id={`label-${fieldKey}`}>{label}</span>
            <div
                className="relative mt-1 normal-case"
                onKeyDown={(ev) => moveInList(ev, isOpen, () => onToggle(fieldKey))}
            >
                <button
                    type="button"
                    data-test={`select-${fieldKey}`}
                    aria-labelledby={`label-${fieldKey} value-${fieldKey}`}
                    aria-expanded={isOpen}
                    className="book-dd-trigger w-full py-1.5 text-xs font-medium sm:text-sm"
                    onClick={(ev) => {
                        ev.stopPropagation();
                        onToggle(fieldKey);
                    }}
                >
                    <span className="flex min-w-0 items-center gap-1.5 truncate">
                        <span className="inline-flex w-5 shrink-0 justify-center" aria-hidden>
                            {activeOpt.icon}
                        </span>
                        <span id={`value-${fieldKey}`} className="truncate">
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
                    >
                        <path d="m6 9 6 6 6-6" />
                    </svg>
                </button>
                {isOpen && (
                    <div
                        data-test={`menu-${fieldKey}`}
                        className="book-dd-menu book-dd-menu-left"
                        onClick={(ev) => ev.stopPropagation()}
                    >
                        {options.map((opt) => (
                            <button
                                key={opt.value}
                                type="button"
                                data-test={`option-${fieldKey}-${opt.value}`}
                                data-choice
                                aria-current={opt.value === value}
                                className={
                                    opt.isAction
                                        ? 'book-dd-add'
                                        : `book-dd-option ${opt.value === value ? 'selected' : ''}`
                                }
                                onClick={() => onPick(opt.value)}
                            >
                                <span className="flex items-center gap-2 truncate">
                                    <span className="inline-flex w-5 shrink-0 justify-center" aria-hidden>
                                        {opt.icon}
                                    </span>
                                    <span className="truncate">{opt.label}</span>
                                </span>
                                {!opt.isAction && opt.value === value && <span className="text-xs font-bold">✓</span>}
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

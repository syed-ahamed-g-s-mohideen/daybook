import { EditIcon, TrashIcon } from '../icons';

export const CARD = 'journal-card rounded-xl p-3';
export const LIST = 'space-y-1.5 pr-0.5 lg:min-h-0 lg:overflow-y-auto';
export const ROW =
    'flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-lg border border-[var(--paper-border)] px-2.5 py-1.5';
export const NAME = 'truncate text-xs font-semibold sm:text-[13px]';
export const DETAIL = 'truncate font-mono text-[12px] text-[var(--ink-muted)]';
export const AMOUNT = 'mr-0.5 font-mono text-xs font-bold whitespace-nowrap tabular-nums';
export const HEADING = 'mb-2 font-serif text-sm font-bold sm:text-base';

/**
 * The line shown where a list is empty.
 * @param text - What it says.
 * @returns The line.
 */
export const nothing = (text: string) => (
    <p data-test="empty" className="py-2 text-center text-xs text-[var(--ink-muted)]">
        {text}
    </p>
);

/**
 * The two buttons at the end of a row.
 * @param props - Name of the entry, and what to do.
 * @param props.name - Name of the entry, spoken with the buttons.
 * @param props.onEdit - Changes it.
 * @param props.onDelete - Removes it.
 * @returns The buttons.
 */
export function RowButtons({ name, onEdit, onDelete }: { name: string; onEdit: () => void; onDelete: () => void }) {
    return (
        <>
            <button type="button" aria-label={`Edit ${name}`} title="Edit" className="icon-action" onClick={onEdit}>
                <EditIcon />
            </button>
            <button
                type="button"
                data-test="delete"
                aria-label={`Delete ${name}`}
                title="Delete"
                className="icon-action icon-action-danger"
                onClick={onDelete}
            >
                <TrashIcon />
            </button>
        </>
    );
}

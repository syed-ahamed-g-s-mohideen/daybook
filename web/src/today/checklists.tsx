import { BUTTON, INPUT, QUIET_BUTTON, type SaveChange, useLock } from '../forms';
import type { Checklist } from '../../../shared/schemas';
import type { ChecklistPart } from '../book/bookLists';
import { EditIcon, TrashIcon } from '../icons';
import type { ReactNode } from 'react';
import { submitText } from '../forms';
import { api } from '../api';

/**
 * Makes a list, or gives one another name.
 * @param props - List and actions.
 * @param props.renaming - List being renamed.
 * @param props.onSave - Sends a change.
 * @param props.onClose - Closes the form.
 * @returns The form.
 */
function NameForm({ renaming, onSave, onClose }: { renaming?: Checklist; onSave: SaveChange; onClose: () => void }) {
    const { isLocked, save } = useLock('checklist name', onSave);

    /**
     * Saves the name of the list.
     * @param name - The name typed.
     * @returns Once the save is answered.
     */
    const saveName = async (name: string) => {
        const isSaved = await save(() =>
            renaming
                ? api(`/checklists/${renaming.id}`, 'PATCH', { name })
                : api('/checklists', 'POST', { name, items: [] }),
        );
        if (isSaved) onClose();
        return isSaved;
    };

    return (
        <form
            data-test="checklist-form"
            className="mb-2.5 shrink-0"
            onSubmit={(event) => void submitText(event, saveName)}
        >
            <fieldset disabled={isLocked} className="flex min-w-0 items-center gap-1.5">
                <input
                    name="name"
                    required
                    autoFocus={renaming !== undefined}
                    aria-label={renaming ? 'New name of the checklist' : 'Name of a new checklist'}
                    placeholder="e.g. Packing"
                    defaultValue={renaming?.name}
                    className={INPUT}
                />
                {renaming && (
                    <button type="button" data-test="cancel" className={QUIET_BUTTON} onClick={onClose}>
                        Cancel
                    </button>
                )}
                <button type="submit" data-test="save" className={BUTTON}>
                    {renaming ? 'Save name' : '+ Checklist'}
                </button>
            </fieldset>
        </form>
    );
}

/**
 * One checklist.
 * @param props - The list and what to do.
 * @param props.list - The list and its items.
 * @param props.onSave - Sends a change.
 * @param props.onRename - Starts renaming it.
 * @param props.from - First item shown.
 * @param props.to - Item after the last one shown.
 * @returns The card.
 */
function ChecklistCard({
    list,
    onSave,
    onRename,
    from = 0,
    to = list.items.length,
}: {
    list: Checklist;
    onSave: SaveChange;
    onRename: (list: Checklist) => void;
    from?: number;
    to?: number;
}) {
    const { isLocked, save } = useLock(`checklist ${list.id}`, onSave);
    const done = list.items.filter((item) => item.done).length;

    // Sends only changes, keeping other windows' edits.
    const items = `/checklists/${list.id}/items`;
    /**
     * Address of one item of the list.
     * @param id - The item.
     * @returns The path.
     */
    const itemAt = (id: string) => `${items}/${encodeURIComponent(id)}`;

    return (
        <section data-test="checklist" className="journal-card rounded-xl p-3">
            <h3 className="truncate font-serif text-sm font-bold sm:text-base">
                {list.name}
                {from > 0 && ', continued'}
            </h3>
            <fieldset disabled={isLocked} className="contents">
                <p data-test="progress" className="font-mono text-[12px] text-[var(--ink-muted)]">
                    {done} of {list.items.length} done
                </p>
                <div aria-hidden className="mt-1 mb-2 h-1.5 rounded bg-[var(--accent-soft)]">
                    <div
                        className="bar h-full rounded bg-[var(--accent-btn)]"
                        style={{ width: `${(100 * done) / (list.items.length || 1)}%` }}
                    />
                </div>
                <ul className="space-y-1 pl-1.5">
                    {list.items.slice(from, to).map((item) => (
                        <li key={item.id} className="flex items-center gap-2">
                            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 py-0.5 text-xs font-medium sm:text-[13px]">
                                <input
                                    type="checkbox"
                                    checked={item.done}
                                    onChange={() =>
                                        void save(() => api(itemAt(item.id), 'PATCH', { done: !item.done }))
                                    }
                                    className="h-3.5 w-3.5 shrink-0 accent-[var(--accent)]"
                                />
                                <span className={`min-w-0 break-words ${item.done ? 'line-through opacity-50' : ''}`}>
                                    {item.text}
                                </span>
                            </label>
                            <button
                                type="button"
                                data-test="delete"
                                aria-label={`Delete ${item.text}`}
                                title="Delete"
                                className="icon-action icon-action-danger"
                                onClick={() => void save(() => api(itemAt(item.id), 'DELETE'))}
                            >
                                <TrashIcon />
                            </button>
                        </li>
                    ))}
                </ul>
                {to === list.items.length && (
                    <>
                        <form
                            data-test="item-form"
                            className="mt-2 flex items-center gap-1.5"
                            onSubmit={(event) =>
                                void submitText(event, (text) => save(() => api(items, 'POST', { text })))
                            }
                        >
                            <input
                                name="text"
                                required
                                aria-label={`New item for ${list.name}`}
                                placeholder="New item"
                                className={INPUT}
                            />
                            <button type="submit" data-test="save" className={QUIET_BUTTON}>
                                + Item
                            </button>
                        </form>
                        <div className="mt-2 flex items-center justify-end gap-1">
                            <button
                                type="button"
                                className={`${QUIET_BUTTON} mr-auto`}
                                onClick={() => void save(() => api(items, 'PATCH', { done: false }))}
                            >
                                Untick all
                            </button>
                            <button
                                type="button"
                                aria-label={`Edit ${list.name}`}
                                title="Rename"
                                className="icon-action"
                                onClick={() => onRename(list)}
                            >
                                <EditIcon />
                            </button>
                            <button
                                type="button"
                                data-test="delete"
                                aria-label={`Delete ${list.name}`}
                                title="Delete"
                                className="icon-action icon-action-danger"
                                onClick={() => void save(() => api(`/checklists/${list.id}`, 'DELETE'))}
                            >
                                <TrashIcon />
                            </button>
                        </div>
                    </>
                )}
            </fieldset>
        </section>
    );
}

/**
 * The card of part of a checklist.
 * @param part - The list and the items shown.
 * @param actions - What the card can do.
 * @param actions.onSave - Sends a change.
 * @param actions.onRename - Starts renaming the list.
 * @returns The card.
 */
export function checklistCard(
    part: ChecklistPart,
    actions: { onSave: SaveChange; onRename: (list: Checklist) => void },
) {
    const { list, from, to } = part;
    return <ChecklistCard key={`${list.id}-${from}`} list={list} from={from} to={to} {...actions} />;
}

/**
 * Checklists across both pages.
 * @param props - Lists and actions.
 * @param props.lists - The checklists.
 * @param props.renaming - The one being renamed.
 * @param props.waiting - Loading placeholder.
 * @param props.onRename - Starts or ends renaming.
 * @param props.onSave - Sends a change.
 * @param props.parts - What each column of the book shows; a pad shows every list.
 * @param props.ruled - Classes of each column in the book.
 * @returns The left and the right page.
 */
export function checklistPages({
    lists,
    parts,
    ruled,
    renaming,
    waiting,
    onRename,
    onSave,
}: {
    lists: Checklist[];
    parts?: ChecklistPart[][] | null;
    ruled: string[];
    renaming?: Checklist;
    waiting: ReactNode;
    onRename: (list?: Checklist) => void;
    onSave: SaveChange;
}) {
    /**
     * One of the two columns of lists.
     * @param side - 0 for the left, 1 for the right.
     * @returns The column.
     */
    const column = (side: number) => (
        <div className={`space-y-2.5 pr-0.5 ${ruled[side]}`}>
            {parts
                ? parts[side].map((part) => checklistCard(part, { onSave, onRename }))
                : lists
                      .filter((_, index) => index % 2 === side)
                      .map((list) => <ChecklistCard key={list.id} list={list} onSave={onSave} onRename={onRename} />)}
        </div>
    );

    return {
        left: (
            <>
                <NameForm
                    key={renaming?.id ?? 'new'}
                    renaming={renaming}
                    onSave={onSave}
                    onClose={() => onRename(undefined)}
                />
                {waiting ??
                    (lists.length > 0 ? (
                        column(0)
                    ) : (
                        <p data-test="empty" className="py-2 text-center text-xs text-[var(--ink-muted)]">
                            No checklists yet.
                        </p>
                    ))}
            </>
        ),
        right: column(1),
    };
}

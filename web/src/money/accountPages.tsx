import { centsToInput, totalOf } from '../utils/money';
import { ACCOUNT_TYPES, type Account } from '../../../shared/schemas';
import { AMOUNT, CARD, DETAIL, HEADING, LIST, NAME, ROW, RowButtons, nothing } from './rows';
import type { AccountWithBalance, BookData, SpreadProps } from '../book/types';
import type { ListPage } from '../utils/bookSpreads';
import { onFirst, ruled } from '../book/chapter';
import { BUTTON, INPUT, QUIET_BUTTON, type SaveChange, useLock } from '../forms';
import type { FormEvent, ReactNode } from 'react';
import type { WorkspaceMeta } from '../profiles';
import { api } from '../api';
import { displayLabel, iconForAccount } from '../utils/labels';
import { formatMoney, parseAmount } from '../../../shared/money';

/**
 * Adds an account, or changes one.
 * @param props - Account and actions.
 * @param props.editing - Account being changed.
 * @param props.className - Marks the card of the book.
 * @param props.onSave - Sends a change.
 * @param props.onClose - Closes the form.
 * @returns The form.
 */
function AccountForm({
    editing,
    className,
    onSave,
    onClose,
}: {
    editing?: Account;
    className: string;
    onSave: SaveChange;
    onClose: () => void;
}) {
    const { isLocked, save } = useLock('account', onSave);

    /**
     * Saves the account typed.
     * @param event - The sending of the form.
     */
    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = event.currentTarget;
        const { name, type, opening } = Object.fromEntries(new FormData(form)) as Record<string, string>;

        const isSaved = await save(async () => {
            const cents = parseAmount(opening);
            if (cents === undefined) throw new Error('Enter an amount such as 250 or 250.50');
            const account = { name, type, opening: cents };
            await (editing ? api(`/accounts/${editing.id}`, 'PATCH', account) : api('/accounts', 'POST', account));
        });
        if (!isSaved) return;
        form.reset();
        onClose();
    };

    return (
        <form data-test="account-form" className={`${CARD} ${className}`} onSubmit={(event) => void submit(event)}>
            <h3 className={HEADING}>{editing ? 'Edit account' : 'New account'}</h3>
            <fieldset disabled={isLocked} className="grid min-w-0 grid-cols-2 gap-2 text-[12px] font-semibold">
                <label className="col-span-2 flex flex-col gap-1">
                    Name
                    <input
                        name="name"
                        required
                        autoFocus={editing !== undefined}
                        placeholder="e.g. Salary account"
                        defaultValue={editing?.name}
                        className={INPUT}
                    />
                </label>
                <label className="flex min-w-0 flex-col gap-1">
                    Type
                    <select name="type" defaultValue={editing?.type ?? 'bank'} className={INPUT}>
                        {ACCOUNT_TYPES.map((type) => (
                            <option key={type} value={type}>
                                {displayLabel(type)}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="flex min-w-0 flex-col gap-1">
                    Opening balance
                    <input
                        name="opening"
                        inputMode="decimal"
                        required
                        defaultValue={centsToInput(editing?.opening ?? 0)}
                        className={INPUT}
                    />
                </label>
                <div className="col-span-2 flex justify-end gap-1.5">
                    {editing && (
                        <button type="button" data-test="cancel" className={QUIET_BUTTON} onClick={onClose}>
                            Cancel
                        </button>
                    )}
                    <button type="submit" data-test="save" className={BUTTON}>
                        {editing ? 'Save account' : '+ Account'}
                    </button>
                </div>
            </fieldset>
        </form>
    );
}

/**
 * Accounts form and list.
 * @param props - Data and actions.
 * @param props.data - The book.
 * @param props.meta - What this profile stores in the browser.
 * @param props.editing - The account being changed.
 * @param props.waiting - Loading placeholder.
 * @param props.onEdit - Takes the account to change.
 * @param props.onSave - Sends a change.
 * @param props.sheet - The open spread of a computer.
 * @param props.later - The accounts of a later page, which then stand alone on the left.
 * @param props.isOnePage - The form and the list are on pages of their own, so a change is written where the
 * account was picked.
 * @returns The left and the right page.
 */
export function accountPages({
    data,
    meta,
    editing,
    waiting,
    onEdit,
    onSave,
    sheet,
    later,
    isOnePage,
}: {
    data: BookData;
    meta: WorkspaceMeta;
    editing?: AccountWithBalance;
    waiting: ReactNode;
    onEdit: (account?: AccountWithBalance) => void;
    onSave: SaveChange;
    sheet: SpreadProps['sheet'];
    later?: ListPage;
    isOnePage: boolean;
}) {
    const { accounts } = data;
    const shown = later ? accounts.slice(later.from, later.to) : onFirst({ sheet }, 'accounts', accounts);
    /**
     * An amount of this book in its currency.
     * @param cents - The amount in cents.
     * @returns The text shown.
     */
    const money = (cents: number) => formatMoney(cents, data.settings.currency);

    const accountsList = (
        <section
            data-test="accounts-card"
            className={`${CARD} flex flex-col lg:min-h-0 ${ruled({ sheet }, 'accounts')}`}
        >
            <div className="flex items-baseline justify-between gap-2">
                <h3 className={HEADING}>Your accounts</h3>
                {!waiting && (
                    <span data-test="accounts-total" className={AMOUNT}>
                        {money(totalOf(accounts.map(({ balance }) => balance)))}
                    </span>
                )}
            </div>
            {waiting ?? (accounts.length === 0 && nothing('Add an account to start recording money.'))}
            <ul className={LIST}>
                {shown.map((account) => (
                    <li key={account.id} data-test="account-row" className={ROW}>
                        <div className="min-w-0 flex-1 basis-32">
                            <p className={NAME}>
                                {iconForAccount(account, meta)} {account.name}
                            </p>
                            <p className={DETAIL}>{displayLabel(account.type)}</p>
                        </div>
                        <span className="flex shrink-0 items-center gap-1">
                            <span data-test="balance" className={AMOUNT}>
                                {money(account.balance)}
                            </span>
                            <RowButtons
                                name={account.name}
                                onEdit={() => onEdit(account)}
                                onDelete={() =>
                                    void onSave(`delete ${account.id}`, () => api(`/accounts/${account.id}`, 'DELETE'))
                                }
                            />
                        </span>
                    </li>
                ))}
            </ul>
        </section>
    );
    /**
     * The form that adds an account, or changes one.
     * @param account - The one to change.
     * @returns The form.
     */
    const form = (account?: AccountWithBalance) => (
        <AccountForm
            key={account?.id ?? 'new'}
            editing={account}
            className="page-end"
            onSave={onSave}
            onClose={() => onEdit(undefined)}
        />
    );
    const listPage = isOnePage && editing ? form(editing) : accountsList;
    if (later) return { left: listPage, right: null };

    return { left: form(isOnePage ? undefined : editing), right: listPage };
}

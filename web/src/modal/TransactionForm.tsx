import { ACCOUNT_ICON_CHOICES, CATEGORY_ICON_CHOICES } from '../profiles';
import { BookDateField } from './BookDateField';
import { BookSelectField } from './BookSelectField';
import { CustomNameBox } from './CustomNameBox';
import type { DropdownOption } from './types';
import { type Form, type FormContext, categoryLister } from './formContext';
import type { Transaction } from '../../../shared/schemas';
import { api } from '../api';
import { centsToInput } from '../utils/money';
import { displayLabel, iconForAccount, iconForCategory } from '../utils/labels';
import { changedFields } from '../forms';
import { parseAmount } from '../../../shared/money';
import { useMadeAccounts } from './useMadeAccounts';
import { useState } from 'react';

/**
 * Transaction form.
 * @param form - Shared form context.
 * @returns Fields, save and view.
 */
export function useTransactionForm(form: FormContext): Form {
    const {
        request,
        today,
        accounts,
        extraCategories,
        meta,
        openDd,
        setOpenDd,
        toggleDd,
        setError,
        isGone,
        onUpdateMeta,
        onSaved,
        onClose,
    } = form;
    const txEdit = request.type === 'tx' ? request.editing : undefined;
    const [txKind, setTxKind] = useState<Transaction['kind']>(txEdit?.kind ?? 'expense');
    const [txAmount, setTxAmount] = useState(txEdit ? centsToInput(txEdit.amount) : '');
    const [txDate, setTxDate] = useState(txEdit?.date ?? today);
    const [txAccount, setTxAccount] = useState(txEdit?.accountId ?? accounts[0]?.id ?? '__custom_acc__');
    const [txToAccount, setTxToAccount] = useState(
        txEdit?.toAccountId ?? accounts[1]?.id ?? accounts[0]?.id ?? '__custom_acc__',
    );
    const [txCategory, setTxCategory] = useState(txEdit?.category ?? 'food');
    const [txNote, setTxNote] = useState(txEdit?.note ?? '');
    const [customAccName, setCustomAccName] = useState('');
    const [customAccIcon, setCustomAccIcon] = useState('💳');
    const [customToAccName, setCustomToAccName] = useState('');
    const [customToAccIcon, setCustomToAccIcon] = useState('🏦');
    const [customCatName, setCustomCatName] = useState('');
    const [customCatIcon, setCustomCatIcon] = useState('☕');
    const makeAccount = useMadeAccounts();
    const categoryListFor = categoryLister(extraCategories);
    const accOptions: DropdownOption[] = [
        ...accounts.map((a) => ({ value: a.id, label: a.name, icon: iconForAccount(a, meta) })),
        { value: '__custom_acc__', label: 'Custom Account…', icon: '＋', isAction: true },
    ];

    /**
     * Sends the form, and closes it once the server has taken it.
     */
    const save = async () => {
        const cents = parseAmount(txAmount);
        /**
         * Whether a new account still lacks its name.
         * @param choice - Account chosen.
         * @param typed - Name typed.
         * @returns True when it does.
         */
        const isUnnamed = (choice: string, typed: string) => choice === '__custom_acc__' && !typed.trim();
        const isTransfer = txKind === 'transfer';
        // The first rule that is broken is the one told.
        const rules: [isBroken: boolean, message: string][] = [
            [!cents || cents <= 0, 'Enter a valid positive amount.'],
            [isUnnamed(txAccount, customAccName), 'Enter a custom account name.'],
            [isTransfer && isUnnamed(txToAccount, customToAccName), 'Enter a custom destination account name.'],
            [
                isTransfer && txAccount !== '__custom_acc__' && txAccount === txToAccount,
                'Choose a different To Account for a transfer.',
            ],
            [txCategory === '__custom__' && !customCatName.trim(), 'Enter a custom category name.'],
        ];
        const broken = rules.find(([isBroken]) => isBroken);
        if (broken) {
            setError(broken[1]);
            return;
        }
        let fromId = txAccount;
        if (fromId === '__custom_acc__') {
            const created = await makeAccount('from', customAccName.trim(), 'bank');
            fromId = created.id;
            onUpdateMeta((m) => ({ ...m, accountIcons: { ...m.accountIcons, [created.id]: customAccIcon } }));
        }
        let toId: string | undefined;
        if (txKind === 'transfer') {
            toId = txToAccount;
            if (toId === '__custom_acc__') {
                const created = await makeAccount('to', customToAccName.trim(), 'savings');
                toId = created.id;
                onUpdateMeta((m) => ({
                    ...m,
                    accountIcons: { ...m.accountIcons, [created.id]: customToAccIcon },
                }));
            }
        }
        let cat = txCategory;
        if (cat === '__custom__') {
            cat = customCatName.trim().toLowerCase();
            onUpdateMeta((m) => ({ ...m, categoryIcons: { ...m.categoryIcons, [cat]: customCatIcon } }));
        }
        if (txEdit && !isGone) {
            await api(
                `/transactions/${txEdit.id}`,
                'PATCH',
                changedFields(txEdit, {
                    date: txDate,
                    kind: txKind,
                    amount: cents,
                    accountId: fromId,
                    toAccountId: txKind === 'transfer' ? toId : null,
                    category: cat,
                    note: txNote.trim(),
                }),
            );
        } else {
            await api('/transactions', 'POST', {
                date: txDate,
                kind: txKind,
                amount: cents,
                accountId: fromId,
                toAccountId: txKind === 'transfer' ? toId : undefined,
                category: cat,
                note: txNote.trim(),
            });
        }
        await onSaved(txEdit ? undefined : txDate);
        onClose();
        return;
    };

    return {
        fields: [
            txKind,
            txAmount,
            txDate,
            txAccount,
            txToAccount,
            txCategory,
            txNote,
            customAccName,
            customAccIcon,
            customToAccName,
            customToAccIcon,
            customCatName,
            customCatIcon,
        ],
        save,
        body: (
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                <BookSelectField
                    fieldKey="kind"
                    label="Type"
                    options={[
                        { value: 'expense', label: 'Expense', icon: '💸' },
                        { value: 'income', label: 'Income', icon: '💰' },
                        { value: 'transfer', label: 'Transfer', icon: '⇄' },
                    ]}
                    value={txKind}
                    openKey={openDd}
                    onToggle={toggleDd}
                    onPick={(val) => {
                        const nextKind = val as Transaction['kind'];
                        setTxKind(nextKind);
                        const validCats = categoryListFor(nextKind);
                        if (txCategory !== '__custom__' && !validCats.includes(txCategory)) {
                            setTxCategory(validCats[0]);
                        }
                        setOpenDd(null);
                    }}
                />
                <label className="block text-[12px] font-semibold tracking-wide uppercase ink-muted">
                    Amount
                    <input
                        name="amount"
                        data-test="tx-amount"
                        inputMode="decimal"
                        required
                        placeholder="0.00"
                        value={txAmount}
                        onChange={(e) => setTxAmount(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[var(--paper-border)] bg-[var(--paper-card)] px-2.5 py-1.5 font-mono text-sm normal-case text-[var(--ink)]"
                    />
                </label>
                <BookSelectField
                    fieldKey="account"
                    label={txKind === 'transfer' ? 'From Account' : 'Account'}
                    options={accOptions}
                    value={txAccount}
                    openKey={openDd}
                    onToggle={toggleDd}
                    onPick={(val) => {
                        setTxAccount(val);
                        setOpenDd(null);
                    }}
                />
                {txKind === 'transfer' ? (
                    <BookSelectField
                        fieldKey="toAccount"
                        label="To Account"
                        options={accOptions}
                        value={txToAccount}
                        openKey={openDd}
                        onToggle={toggleDd}
                        onPick={(val) => {
                            setTxToAccount(val);
                            setOpenDd(null);
                        }}
                    />
                ) : (
                    <BookDateField
                        fieldKey="date"
                        label="Date"
                        value={txDate}
                        align="right"
                        openKey={openDd}
                        onToggle={toggleDd}
                        onPick={(iso) => {
                            setTxDate(iso);
                            setOpenDd(null);
                        }}
                    />
                )}
                {txAccount === '__custom_acc__' && (
                    <CustomNameBox
                        title="Custom Account & Icon"
                        choices={ACCOUNT_ICON_CHOICES}
                        iconLabel="Account icon"
                        icon={customAccIcon}
                        onPickIcon={setCustomAccIcon}
                        kind="account"
                        name={customAccName}
                        onName={setCustomAccName}
                        placeholder="e.g. Credit Card, UPI, Savings"
                    />
                )}
                {txKind === 'transfer' && txToAccount === '__custom_acc__' && (
                    <CustomNameBox
                        title="Custom To Account & Icon"
                        choices={ACCOUNT_ICON_CHOICES}
                        iconLabel="To account icon"
                        icon={customToAccIcon}
                        onPickIcon={setCustomToAccIcon}
                        kind="toAccount"
                        name={customToAccName}
                        onName={setCustomToAccName}
                        placeholder="e.g. Emergency Fund, Brokerage"
                    />
                )}
                <div className={txKind === 'transfer' ? '' : 'col-span-2'}>
                    <BookSelectField
                        fieldKey="category"
                        label="Category"
                        options={[
                            ...categoryListFor(txKind).map((c) => ({
                                value: c,
                                label: displayLabel(c),
                                icon: iconForCategory(c, meta),
                            })),
                            {
                                value: '__custom__',
                                label: 'Custom Category…',
                                icon: '＋',
                                isAction: true,
                            },
                        ]}
                        value={txCategory}
                        openKey={openDd}
                        onToggle={toggleDd}
                        onPick={(val) => {
                            setTxCategory(val);
                            setOpenDd(null);
                        }}
                    />
                </div>
                {txKind === 'transfer' && (
                    <BookDateField
                        fieldKey="date"
                        label="Date"
                        value={txDate}
                        align="right"
                        openKey={openDd}
                        onToggle={toggleDd}
                        onPick={(iso) => {
                            setTxDate(iso);
                            setOpenDd(null);
                        }}
                    />
                )}
                {txCategory === '__custom__' && (
                    <CustomNameBox
                        title="Custom Category & Icon"
                        choices={CATEGORY_ICON_CHOICES}
                        iconLabel="Category icon"
                        icon={customCatIcon}
                        onPickIcon={setCustomCatIcon}
                        kind="category"
                        name={customCatName}
                        onName={setCustomCatName}
                        placeholder="e.g. Pets, Coffee, Gym"
                    />
                )}
                <label className="col-span-2 block text-[12px] font-semibold tracking-wide uppercase ink-muted">
                    Note
                    <input
                        name="note"
                        data-test="tx-note"
                        value={txNote}
                        onChange={(e) => setTxNote(e.target.value)}
                        placeholder="Optional description"
                        className="mt-1 w-full rounded-xl border border-[var(--paper-border)] bg-[var(--paper-card)] px-2.5 py-1.5 text-sm normal-case text-[var(--ink)]"
                    />
                </label>
            </div>
        ),
    };
}

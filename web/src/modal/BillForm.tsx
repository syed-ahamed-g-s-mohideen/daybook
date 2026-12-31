import { BookDateField } from './BookDateField';
import { BookSelectField } from './BookSelectField';
import { type Form, type FormContext, categoryLister } from './formContext';
import type { Recurring } from '../../../shared/schemas';
import { TYPE_CATEGORIES, centsToInput, displayLabel, iconForAccount, iconForCategory } from './labels';
import { api } from '../api';
import { changedFields } from '../forms';
import { parseAmount } from '../../../shared/money';
import { useMadeAccounts } from './useMadeAccounts';
import { useState } from 'react';

/**
 * The form for a recurring payment: what is typed into it, how it is saved and how it looks.
 * @param form - What every form of the dialog works with.
 * @returns The typed fields, the save and the fields to show.
 */
export function useBillForm(form: FormContext): Form {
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
    // Bill (recurring) draft state
    const billEdit = request.type === 'bill' ? request.editing : undefined;
    const [billTitle, setBillTitle] = useState(billEdit?.name ?? '');
    const [billAmount, setBillAmount] = useState(billEdit ? centsToInput(billEdit.amount) : '');
    const [billKind, setBillKind] = useState<Recurring['kind']>(billEdit?.kind ?? 'expense');
    const [billEvery, setBillEvery] = useState<Recurring['every']>(billEdit?.every ?? 'monthly');
    const [billCategory, setBillCategory] = useState(billEdit?.category ?? 'utilities');
    const [billAccount, setBillAccount] = useState(billEdit?.accountId ?? accounts[0]?.id ?? '__custom_acc__');
    const [billStart, setBillStart] = useState(billEdit?.start ?? today);
    const [billEnd, setBillEnd] = useState(billEdit?.end ?? '');
    const [customCatName, setCustomCatName] = useState('');
    const customCatIcon = '☕';
    const makeAccount = useMadeAccounts();
    const categoryListFor = categoryLister(extraCategories);

    const save = async () => {
        const cents = parseAmount(billAmount);
        if (!cents || cents <= 0) {
            setError('Enter a valid positive amount.');
            return;
        }
        let accId = billAccount;
        if (accId === '__custom_acc__') {
            const created = await makeAccount('from', 'Bank', 'bank');
            accId = created.id;
        }
        let cat = billCategory;
        if (cat === '__custom__') {
            cat = customCatName.trim().toLowerCase();
            if (!cat) {
                setError('Enter a custom category name.');
                return;
            }
            onUpdateMeta((m) => ({ ...m, categoryIcons: { ...m.categoryIcons, [cat]: customCatIcon } }));
        }
        const payload = {
            name: billTitle.trim(),
            kind: billKind,
            amount: cents,
            accountId: accId,
            category: cat,
            every: billEvery,
            start: billStart,
        };
        if (billEdit && !isGone) {
            const changed = changedFields(billEdit, { ...payload, end: billEnd || null });
            await api(`/recurring/${billEdit.id}`, 'PATCH', changed);
        } else {
            await api('/recurring', 'POST', { ...payload, end: billEnd || undefined });
        }
        await onSaved();
        onClose();
        return;
    };

    return {
        fields: [
            billTitle,
            billAmount,
            billKind,
            billEvery,
            billCategory,
            billAccount,
            billStart,
            billEnd,
            customCatName,
        ],
        save,
        body: (
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                <label
                    className="col-span-2 block text-[11px] font-semibold tracking-wide uppercase"
                    style={{ color: 'var(--ink-muted)' }}
                >
                    Payment Name
                    <input
                        name="title"
                        data-test="bill-title"
                        required
                        value={billTitle}
                        onChange={(e) => setBillTitle(e.target.value)}
                        placeholder="e.g. Rent, Broadband, Gym"
                        className="mt-1 w-full rounded-xl border border-[var(--paper-border)] bg-[var(--paper-card)] px-2.5 py-1.5 text-sm normal-case text-[var(--ink)]"
                    />
                </label>
                <BookSelectField
                    fieldKey="billKind"
                    label="Type"
                    options={[
                        { value: 'expense', label: 'Expense', icon: '💸' },
                        { value: 'income', label: 'Income', icon: '💰' },
                    ]}
                    value={billKind}
                    openKey={openDd}
                    onToggle={toggleDd}
                    onPick={(val) => {
                        const kind = val as Recurring['kind'];
                        setBillKind(kind);
                        // A category that the other type does not have would make no sense there.
                        if (!categoryListFor(kind).includes(billCategory)) {
                            setBillCategory(TYPE_CATEGORIES[kind][0]);
                        }
                        setOpenDd(null);
                    }}
                />
                <label
                    className="block text-[11px] font-semibold tracking-wide uppercase"
                    style={{ color: 'var(--ink-muted)' }}
                >
                    Amount
                    <input
                        name="amount"
                        data-test="bill-amount"
                        inputMode="decimal"
                        required
                        placeholder="0.00"
                        value={billAmount}
                        onChange={(e) => setBillAmount(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[var(--paper-border)] bg-[var(--paper-card)] px-2.5 py-1.5 font-mono text-sm normal-case text-[var(--ink)]"
                    />
                </label>
                <BookSelectField
                    fieldKey="every"
                    label="Repeats"
                    options={[
                        { value: 'weekly', label: 'Weekly', icon: '📅' },
                        { value: 'monthly', label: 'Monthly', icon: '🗓️' },
                        { value: 'yearly', label: 'Yearly', icon: '📆' },
                    ]}
                    value={billEvery}
                    openKey={openDd}
                    onToggle={toggleDd}
                    onPick={(val) => {
                        setBillEvery(val as Recurring['every']);
                        setOpenDd(null);
                    }}
                />
                <BookSelectField
                    fieldKey="category"
                    label="Category"
                    options={[
                        ...categoryListFor(billKind).map((c) => ({
                            value: c,
                            label: displayLabel(c),
                            icon: iconForCategory(c, meta),
                        })),
                        { value: '__custom__', label: 'Custom Category…', icon: '＋', isAction: true },
                    ]}
                    value={billCategory}
                    openKey={openDd}
                    onToggle={toggleDd}
                    onPick={(val) => {
                        setBillCategory(val);
                        setOpenDd(null);
                    }}
                />
                <BookDateField
                    fieldKey="due"
                    label="Next Due Date"
                    value={billStart}
                    align="left"
                    openKey={openDd}
                    onToggle={toggleDd}
                    onPick={(iso) => {
                        setBillStart(iso);
                        setOpenDd(null);
                    }}
                />
                <BookDateField
                    fieldKey="end"
                    label="Last Date"
                    value={billEnd}
                    align="right"
                    allowClear
                    openKey={openDd}
                    onToggle={toggleDd}
                    onPick={(iso) => {
                        setBillEnd(iso);
                        setOpenDd(null);
                    }}
                />
                {accounts.length > 1 && (
                    <div className="col-span-2">
                        <BookSelectField
                            fieldKey="billAccount"
                            label="Account"
                            options={accounts.map((a) => ({
                                value: a.id,
                                label: a.name,
                                icon: iconForAccount(a, meta),
                            }))}
                            value={billAccount}
                            openKey={openDd}
                            onToggle={toggleDd}
                            onPick={(val) => {
                                setBillAccount(val);
                                setOpenDd(null);
                            }}
                        />
                    </div>
                )}
                {billCategory === '__custom__' && (
                    <div className="col-span-2 rounded-xl border border-[var(--paper-border)] bg-[var(--paper-left)] p-2.5">
                        <p className="mb-1.5 text-[10px] font-semibold tracking-wide uppercase text-[var(--ink-muted)]">
                            Custom Category &amp; Icon
                        </p>
                        <input
                            data-test="custom-category-name"
                            required
                            value={customCatName}
                            onChange={(e) => setCustomCatName(e.target.value)}
                            placeholder="e.g. Subscriptions, Hosting"
                            className="w-full rounded-xl border border-[var(--accent)] bg-[var(--paper-card)] px-2.5 py-1.5 text-sm text-[var(--ink)]"
                        />
                    </div>
                )}
            </div>
        ),
    };
}

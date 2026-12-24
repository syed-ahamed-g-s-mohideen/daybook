import type { LucideIcon } from 'lucide-react';
import {
    Banknote,
    Briefcase,
    Bus,
    Circle,
    Clapperboard,
    CreditCard,
    GraduationCap,
    HeartPulse,
    House,
    Landmark,
    PiggyBank,
    Plane,
    Plug,
    ShoppingBag,
    ShoppingBasket,
    Trash2,
    Utensils,
} from 'lucide-react';
import { createContext, useContext, type FormEvent, type ReactNode } from 'react';
import { formatMoney, parseAmount, type Currency } from '../../shared/money';
import { CATEGORIES, type Account, type Category } from '../../shared/schemas';

// App always provides the value, so there is no working default.
export const CurrencyContext = createContext<{ currency: Currency; setCurrency: (value: Currency) => void }>(null!);

export const CATEGORY_ICONS: Record<Category, LucideIcon> = {
    food: Utensils,
    groceries: ShoppingBasket,
    transport: Bus,
    rent: House,
    utilities: Plug,
    shopping: ShoppingBag,
    health: HeartPulse,
    entertainment: Clapperboard,
    travel: Plane,
    education: GraduationCap,
    salary: Briefcase,
    other: Circle,
};

export const ACCOUNT_ICONS: Record<Account['type'], LucideIcon> = {
    cash: Banknote,
    bank: Landmark,
    card: CreditCard,
    savings: PiggyBank,
};

export const BUTTON =
    'rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 cursor-pointer';
export const QUIET =
    'rounded-lg border border-stone-500 px-3 py-1.5 text-sm hover:bg-stone-200 dark:hover:bg-stone-800 cursor-pointer';

/**
 * @param props - Amount in hundredths.
 * @returns The amount in the chosen currency.
 */
export function Money({ value }: { value: number }) {
    return <>{formatMoney(value, useContext(CurrencyContext).currency)}</>;
}

/**
 * @param props - Page title, failure to show and content.
 * @returns A page.
 */
export function Page({ title, error, children }: { title: string; error?: string; children: ReactNode }) {
    return (
        <>
            <h1 className="mb-4 text-2xl font-semibold" data-test="title">
                {title}
            </h1>
            {error && (
                <p role="alert" data-test="error" className="mb-4 rounded-lg bg-red-100 px-3 py-2 text-red-900">
                    {error}
                </p>
            )}
            {children}
        </>
    );
}

/**
 * @param props - Heading and content.
 * @returns A boxed section.
 */
export function Card({ title, test, children }: { title: string; test: string; children: ReactNode }) {
    return (
        <section
            data-test={test}
            className="mb-4 rounded-xl border border-stone-300 bg-white p-4 dark:border-stone-700 dark:bg-stone-900"
        >
            <h2 className="mb-3 font-semibold">{title}</h2>
            {children}
        </section>
    );
}

/**
 * @param props - Label and control.
 * @returns A labelled control.
 */
export function Field({ label, children }: { label: string; children: ReactNode }) {
    return (
        <label className="block text-sm font-medium">
            {label}
            <span className="mt-1 block font-normal">{children}</span>
        </label>
    );
}

/**
 * A form that hands over what was filled in and clears itself when it was accepted.
 * @param props - What to do with the values, button text and fields.
 * @returns The form.
 */
export function Form({
    onSave,
    action,
    test,
    children,
}: {
    onSave: (values: Record<string, string>) => Promise<boolean>;
    action: string;
    test: string;
    children: ReactNode;
}) {
    /**
     * @param event - The submit.
     */
    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = event.currentTarget;
        const values = Object.fromEntries(new FormData(form)) as Record<string, string>;

        if (await onSave(values)) form.reset();
    };

    return (
        <form data-test={test} onSubmit={(event) => void submit(event)} className="grid gap-3 sm:grid-cols-2">
            {children}
            <button type="submit" className={`${BUTTON} self-end justify-self-start`} data-test="save">
                {action}
            </button>
        </form>
    );
}

/**
 * @param props - What to delete and what to call it.
 * @returns A delete button.
 */
export function Remove({ label, onClick }: { label: string; onClick: () => void }) {
    return (
        <button type="button" className={QUIET} aria-label={`Delete ${label}`} data-test="delete" onClick={onClick}>
            <Trash2 aria-hidden className="size-4" />
        </button>
    );
}

/**
 * @param props - What to say when a list has nothing.
 * @returns The message.
 */
export function Empty({ children }: { children: ReactNode }) {
    return (
        <p data-test="empty" className="text-sm text-stone-600 dark:text-stone-400">
            {children}
        </p>
    );
}

/**
 * @returns The options of a category list.
 */
export function CategoryOptions() {
    return (
        <>
            {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                    {category}
                </option>
            ))}
        </>
    );
}

/**
 * @param text - What was typed.
 * @returns The amount in hundredths.
 * @throws {Error} When it is not an amount.
 */
export function readAmount(text: string) {
    const amount = parseAmount(text);

    if (amount === undefined) throw new Error('Enter an amount such as 250 or 250.50');
    return amount;
}

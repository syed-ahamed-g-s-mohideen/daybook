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
    Pencil,
    PiggyBank,
    Plane,
    Plug,
    ShoppingBag,
    ShoppingBasket,
    Tag,
    Trash2,
    Utensils,
} from 'lucide-react';
import {
    createContext,
    useContext,
    useEffect,
    useRef,
    useState,
    type ButtonHTMLAttributes,
    type FormEvent,
    type ReactNode,
    type Ref,
} from 'react';
import { formatMoney, parseAmount, type Currency } from '../../shared/money';
import { CATEGORIES, type Account, type BuiltInCategory } from '../../shared/schemas';

// App always provides the value, so there is no working default.
export const CurrencyContext = createContext<{ currency: Currency; reload: () => Promise<void> }>(null!);

export const CATEGORY_ICONS: Record<BuiltInCategory, LucideIcon> = {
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
    'rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--accent-hover)] cursor-pointer aria-disabled:opacity-60';
const QUIET_BASE =
    'rounded-lg border border-[var(--paper-border)] bg-[var(--paper-card)] text-sm text-[var(--ink)] hover:bg-[var(--paper-left)] cursor-pointer aria-disabled:opacity-60';
export const QUIET = `${QUIET_BASE} px-3 py-1.5`;
export const QUIET_COMPACT = `${QUIET_BASE} shrink-0 px-1.5 py-1`;

// A row with an amount: the name takes the room that is left, and on a narrow screen the amount and buttons
// move to the next line instead of being squeezed.
export const ROW = 'flex flex-wrap items-center justify-end gap-1.5 py-1';
export const ROW_NAME = 'min-w-16 flex-1';

/**
 * Runs one task at a time, so pressing a button twice sends its request once. The button is only marked
 * as disabled, because a really disabled one would drop the keyboard focus.
 * @returns Whether a task is running, and a way to start one.
 */
function useOneAtATime() {
    const running = useRef(false);
    const [busy, setBusy] = useState(false);
    const start = async (task: () => Promise<unknown>) => {
        if (running.current) return;
        running.current = true;
        setBusy(true);
        await task();
        running.current = false;
        setBusy(false);
    };

    return [busy, start] as const;
}

/**
 * @param props - What to do, and the rest of the button.
 * @returns A button that waits for what it started.
 */
export function Action({
    onClick,
    ref,
    ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> & {
    onClick: () => Promise<unknown>;
    ref?: Ref<HTMLButtonElement>;
}) {
    const [busy, start] = useOneAtATime();

    return <button ref={ref} type="button" {...rest} aria-disabled={busy} onClick={() => void start(onClick)} />;
}

/**
 * @param props - The amount in hundredths.
 * @returns It as money, which moves to another line as a whole.
 */
export function Money({ value }: { value: number }) {
    return (
        <span className="shrink-0 whitespace-nowrap">{formatMoney(value, useContext(CurrencyContext).currency)}</span>
    );
}

/**
 * @param props - Page title, failure to show and content.
 * @returns A page.
 */
export function Page({ title, error, children }: { title: string; error?: string; children: ReactNode }) {
    const errorBox = useRef<HTMLParagraphElement>(null);

    useEffect(() => {
        if (error) errorBox.current!.scrollIntoView({ block: 'nearest' });
    }, [error]);

    return (
        <>
            <title>{`${title} - Daybook`}</title>
            <h1
                tabIndex={-1}
                className="mb-5 border-b border-[var(--paper-border)] pb-2.5 font-serif text-2xl font-bold tracking-tight text-[var(--ink)] sm:text-3xl"
                data-test="title"
            >
                {title}
            </h1>
            {error && (
                <p
                    ref={errorBox}
                    role="alert"
                    data-test="error"
                    className="mb-4 rounded-lg bg-[var(--error-bg)] px-3 py-2 text-[var(--error-ink)]"
                >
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
        <section data-test={test} className="journal-card mb-4 min-w-0 rounded-xl p-3.5 sm:p-4">
            <h2 className="mb-2.5 font-serif text-base font-bold text-[var(--ink)]">{title}</h2>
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
    columns = 2,
    children,
}: {
    onSave: (values: Record<string, string>) => Promise<boolean>;
    action: string;
    test: string;
    columns?: 1 | 2;
    children: ReactNode;
}) {
    const [busy, start] = useOneAtATime();

    /**
     * @param event - The submit.
     */
    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = event.currentTarget;
        const values = Object.fromEntries(new FormData(form)) as Record<string, string>;

        void start(async () => {
            if (!(await onSave(values))) return;

            // What was typed while this was saving belongs to the next entry, so it is put back.
            const typed = [...new FormData(form)].filter(([name, value]) => value !== values[name]);

            form.reset();
            for (const [name, value] of typed) (form.elements.namedItem(name) as HTMLInputElement).value = `${value}`;
        });
    };

    return (
        <form data-test={test} onSubmit={submit} className={columns === 1 ? 'grid gap-3' : 'grid gap-3 sm:grid-cols-2'}>
            {children}
            <button
                type="submit"
                className={`${BUTTON} self-end justify-self-start`}
                data-test="save"
                aria-disabled={busy}
            >
                {action}
            </button>
        </form>
    );
}

/**
 * @param props - What to edit and what to call it.
 * @returns An edit button.
 */
export function EditButton({ label, onClick }: { label: string; onClick: () => void }) {
    return (
        <button type="button" className="icon-action" aria-label={`Edit ${label}`} data-test="edit" onClick={onClick}>
            <Pencil aria-hidden className="size-3.5" />
        </button>
    );
}

/**
 * @param props - What to delete and what to call it.
 * @returns A delete button.
 */
export function Remove({ label, onClick }: { label: string; onClick: () => Promise<unknown> }) {
    const button = useRef<HTMLButtonElement>(null);

    /** Runs the delete and keeps keyboard focus on a neighbouring row or the page heading. */
    const remove = async () => {
        const item = button.current!.closest('li, [data-test="checklist"]')!;
        const target =
            item.nextElementSibling?.querySelector<HTMLButtonElement>('[data-test="delete"]') ??
            item.previousElementSibling?.querySelector<HTMLButtonElement>('[data-test="delete"]') ??
            document.querySelector<HTMLElement>('main h1')!;

        await onClick();
        requestAnimationFrame(() => {
            if (!item.isConnected) target.focus();
        });
    };

    return (
        <Action
            ref={button}
            className="icon-action icon-action-danger"
            aria-label={`Delete ${label}`}
            data-test="delete"
            onClick={remove}
        >
            <Trash2 aria-hidden className="size-3.5" />
        </Action>
    );
}

/**
 * @param props - What to say when a list has nothing.
 * @returns The message.
 */
export function Empty({ children }: { children: ReactNode }) {
    return (
        <p data-test="empty" className="text-sm text-[var(--ink-muted)]">
            {children}
        </p>
    );
}

/**
 * Capitalizes the first letter of a short label such as a category or frequency.
 * @param value - Lowercase key.
 * @returns Title-cased label.
 */
export function titleCase(value: string) {
    return value[0].toUpperCase() + value.slice(1);
}

export const CUSTOM_CATEGORY = '__custom__';

/**
 * Picks the icon for a built-in category or a tag icon for a custom category.
 * @param name - Category name.
 * @returns Matching icon component.
 */
export function categoryIcon(name: string): LucideIcon {
    return CATEGORY_ICONS[name.toLowerCase() as BuiltInCategory] ?? Tag;
}

/**
 * Resolves the submitted category value, using the custom input when "+ Custom Category..." is chosen.
 * @param chosen - Value selected from the category dropdown.
 * @param custom - Value typed in the custom category box.
 * @returns The category to save.
 */
export function resolveCategory(chosen: string, custom?: string) {
    return chosen === CUSTOM_CATEGORY ? custom! : chosen;
}

/**
 * Category selector offering built-in options, previously used custom categories, and a custom entry input.
 * @param props - Optional initial category and extra custom categories already saved.
 * @returns Category select field and conditional custom text input.
 */
export function CategoryField({ defaultValue, extra }: { defaultValue?: string; extra: string[] }) {
    const [custom, setCustom] = useState(false);
    const select = useRef<HTMLSelectElement>(null);
    const options = [...new Set([...CATEGORIES, ...extra])];

    useEffect(() => {
        const form = select.current!.form!;
        const clear = () => setCustom(false);

        form.addEventListener('reset', clear);
        return () => form.removeEventListener('reset', clear);
    }, []);

    return (
        <>
            <Field label="Category">
                <select
                    ref={select}
                    name="category"
                    defaultValue={defaultValue}
                    onChange={(event) => setCustom(event.target.value === CUSTOM_CATEGORY)}
                >
                    {options.map((category) => (
                        <option key={category} value={category}>
                            {titleCase(category)}
                        </option>
                    ))}
                    <option value={CUSTOM_CATEGORY}>+ Custom Category...</option>
                </select>
            </Field>
            {custom && (
                <Field label="Custom Category">
                    <input name="customCategory" data-test="custom-category" placeholder="e.g. Pets, Gym" required />
                </Field>
            )}
        </>
    );
}

/**
 * Formats an amount in hundredths as a plain decimal string for form inputs.
 * @param value - The amount in hundredths.
 * @returns The amount formatted to two decimal places.
 */
export function formatPlainAmount(value: number) {
    return (value / 100).toFixed(2);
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

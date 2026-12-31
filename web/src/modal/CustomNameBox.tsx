/**
 * A name and an icon of one’s own, for an account or a category.
 * @param props - Heading, icons to choose from, what is picked and typed, and how to change it.
 * @returns The box.
 */
export function CustomNameBox({
    title,
    choices,
    iconLabel,
    icon,
    onPickIcon,
    kind,
    name,
    onName,
    placeholder,
}: {
    title: string;
    choices: string[];
    iconLabel: string;
    icon: string;
    onPickIcon: (icon: string) => void;
    kind: 'account' | 'toAccount' | 'category';
    name: string;
    onName: (name: string) => void;
    placeholder: string;
}) {
    return (
        <div className="col-span-2 rounded-xl border border-[var(--paper-border)] bg-[var(--paper-left)] p-2.5">
            <p className="mb-1.5 text-[10px] font-semibold tracking-wide uppercase text-[var(--ink-muted)]">{title}</p>
            <div className="mb-2 grid grid-cols-6 gap-1">
                {choices.map((ic) => (
                    <button
                        key={ic}
                        type="button"
                        aria-label={`${iconLabel} ${ic}`}
                        aria-pressed={icon === ic}
                        className="flex h-7 cursor-pointer items-center justify-center rounded-lg border text-sm"
                        style={
                            icon === ic
                                ? { background: 'var(--accent-soft)', borderColor: 'var(--accent)' }
                                : { background: 'var(--paper-card)', borderColor: 'var(--paper-border)' }
                        }
                        onClick={() => onPickIcon(ic)}
                    >
                        {ic}
                    </button>
                ))}
            </div>
            <input
                data-test={
                    {
                        account: 'custom-account-name',
                        toAccount: 'custom-to-account-name',
                        category: 'custom-category-name',
                    }[kind]
                }
                required
                value={name}
                onChange={(e) => onName(e.target.value)}
                placeholder={placeholder}
                className="w-full rounded-xl border border-[var(--accent)] bg-[var(--paper-card)] px-2.5 py-1.5 text-sm text-[var(--ink)]"
            />
        </div>
    );
}

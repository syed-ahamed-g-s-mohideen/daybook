import { CURRENCIES, type Currency } from '../../../shared/money';
import { type BookTheme, THEMES } from '../app/settings';
import type { Profile } from '../profiles';
import { useState } from 'react';
import { api, SIGNED_OUT } from '../api';
import { saver } from '../journal/useDayPage';
import { signedInAs } from '../scope';

/**
 * The swatches of all themes, with the one in use marked and named.
 * @param props - The choice and its change.
 * @param props.theme - The theme in use.
 * @param props.onChangeTheme - Takes another one.
 * @returns The group of swatches.
 */
function ThemeSwatches({ theme, onChangeTheme }: { theme: BookTheme; onChangeTheme: (next: BookTheme) => void }) {
    return (
        <div className="mt-1 border-t border-[var(--paper-border)] px-2 pt-2 pb-1">
            <p className="mb-1.5 flex justify-between gap-2 text-[12px] font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
                <span id="theme-heading">Book theme</span>
                <span className="normal-case">{THEMES.find(({ id }) => id === theme)!.label}</span>
            </p>
            <div role="group" aria-labelledby="theme-heading" className="grid grid-cols-6 gap-1.5">
                {THEMES.map(({ id, label, cover, paper }) => (
                    <button
                        key={id}
                        type="button"
                        data-test={`theme-option-${id}`}
                        aria-label={`${label} theme`}
                        aria-pressed={theme === id}
                        title={label}
                        className="theme-swatch"
                        style={{ background: `linear-gradient(90deg, ${cover} 0 70%, ${paper} 70%)` }}
                        onClick={() => onChangeTheme(id)}
                    >
                        {theme === id && <span aria-hidden>✓</span>}
                    </button>
                ))}
            </div>
        </div>
    );
}

/**
 * Who is signed in, and the way out. What is still being written is saved before the session ends.
 * @returns The line.
 */
function SessionLine() {
    const [failed, setFailed] = useState(false);
    /**
     * Saves, ends the session and shows the sign-in book.
     */
    const signOut = async () => {
        await saver.flush();
        try {
            await api('/auth/logout', 'POST');
        } catch {
            setFailed(true);
            return;
        }
        window.location.hash = '';
        window.dispatchEvent(new Event(SIGNED_OUT));
    };

    return (
        <div className="mt-1 flex items-center justify-between gap-2 border-t border-[var(--paper-border)] px-2.5 pt-2 pb-1 text-[12px]">
            <span className="truncate text-[var(--ink-muted)]">
                {failed ? 'Could not sign out. Try again.' : `Signed in as ${signedInAs().username}`}
            </span>
            <button
                type="button"
                data-test="sign-out-btn"
                className="min-h-6 shrink-0 cursor-pointer font-bold underline"
                onClick={() => void signOut()}
            >
                Sign out
            </button>
        </div>
    );
}

/**
 * Menu of profiles, themes and currency.
 * @param props - Choices and actions.
 * @param props.profiles - All profiles.
 * @param props.workspace - Id of the open one.
 * @param props.currency - Currency in use.
 * @param props.isOpen - Whether the list is open.
 * @param props.onToggle - Opens or closes it.
 * @param props.onSwitchProfile - Opens another profile.
 * @param props.onChangeCurrency - Changes the currency.
 * @param props.theme - Theme in use.
 * @param props.onChangeTheme - Changes the theme.
 * @param props.onNewProfile - Opens the form of a new profile.
 * @param props.onClearWorkspace - Asks to delete everything.
 * @returns Book-styled profile switcher dropdown.
 */
export function ProfileDropdown({
    profiles,
    workspace,
    currency,
    isOpen,
    onToggle,
    onSwitchProfile,
    onChangeCurrency,
    theme,
    onChangeTheme,
    onNewProfile,
    onClearWorkspace,
}: {
    profiles: Profile[];
    workspace: string;
    currency: Currency;
    isOpen: boolean;
    onToggle: () => void;
    onSwitchProfile: (id: string) => void;
    onChangeCurrency: (next: Currency) => void;
    theme: BookTheme;
    onChangeTheme: (next: BookTheme) => void;
    onNewProfile: () => void;
    onClearWorkspace: () => void;
}) {
    const current = profiles.find((p) => p.id === workspace)!;

    return (
        <div className="relative min-w-0 max-w-[150px] sm:max-w-[205px]">
            <button
                type="button"
                data-test="profile-trigger"
                aria-label={`Journal profile: ${current.name}`}
                aria-expanded={isOpen}
                className="book-dd-trigger w-full text-xs sm:text-sm"
                onClick={(ev) => {
                    ev.stopPropagation();
                    onToggle();
                }}
            >
                <span className="flex min-w-0 items-center gap-1.5 truncate">
                    <span className="shrink-0" aria-hidden>
                        {current.icon}
                    </span>
                    <span className="truncate">{current.name}</span>
                </span>
                <svg
                    className="dd-chev h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4"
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
                    data-test="profile-menu"
                    className="book-dd-menu book-dd-menu-profile"
                    onClick={(ev) => ev.stopPropagation()}
                >
                    {profiles.map((prof) => (
                        <button
                            key={prof.id}
                            type="button"
                            data-test={`profile-option-${prof.id}`}
                            className={`book-dd-option ${prof.id === workspace ? 'selected' : ''}`}
                            onClick={() => onSwitchProfile(prof.id)}
                        >
                            <span className="flex items-center gap-2 whitespace-nowrap">
                                <span className="inline-flex w-5 shrink-0 justify-center" aria-hidden>
                                    {prof.icon}
                                </span>
                                <span>{prof.name}</span>
                            </span>
                            {prof.id === workspace && <span className="text-xs font-bold">✓</span>}
                        </button>
                    ))}

                    <ThemeSwatches theme={theme} onChangeTheme={onChangeTheme} />

                    <div className="mt-1 border-t border-[var(--paper-border)] px-2 pt-2 pb-1">
                        <p className="mb-1 text-[12px] font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
                            Currency
                        </p>
                        <div role="group" aria-describedby="currency-note" className="grid grid-cols-4 gap-1">
                            {CURRENCIES.map((cur) => (
                                <button
                                    key={cur}
                                    type="button"
                                    data-test={`currency-${cur}`}
                                    aria-pressed={currency === cur}
                                    className={`cursor-pointer rounded-md border py-1 font-mono text-[12px] font-bold ${currency === cur ? 'text-white' : ''}`}
                                    style={
                                        currency === cur
                                            ? { background: 'var(--accent-btn)', borderColor: 'var(--accent-btn)' }
                                            : {
                                                  background: 'var(--paper-card)',
                                                  borderColor: 'var(--paper-border)',
                                                  color: 'var(--ink)',
                                              }
                                    }
                                    onClick={() => onChangeCurrency(cur)}
                                >
                                    {cur}
                                </button>
                            ))}
                        </div>
                        <p id="currency-note" className="mt-1 text-[12px] text-[var(--ink-muted)]">
                            Only the sign changes. Amounts are not converted.
                        </p>
                    </div>

                    <button
                        type="button"
                        data-test="new-profile-btn"
                        className="book-dd-add whitespace-nowrap"
                        onClick={onNewProfile}
                    >
                        <span aria-hidden>＋</span>
                        <span>New Journal Profile</span>
                    </button>
                    <button
                        type="button"
                        data-test="clear-workspace-btn"
                        className="mt-3 flex w-full cursor-pointer items-center gap-2 border-t border-[var(--paper-border)] px-2.5 pt-2.5 pb-1.5 text-left text-[12px] font-semibold text-[var(--danger-ink)] hover:bg-rose-500/10"
                        onClick={onClearWorkspace}
                    >
                        <span aria-hidden>🗑️</span>
                        <span>Clear Workspace Data</span>
                    </button>
                    <SessionLine />
                </div>
            )}
        </div>
    );
}

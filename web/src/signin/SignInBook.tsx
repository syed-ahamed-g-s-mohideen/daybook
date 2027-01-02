import { useEffect, useState } from 'react';
import { type BookTheme, THEME_KEY, THEMES, applyTheme, loadTheme } from '../app/settings';
import { ThemeSwatches } from '../book/ProfileDropdown';
import type { Entered, SignedIn } from '../../../shared/account';
import { RecoveryPage } from './RecoveryPage';
import { SignInPage } from './SignInPage';
import { SignUpPage } from './SignUpPage';
import { pageOutline } from '../utils/pageCurve';

const PAGES = [
    { id: 'in', side: 'left', tab: 'Sign in', Page: SignInPage },
    { id: 'up', side: 'right', tab: 'New book', Page: SignUpPage },
] as const;

/**
 * The colour of the book, chosen on its own page as it is inside; it stays chosen once the book is open.
 * @param props - The colour and how to change it.
 * @param props.theme - The theme in use.
 * @param props.onChange - Takes another one.
 * @returns The button and the swatches it opens.
 */
function ThemeChoice({ theme, onChange }: { theme: BookTheme; onChange: (next: BookTheme) => void }) {
    const [isOpen, setOpen] = useState(false);
    const { icon, label } = THEMES.find(({ id }) => id === theme)!;

    return (
        <div className="signin-theme" onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}>
            <button
                type="button"
                data-test="signin-theme"
                aria-expanded={isOpen}
                aria-label={`Book theme: ${label}. Choose another`}
                className="book-dd-trigger text-sm"
                onClick={() => setOpen(!isOpen)}
            >
                <span aria-hidden>{icon}</span> {label}
            </button>
            {isOpen && (
                <div className="signin-theme-panel">
                    <ThemeSwatches theme={theme} onChangeTheme={onChange} />
                </div>
            )}
        </div>
    );
}

/**
 * The book that is shown until someone signs in: on a computer one page to sign in and the facing one to sign up,
 * on a phone or tablet a one-sided spiral notebook whose tabs at the foot choose the page.
 * @param props - What to say and what happens next.
 * @param props.problem - Why the session could not be checked, if it could not.
 * @param props.onSignedIn - Takes the account.
 * @returns The book.
 */
export function SignInBook({ problem, onSignedIn }: { problem: string; onSignedIn: (account: SignedIn) => void }) {
    const [open, setOpen] = useState<'in' | 'up'>('in');
    const [theme, setTheme] = useState<BookTheme>(loadTheme);
    // Someone let in, whose recovery code has to be written down first, and the page that it is shown on.
    const [noting, setNoting] = useState<{ on: 'in' | 'up'; account: SignedIn; code: string }>();

    /**
     * Opens the book, or shows the recovery code that came with the account.
     * @param on - The page that was sent.
     * @param entered - Who was let in.
     */
    const enter = (on: 'in' | 'up', entered: Entered) => {
        const { recoveryCode, ...account } = entered;

        if (recoveryCode) setNoting({ on, account, code: recoveryCode });
        else onSignedIn(account);
    };

    useEffect(() => applyTheme(theme), [theme]);

    /**
     * Takes a colour, and keeps it for the book and the next visit.
     * @param next - The theme.
     */
    const chooseTheme = (next: BookTheme) => {
        setTheme(next);
        localStorage.setItem(THEME_KEY, next);
    };

    return (
        <main className="desk-surface signin-desk">
            <h1 className="signin-title">Daybook</h1>
            {problem && (
                <p role="status" data-test="signin-problem" className="signin-message">
                    {problem}
                </p>
            )}
            <div className="book-cover signin-cover rounded-2xl sm:rounded-3xl">
                <div className="spiral-bar" aria-hidden>
                    {Array.from({ length: 12 }, (_, ring) => (
                        <span key={ring} className="spiral-ring" />
                    ))}
                </div>
                <div className="signin-spread">
                    {PAGES.map(({ id, side, Page }) => (
                        <section
                            key={id}
                            className={`signin-page paper-sheet-${side} ${open === id ? '' : 'is-away'}`}
                            style={{ clipPath: pageOutline(side) }}
                        >
                            <div className="signin-head">
                                <p className="signin-running-head" aria-hidden>
                                    <span className="fill-accent">D</span> Daybook
                                </p>
                                <ThemeChoice theme={theme} onChange={chooseTheme} />
                            </div>
                            {!noting && <Page onEntered={(account) => enter(id, account)} />}
                            {noting?.on === id && (
                                <RecoveryPage
                                    username={noting.account.username}
                                    code={noting.code}
                                    onKept={() => onSignedIn(noting.account)}
                                />
                            )}
                        </section>
                    ))}
                    <span className="signin-ribbon silk-ribbon-fabric" aria-hidden />
                </div>
                {!noting && (
                    <nav className="signin-tabs pad-bottom-tabs" aria-label="Sign in or start a book">
                        {PAGES.map(({ id, tab }, index) => (
                            <button
                                key={id}
                                type="button"
                                data-test={`signin-tab-${id}`}
                                aria-current={open === id ? 'page' : undefined}
                                className={`bottom-bookmark ${open === id ? 'active' : ''}`}
                                style={{ ['--tab-ink' as string]: `var(--tab-${index})` }}
                                onClick={() => setOpen(id)}
                            >
                                {tab}
                            </button>
                        ))}
                    </nav>
                )}
            </div>
        </main>
    );
}

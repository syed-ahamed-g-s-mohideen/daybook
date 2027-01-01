import { useEffect, useState, type FormEvent } from 'react';
import { type BookTheme, THEME_KEY, THEMES, applyTheme, loadTheme } from '../app/settings';
import { ThemeSwatches } from '../book/ProfileDropdown';
import { OWNER, PASSWORD_RULES, type SignedIn } from '../../../shared/account';
import { api } from '../api';
import { pageOutline } from '../utils/pageCurve';

/**
 * One written line of a form, with its name above it.
 * @param props - The field.
 * @param props.label - Its name.
 * @param props.form - Which page it is written on.
 * @param props.name - What is written on it.
 * @param props.type - Kind of input.
 * @param props.autoComplete - What the browser may fill in.
 * @param props.value - What is written.
 * @param props.onWrite - Takes what is written.
 * @returns The field.
 */
function Field({
    label,
    form,
    name,
    type = 'text',
    autoComplete,
    value,
    onWrite,
}: {
    label: string;
    form: 'signin' | 'signup';
    name: string;
    type?: string;
    autoComplete: string;
    value: string;
    onWrite: (value: string) => void;
}) {
    return (
        <label className="signin-field">
            <span>{label}</span>
            <input
                className="ink-field"
                data-test={form === 'signin' ? `signin-${name}` : `signup-${name}`}
                name={name}
                type={type}
                autoComplete={autoComplete}
                required
                spellCheck={false}
                value={value}
                onChange={(event) => onWrite(event.target.value)}
            />
        </label>
    );
}

/**
 * Sends a form, and says what went wrong.
 * @param path - Address below /api.
 * @param body - What the form holds.
 * @param onSignedIn - Takes the account once the server lets it in.
 * @returns The message to show, whether the answer is awaited, and the sender.
 */
function useSending(path: string, body: object, onSignedIn: (account: SignedIn) => void) {
    const [message, setMessage] = useState('');
    const [isSending, setSending] = useState(false);
    /**
     * Sends the form.
     * @param event - The submission.
     */
    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setSending(true);
        setMessage('');
        try {
            onSignedIn(await api<SignedIn>(path, 'POST', body));
        } catch (error) {
            setMessage((error as Error).message);
            setSending(false);
        }
    };

    return { message, isSending, submit };
}

/**
 * The page that signs in, with the account anyone may try.
 * @param props - What happens next.
 * @param props.onSignedIn - Takes the account.
 * @returns The page.
 */
function SignInPage({ onSignedIn }: { onSignedIn: (account: SignedIn) => void }) {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const { message, isSending, submit } = useSending('/auth/login', { username, password }, onSignedIn);

    return (
        <form data-test="signin-form" onSubmit={(event) => void submit(event)}>
            <h2>Open your book</h2>
            <p className="signin-lead">Welcome back. Sign in to carry on where you stopped.</p>
            <Field
                label="Username"
                form="signin"
                name="username"
                autoComplete="username"
                value={username}
                onWrite={setUsername}
            />
            <Field
                label="Password"
                form="signin"
                name="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onWrite={setPassword}
            />
            <p role="alert" data-test="signin-message" className="signin-message">
                {message}
            </p>
            <button type="submit" data-test="signin-submit" className="signin-submit fill-accent" disabled={isSending}>
                Sign in
            </button>
            <div className="signin-note" data-test="demo-account">
                <p>Just looking? This book is already filled in:</p>
                <p className="signin-note-key">
                    Username <b>{OWNER.username}</b> · Password <b>{OWNER.password}</b>
                </p>
                <button
                    type="button"
                    data-test="use-demo"
                    className="pen-button"
                    onClick={() => {
                        setUsername(OWNER.username);
                        setPassword(OWNER.password);
                    }}
                >
                    Write it in for me
                </button>
            </div>
        </form>
    );
}

/**
 * The page that starts a new book, ticking off what the password has.
 * @param props - What happens next.
 * @param props.onSignedIn - Takes the account.
 * @returns The page.
 */
function SignUpPage({ onSignedIn }: { onSignedIn: (account: SignedIn) => void }) {
    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [again, setAgain] = useState('');
    const { message, isSending, submit } = useSending('/auth/signup', { username, email, password }, onSignedIn);
    const rules = [
        ...PASSWORD_RULES.map(({ id, label, pattern }) => ({ id, label, isMet: pattern.test(password) })),
        { id: 'match', label: 'Both passwords are the same', isMet: password !== '' && password === again },
    ];

    return (
        <form data-test="signup-form" onSubmit={(event) => void submit(event)}>
            <h2>Start a new book</h2>
            <p className="signin-lead">A clean book of your own, ready for the first entry.</p>
            <Field
                label="Username"
                form="signup"
                name="username"
                autoComplete="username"
                value={username}
                onWrite={setUsername}
            />
            <Field
                label="Email"
                form="signup"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onWrite={setEmail}
            />
            <Field
                label="Password"
                form="signup"
                name="password"
                type="password"
                autoComplete="new-password"
                value={password}
                onWrite={setPassword}
            />
            <Field
                label="Confirm password"
                form="signup"
                name="confirm"
                type="password"
                autoComplete="new-password"
                value={again}
                onWrite={setAgain}
            />
            <ul className="signin-rules" aria-label="The password needs">
                {rules.map(({ id, label, isMet }) => (
                    <li key={id} data-test={`rule-${id}`} data-met={isMet}>
                        <span aria-hidden>{isMet ? '✓' : '✗'}</span>
                        <span>{label}</span>
                        <span className="sr-only">{isMet ? '- done' : '- not yet'}</span>
                    </li>
                ))}
            </ul>
            <p role="alert" data-test="signup-message" className="signin-message">
                {message}
            </p>
            <button
                type="submit"
                data-test="signup-submit"
                className="signin-submit fill-accent"
                disabled={isSending || rules.some((rule) => !rule.isMet)}
            >
                Create my book
            </button>
        </form>
    );
}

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
                            <Page onSignedIn={onSignedIn} />
                        </section>
                    ))}
                    <span className="signin-ribbon silk-ribbon-fabric" aria-hidden />
                </div>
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
            </div>
        </main>
    );
}

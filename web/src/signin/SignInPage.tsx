import { useState } from 'react';
import { Field } from './Field';
import { OWNER } from '../../../shared/account';
import { ResetPage } from './ResetPage';
import { type PageProps, useSending } from './useSending';

/**
 * The page that signs in, or that sets a new password once the old one is forgotten.
 * @param props - What happens next.
 * @param props.onEntered - Takes the account.
 * @returns The page.
 */
export function SignInPage({ onEntered }: PageProps) {
    const [shown, setShown] = useState<'first' | 'reset' | 'back'>('first');

    if (shown === 'reset') return <ResetPage onEntered={onEntered} onBack={() => setShown('back')} />;
    return <SignInForm onEntered={onEntered} isBack={shown === 'back'} onForgotten={() => setShown('reset')} />;
}

/**
 * The form that signs in, with the account anyone may try.
 * @param props - What happens next.
 * @param props.onEntered - Takes the account.
 * @param props.isBack - Whether the person has come back from the page for a forgotten password.
 * @param props.onForgotten - Opens that page.
 * @returns The form.
 */
function SignInForm({ onEntered, isBack, onForgotten }: PageProps & { isBack: boolean; onForgotten: () => void }) {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const { message, isSending, submit } = useSending('/auth/login', { username, password }, onEntered);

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
                isFirst={isBack}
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
            <button type="button" data-test="forgot-password" className="signin-link" onClick={onForgotten}>
                Forgot your password?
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

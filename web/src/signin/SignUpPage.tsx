import { useState } from 'react';
import { Field } from './Field';
import { isGoodPassword, NewPassword, Rule } from './Rules';
import { type PageProps, useSending } from './useSending';
import { USERNAME_RULE } from '../../../shared/account';

/**
 * The page that starts a new book, ticking off what the name and the password have.
 * @param props - What happens next.
 * @param props.onEntered - Takes the account.
 * @returns The page.
 */
export function SignUpPage({ onEntered }: PageProps) {
    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [again, setAgain] = useState('');
    const { message, isSending, submit } = useSending('/auth/signup', { username, email, password }, onEntered);
    const isGoodName = USERNAME_RULE.pattern.test(username);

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
                hint={<Rule data-test="rule-username" label={USERNAME_RULE.label} isMet={isGoodName} />}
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
            <NewPassword
                form="signup"
                label="Password"
                password={password}
                again={again}
                onPassword={setPassword}
                onAgain={setAgain}
            />
            <p role="alert" data-test="signup-message" className="signin-message">
                {message}
            </p>
            <button
                type="submit"
                data-test="signup-submit"
                className="signin-submit fill-accent"
                disabled={isSending || !isGoodName || !isGoodPassword(password, again)}
            >
                Create my book
            </button>
        </form>
    );
}

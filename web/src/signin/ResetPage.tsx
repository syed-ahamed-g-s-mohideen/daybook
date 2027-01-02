import { useState } from 'react';
import { Field } from './Field';
import { isGoodPassword, NewPassword } from './Rules';
import { type PageProps, useSending } from './useSending';

/**
 * The page that sets a new password with the recovery code of the book.
 * @param props - What happens next.
 * @param props.onEntered - Takes the account.
 * @param props.onBack - Goes back to signing in.
 * @returns The page.
 */
export function ResetPage({ onEntered, onBack }: PageProps & { onBack: () => void }) {
    const [username, setUsername] = useState('');
    const [code, setCode] = useState('');
    const [password, setPassword] = useState('');
    const [again, setAgain] = useState('');
    const { message, isSending, submit } = useSending('/auth/reset', { username, code, password }, onEntered);

    return (
        <form data-test="reset-form" onSubmit={(event) => void submit(event)}>
            <h2>Set a new password</h2>
            <p className="signin-lead">You need the recovery code that you wrote down when you got your book.</p>
            <Field
                label="Username"
                form="reset"
                name="username"
                autoComplete="username"
                value={username}
                isFirst
                onWrite={setUsername}
            />
            <Field
                label="Recovery code"
                form="reset"
                name="code"
                autoComplete="off"
                value={code}
                hint="16 letters and numbers. Dashes and capitals do not matter."
                onWrite={setCode}
            />
            <NewPassword
                form="reset"
                label="New password"
                password={password}
                again={again}
                onPassword={setPassword}
                onAgain={setAgain}
            />
            <p role="alert" data-test="reset-message" className="signin-message">
                {message}
            </p>
            <button
                type="submit"
                data-test="reset-submit"
                className="signin-submit fill-accent"
                disabled={isSending || !isGoodPassword(password, again)}
            >
                Set it and open my book
            </button>
            <button type="button" data-test="reset-back" className="signin-link" onClick={onBack}>
                Back to signing in
            </button>
        </form>
    );
}

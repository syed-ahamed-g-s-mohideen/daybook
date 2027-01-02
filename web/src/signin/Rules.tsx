import { Field } from './Field';
import { PASSWORD_RULES } from '../../../shared/account';

/**
 * One rule, ticked once it is followed.
 * @param props - The rule.
 * @param props.data-test - Name for the tests.
 * @param props.label - Its words.
 * @param props.isMet - Whether it is followed.
 * @returns The line.
 */
export function Rule({ 'data-test': test, label, isMet }: { 'data-test': string; label: string; isMet: boolean }) {
    return (
        <span className="signin-rule" data-test={test} data-met={isMet}>
            <span aria-hidden>{isMet ? '✓' : '✗'}</span>
            <span>{label}</span>
            <span className="sr-only">{isMet ? '- done' : '- not yet'}</span>
        </span>
    );
}

/**
 * Tells whether a new password can be used.
 * @param password - The password.
 * @param again - The same, written a second time.
 * @returns True when it follows every rule and both are the same.
 */
export const isGoodPassword = (password: string, again: string) =>
    password === again && PASSWORD_RULES.every(({ pattern }) => pattern.test(password));

/**
 * A new password, written twice, with the rules that it follows ticked off.
 * @param props - The password.
 * @param props.form - Which page it is written on.
 * @param props.label - Name of the first field.
 * @param props.password - What is written.
 * @param props.again - What is written the second time.
 * @param props.onPassword - Takes the first.
 * @param props.onAgain - Takes the second.
 * @returns Both fields and the rules.
 */
export function NewPassword({
    form,
    label,
    password,
    again,
    onPassword,
    onAgain,
}: {
    form: 'signup' | 'reset';
    label: string;
    password: string;
    again: string;
    onPassword: (value: string) => void;
    onAgain: (value: string) => void;
}) {
    const rules = [
        ...PASSWORD_RULES.map(({ id, label, pattern }) => ({ id, label, isMet: pattern.test(password) })),
        { id: 'match', label: 'Both passwords are the same', isMet: password !== '' && password === again },
    ];
    const line = { form, type: 'password', autoComplete: 'new-password' };

    return (
        <>
            <Field {...line} label={label} name="password" value={password} onWrite={onPassword} />
            <Field {...line} label="Confirm password" name="confirm" value={again} onWrite={onAgain} />
            <ul className="signin-rules" aria-label="The password needs">
                {rules.map(({ id, label, isMet }) => (
                    <li key={id}>
                        <Rule
                            data-test={form === 'signup' ? `rule-${id}` : `reset-rule-${id}`}
                            label={label}
                            isMet={isMet}
                        />
                    </li>
                ))}
            </ul>
        </>
    );
}

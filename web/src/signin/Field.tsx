import type { ReactNode } from 'react';

/**
 * One written line of a form, with its name above it.
 * @param props - The field.
 * @param props.label - Its name.
 * @param props.form - Which page it is written on.
 * @param props.name - What is written on it.
 * @param props.type - Kind of input.
 * @param props.autoComplete - What the browser may fill in.
 * @param props.value - What is written.
 * @param props.hint - What it must look like, below it.
 * @param props.isFirst - Takes the focus when the page is opened.
 * @param props.onWrite - Takes what is written.
 * @returns The field.
 */
export function Field({
    label,
    form,
    name,
    type = 'text',
    autoComplete,
    value,
    hint,
    isFirst,
    onWrite,
}: {
    label: string;
    form: 'signin' | 'signup' | 'reset';
    name: string;
    type?: string;
    autoComplete: string;
    value: string;
    hint?: ReactNode;
    isFirst?: boolean;
    onWrite: (value: string) => void;
}) {
    return (
        <>
            <label className="signin-field">
                <span>{label}</span>
                <input
                    ref={isFirst ? focusOnce : undefined}
                    className="ink-field"
                    data-test={`${form}-${name}`}
                    name={name}
                    type={type}
                    autoComplete={autoComplete}
                    aria-describedby={hint ? `${form}-${name}-hint` : undefined}
                    required
                    spellCheck={false}
                    value={value}
                    onChange={(event) => onWrite(event.target.value)}
                />
            </label>
            {hint && (
                <div id={`${form}-${name}-hint`} className="signin-hint">
                    {hint}
                </div>
            )}
        </>
    );
}

/**
 * Puts the focus on something that has just come onto the page. React calls it once, as it is always the same.
 * @param element - What has come, or nothing once it has gone.
 * @returns Nothing.
 */
export const focusOnce = (element: HTMLElement | null) => element?.focus();

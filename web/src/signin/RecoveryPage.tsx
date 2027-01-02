import { useState } from 'react';
import { api } from '../api';
import { focusOnce } from './Field';

/**
 * The page that shows a recovery code, once, before the book is opened.
 * @param props - The code.
 * @param props.username - Whose code it is.
 * @param props.code - The code.
 * @param props.onKept - Opens the book.
 * @returns The page.
 */
export function RecoveryPage({ username, code, onKept }: { username: string; code: string; onKept: () => void }) {
    const [copied, setCopied] = useState('');
    const [message, setMessage] = useState('');
    /**
     * Copies the code, where the browser allows it.
     */
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(code);
            setCopied('Copied. Keep it somewhere safe.');
        } catch {
            setCopied('This browser does not copy. Write it down instead.');
        }
    };
    /**
     * Says that the code is written down, so that the server does not show another, and opens the book.
     */
    const keep = async () => {
        setMessage('');
        try {
            await api('/auth/recovery/kept', 'POST', undefined, { account: username });
            onKept();
        } catch (error) {
            setMessage((error as Error).message);
        }
    };

    return (
        <div data-test="recovery-page">
            <h2 ref={focusOnce} tabIndex={-1}>
                Write this down
            </h2>
            <p className="signin-lead">
                This is the recovery code of your book. If you forget your password, only this code opens the book
                again. It is not shown a second time.
            </p>
            <div className="signin-note">
                <p data-test="recovery-code" className="signin-code">
                    {code}
                </p>
                <button type="button" data-test="copy-code" className="pen-button" onClick={() => void copy()}>
                    Copy
                </button>
                <p role="status" data-test="copy-status">
                    {copied}
                </p>
            </div>
            <p role="alert" data-test="recovery-message" className="signin-message">
                {message}
            </p>
            <button
                type="button"
                data-test="recovery-kept"
                className="signin-submit fill-accent"
                onClick={() => void keep()}
            >
                I have it, open my book
            </button>
        </div>
    );
}

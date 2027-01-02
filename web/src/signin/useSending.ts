import type { Entered } from '../../../shared/account';
import { type FormEvent, useState } from 'react';
import { api } from '../api';

/**
 * What a page of the sign-in book does with the account that the server let in.
 */
export type PageProps = { onEntered: (account: Entered) => void };

/**
 * Sends a form, and says what went wrong.
 * @param path - Address below /api.
 * @param body - What the form holds.
 * @param onEntered - Takes the account once the server lets it in.
 * @returns The message to show, whether the answer is awaited, and the sender.
 */
export function useSending(path: string, body: object, onEntered: (account: Entered) => void) {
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
            onEntered(await api<Entered>(path, 'POST', body));
        } catch (error) {
            setMessage((error as Error).message);
            setSending(false);
        }
    };

    return { message, isSending, submit };
}

import { api, SIGNED_OUT } from './api';
import { saver } from './journal/useDayPage';

/**
 * Saves what is still being written, ends the session and asks the app for the sign-in book.
 * @returns Settles once signed out; fails if the server could not be told, and the session then stays.
 */
export async function signOut(): Promise<void> {
    await saver.flush();
    await api('/auth/logout', 'POST');
    window.location.hash = '';
    window.dispatchEvent(new Event(SIGNED_OUT));
}

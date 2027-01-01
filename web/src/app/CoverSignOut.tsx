import { useState } from 'react';
import { signOut } from '../signOut';

/**
 * The way out, on a cover of the closed book.
 * @returns The button.
 */
export function CoverSignOut() {
    const [failed, setFailed] = useState(false);

    return (
        <button
            type="button"
            data-test="cover-sign-out"
            className="cover-action-btn !px-3 !py-1 !text-xs"
            onClick={(event) => {
                event.stopPropagation();
                signOut().catch(() => setFailed(true));
            }}
        >
            {failed ? 'Sign out failed, try again' : 'Sign out'}
        </button>
    );
}

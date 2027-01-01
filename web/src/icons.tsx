/**
 * Pencil edit icon matching the redesign preview.
 * @returns SVG pencil icon.
 */
export function EditIcon() {
    return (
        <svg
            viewBox="0 0 24 24"
            className="h-3.5 w-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
        >
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
        </svg>
    );
}

/**
 * Trash delete icon matching the redesign preview.
 * @returns SVG trash icon.
 */
export function TrashIcon() {
    return (
        <svg
            viewBox="0 0 24 24"
            className="h-3.5 w-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
        >
            <path d="M3 6h18" />
            <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
            <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
            <line x1="10" x2="10" y1="11" y2="17" />
            <line x1="14" x2="14" y1="11" y2="17" />
        </svg>
    );
}

/**
 * Pin icon of a note.
 * @param props - Whether the note is currently pinned.
 * @param props.pinned - Whether the note is pinned now.
 * @returns SVG pushpin icon.
 */
export function PinIcon({ pinned }: { pinned: boolean }) {
    return (
        <svg
            viewBox="0 0 24 24"
            className="h-3.5 w-3.5"
            fill={pinned ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth={pinned ? '1.8' : '2'}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
        >
            <path d="M12 17v5" />
            <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
        </svg>
    );
}

/**
 * Arrow of the buttons that move a note.
 * @param props - Component props.
 * @param props.isDown - Whether it points down.
 * @returns SVG arrow icon.
 */
export function MoveIcon({ isDown }: { isDown: boolean }) {
    return (
        <svg
            viewBox="0 0 24 24"
            className="h-3.5 w-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
        >
            <path d={isDown ? 'M12 5v14m-6-6 6 6 6-6' : 'M12 19V5m-6 6 6-6 6 6'} />
        </svg>
    );
}

/**
 * A leaf and its other side, for turning the notebook over.
 * @returns SVG flip icon.
 */
export function FlipIcon() {
    return (
        <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
        >
            <path d="M12 3v18" strokeDasharray="2 3" />
            <path d="M8 7 3 12l5 5Z" />
            <path d="m16 7 5 5-5 5Z" fill="currentColor" />
        </svg>
    );
}

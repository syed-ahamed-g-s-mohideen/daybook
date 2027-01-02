import { send } from '#transport';
import { readWorkspace } from './profiles';
import { signedInAs } from './scope';

/**
 * A refusal or failure that the server answered with.
 */
export class ApiError extends Error {
    /**
     * Keeps what the server said.
     * @param message - The reason it gave.
     * @param status - The HTTP status.
     */
    constructor(
        message: string,
        readonly status: number,
    ) {
        super(message);
    }
}

// Told to the app when the session is over, so that it asks for a sign in.
export const SIGNED_OUT = 'daybook:signed-out';

// What was last made here, which the book turns to once it lists it.
let made: string | undefined;

/**
 * Names what was last made in this window, once.
 * @returns Its name, if anything was made since the last call.
 */
export function takeMade(): string | undefined {
    const id = made;
    made = undefined;
    return id;
}

/**
 * Calls the API and returns what it answered.
 * @param path - Path after "/api".
 * @param method - HTTP method.
 * @param body - What to send.
 * @param options - How to send it.
 * @param options.workspace - Profile to send it to, the open one by default.
 * @param options.keepalive - Lets the request finish when the page closes.
 * @param options.account - Whose book it is for, the open one by default; empty when nobody has signed in.
 * @returns The answer.
 */
export async function api<T>(
    path: string,
    method = 'GET',
    body?: unknown,
    {
        workspace = readWorkspace(),
        keepalive,
        account = signedInAs().username,
    }: { workspace?: string; keepalive?: boolean; account?: string } = {},
): Promise<T> {
    const response = await send(`/api${path}`, {
        method,
        keepalive,
        headers: {
            'Content-Type': 'application/json',
            'X-Workspace': encodeURIComponent(workspace),
            ...(account && { 'X-Account': account }),
        },
        body: JSON.stringify(body),
    }).catch(() => {
        throw new Error('Cannot reach the server. Check your connection and try again.');
    });

    if (response.status === 204) return undefined as T;

    // A starting server may answer with a page instead of JSON.
    const answer = (await response.json().catch(() => undefined)) as (T & { error?: string }) | undefined;
    if (response.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event(SIGNED_OUT));
    if (!response.ok || !answer) {
        throw new ApiError(answer?.error ?? `The server could not answer (${response.status})`, response.status);
    }
    // A new record of the book, not a part added to one that was there.
    if (method === 'POST' && /^\/[a-z]+$/.test(path)) made = (answer as { id?: string }).id;
    return answer;
}

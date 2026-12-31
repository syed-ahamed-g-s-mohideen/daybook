import { send } from '#transport';
import { readWorkspace } from './profiles';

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

/**
 * Calls the API and returns what it answered.
 * @param path - Path after "/api".
 * @param method - HTTP method.
 * @param body - What to send.
 * @returns The answer.
 */
export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
    const response = await send(`/api${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', 'X-Workspace': encodeURIComponent(readWorkspace()) },
        body: JSON.stringify(body),
    }).catch(() => {
        throw new Error('Cannot reach the server. Check your connection and try again.');
    });

    if (response.status === 204) return undefined as T;

    // A proxy or a server that is starting may answer with a page instead of JSON.
    const answer = (await response.json().catch(() => undefined)) as (T & { error?: string }) | undefined;
    if (!response.ok || !answer) {
        throw new ApiError(answer?.error ?? `The server could not answer (${response.status})`, response.status);
    }
    return answer;
}

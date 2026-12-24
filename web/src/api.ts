import { send } from '#transport';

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
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    }).catch(() => {
        throw new Error('Cannot reach the server. Check your connection and try again.');
    });

    if (response.status === 204) return undefined as T;

    // A proxy or a server that is starting may answer with a page instead of JSON.
    const answer = (await response.json().catch(() => undefined)) as (T & { error?: string }) | undefined;
    if (!response.ok || !answer) throw new Error(answer?.error ?? `The server could not answer (${response.status})`);
    return answer;
}

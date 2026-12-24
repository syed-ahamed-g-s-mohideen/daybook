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
    });

    if (response.status === 204) return undefined as T;

    const answer = (await response.json()) as T & { error?: string };
    if (!response.ok) throw new Error(answer.error);
    return answer;
}

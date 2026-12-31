// Same-host API; no cache, so requests do not queue.
/**
 * Sends a request to the API.
 * @param path - Path of the address.
 * @param init - Method, headers and body.
 * @returns The answer.
 */
export const send = (path: string, init?: RequestInit) => fetch(path, { ...init, cache: 'no-store' });

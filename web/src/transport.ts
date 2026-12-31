// The server build's transport: the API is on the same host as the page. The browser's cache is left out, since it
// makes a request wait for an earlier one to the same address.
/**
 * Sends a request to the API.
 * @param path - Path of the address.
 * @param init - Method, headers and body.
 * @returns The answer.
 */
export const send = (path: string, init?: RequestInit) => fetch(path, { ...init, cache: 'no-store' });

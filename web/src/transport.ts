/**
 * The server build's transport: the API is on the same host as the page.
 * @param path - API path.
 * @param init - Request options.
 * @returns The response.
 */
export const send = (path: string, init?: RequestInit) => fetch(path, init);

// The server build's transport: the API is on the same host as the page.
export const send = (path: string, init?: RequestInit) => fetch(path, init);

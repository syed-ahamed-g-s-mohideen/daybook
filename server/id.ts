/**
 * Makes the id of a new entry.
 * @returns A new id. Also works in a browser page that is not served over HTTPS.
 */
export function randomUUID() {
    return Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, '0')).join(
        '',
    );
}

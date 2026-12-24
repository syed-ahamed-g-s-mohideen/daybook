import { expect, type APIRequestContext } from '@playwright/test';
import { verifyContract } from './contract';
import { TODAY } from './testData';

export type Saved = { id: string } & Record<string, unknown>;

/** One workspace's API. Every answer is checked against openapi.json. */
export class Api {
    constructor(private readonly request: APIRequestContext) {}

    /**
     * @param method - HTTP method.
     * @param url - Path with any query.
     * @param status - Expected status.
     * @param data - Body to send.
     * @param headers - Extra headers.
     * @returns The checked body.
     */
    async verifyCall<T = unknown>(
        method: string,
        url: string,
        status: number,
        data?: unknown,
        headers?: Record<string, string>,
    ) {
        const response = await this.request.fetch(url, { method, data, headers });
        const text = await response.text();

        expect(response.status(), `${method} ${url}: ${text}`).toBe(status);
        return verifyContract(method, url, status, response.headers()['content-type'], text) as T;
    }

    add = (collection: string, item: object) => this.verifyCall<Saved>('POST', `/api/${collection}`, 201, item);

    list = (collection: string) => this.verifyCall<Saved[]>('GET', `/api/${collection}`, 200);

    loadSample = () => this.verifyCall('POST', `/api/data/sample?date=${TODAY}`, 204);
}

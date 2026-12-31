import { expect, type APIRequestContext } from '@playwright/test';
import { verifyContract } from './contract';
import { TODAY } from './testData';

type Saved = { id: string } & Record<string, unknown>;

/**
 * One workspace's API. Every answer is checked against openapi.json.
 */
export class Api {
    /**
     * Sends requests as one workspace and checks every answer against openapi.json.
     * @param request - Carries the workspace cookie.
     */
    constructor(private readonly request: APIRequestContext) {}

    /**
     * Sends one request and checks its status and body.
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

    /**
     * Adds an item.
     * @param collection - Name of the collection.
     * @param item - Fields of the item.
     * @returns The saved item.
     */
    add = (collection: string, item: object) => this.verifyCall<Saved>('POST', `/api/${collection}`, 201, item);

    /**
     * Lists a collection.
     * @param collection - Name of the collection.
     * @returns Its items.
     */
    list = (collection: string) => this.verifyCall<Saved[]>('GET', `/api/${collection}`, 200);

    /**
     * Loads the sample data as of the fixed day.
     * @returns Resolves when it is saved.
     */
    loadSample = () => this.verifyCall('POST', `/api/data/sample?date=${TODAY}`, 204);
}

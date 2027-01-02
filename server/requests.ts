import type { Context } from 'hono';
import type { z } from 'zod';

/**
 * A request that cannot be met, with the status to answer.
 */
export class Refusal extends Error {
    /**
     * A request that is turned down, with the status and the reason to answer with.
     * @param status - HTTP status.
     * @param message - Reason shown to the person.
     */
    constructor(
        readonly status: 400 | 401 | 403 | 404 | 409 | 429,
        message: string,
    ) {
        super(message);
    }
}

/**
 * Validates a value, refusing with its first error.
 * @param schema - What the value must look like.
 * @param value - What was sent.
 * @returns The value, checked.
 */
export function check<T>(schema: z.ZodType<T>, value: unknown): T {
    const result = schema.safeParse(value);

    if (result.success) return result.data;

    const [issue] = result.error.issues;
    throw new Refusal(400, `${issue.path.join('.') || 'body'}: ${issue.message}`);
}

/**
 * Await before reading data, or a write made meanwhile is lost.
 * @param c - The request.
 * @returns What was sent.
 */
export function sentJson(c: Context) {
    return c.req.json<unknown>().catch(() => {
        throw new Refusal(400, 'body: is not JSON');
    });
}

/** Critical paths. Run on every change. */
export const TEST_TAG_SMOKE: object = { tags: ['@smoke'] };

/** Everything else. Run before a release. */
export const TEST_TAG_REGRESSION: object = { tags: ['@regression'] };

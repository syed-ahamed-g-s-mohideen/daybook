import type { Ref } from 'react';

/**
 * What went wrong, at the top of the page, with a way to try again.
 * @param props - The message and how to retry.
 * @param props.ref - The banner, so that the page can scroll to it.
 * @param props.error - What went wrong.
 * @param props.onRetry - Loads the journal again.
 * @returns The banner.
 */
export function ErrorBanner({ ref, error, onRetry }: { ref: Ref<HTMLDivElement>; error: string; onRetry: () => void }) {
    return (
        <div
            ref={ref}
            role="alert"
            data-test="error"
            className="mb-2.5 flex items-center justify-between gap-2 rounded-xl bg-[var(--error-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--error-ink)]"
        >
            <span>{error}</span>
            <button
                type="button"
                data-test="retry-load"
                className="shrink-0 cursor-pointer underline"
                onClick={onRetry}
            >
                Try again
            </button>
        </div>
    );
}

import type { Chapter } from '../book/chapter';
import { signedInAs } from '../scope';

/**
 * The offer of sample data in a journal without entries.
 * @param chapter - The book and what the pages need of it.
 * @returns What it shows.
 */
export function emptyBannerOf(chapter: Chapter) {
    const { data, parts, onLoadSample } = chapter;
    const emptyBanner =
        data.todayData.empty && Object.values(parts).every((state) => state === 'ready') ? (
            <div
                data-test="empty-banner"
                className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-2"
            >
                <span className="text-xs font-medium text-[var(--accent-ink)]">
                    {signedInAs().isOwner
                        ? 'Fresh journal - add your own entries or load sample pages.'
                        : 'A fresh book. Add your first task, event or payment.'}
                </span>
                {signedInAs().isOwner && (
                    <button
                        type="button"
                        data-test="load-sample"
                        className="shrink-0 cursor-pointer rounded-lg px-2.5 py-1 text-[12px] font-bold text-white fill-accent"
                        onClick={onLoadSample}
                    >
                        Load sample data
                    </button>
                )}
            </div>
        ) : null;
    return emptyBanner;
}

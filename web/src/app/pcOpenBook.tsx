import type { BookView } from './bookView';
import { CHAPTERS } from './chapters';
import { PcSideTabs } from './PcSideTabs';
import { pcHalfPageStackShadow } from '../foldGeometry';
import { renderPcLeftHalf, renderPcRightHalf } from './pcHalves';

/**
 * The open hardcover: two pages, their tabs, the ribbon and the corners.
 * @param view - What the book is drawn from.
 * @returns What it shows.
 */
export function pcOpenBook(view: BookView) {
    const {
        frontIdx,
        bookmarkedIdx,
        saveBookmark,
        closeToCover,
        selectChapter,
        activeCh,
        paperShellRef,
        turnLayerRef,
    } = view;
    const canPrev = frontIdx > 0;
    const canNext = frontIdx < CHAPTERS.length - 1;
    const isLaidBookmark = bookmarkedIdx === frontIdx;

    return (
        <main className="book-cover rounded-3xl px-12 py-3.5 book-depth">
            <div
                data-cover-close="front"
                data-test="close-front-strip"
                aria-hidden
                className="cover-close-strip cover-close-strip-left"
                title="Drag right or click to close front cover"
                onClick={() => {
                    closeToCover('front');
                }}
            />
            <div
                data-cover-close="back"
                data-test="close-back-strip"
                aria-hidden
                className="cover-close-strip cover-close-strip-right"
                title="Drag left or click to close back cover"
                onClick={() => {
                    closeToCover('back');
                }}
            />
            <div className="diary-body">
                <div
                    ref={paperShellRef}
                    id="pc-shell"
                    className="pc-book-shell relative z-20 grid h-[var(--book-height)] min-w-0 flex-1 grid-cols-2 overflow-visible rounded-lg"
                >
                    <PcSideTabs side="left" highlightIdx={frontIdx} onSelectTab={selectChapter} />
                    <PcSideTabs side="right" highlightIdx={frontIdx} onSelectTab={selectChapter} />

                    <div className="center-spine-line" aria-hidden />

                    <button
                        type="button"
                        data-test="spine-ribbon"
                        className={`${isLaidBookmark ? 'spine-ribbon-laid' : 'spine-ribbon-pull'} silk-ribbon-fabric`}
                        aria-label={
                            isLaidBookmark
                                ? `Bookmarked on ${activeCh.label} — click to remove bookmark`
                                : `Bookmark ${activeCh.label}`
                        }
                        title={
                            isLaidBookmark
                                ? `Bookmarked: ${activeCh.label} (click to remove)`
                                : `Click or pull down to bookmark ${activeCh.label}`
                        }
                        onClick={() => {
                            saveBookmark(isLaidBookmark ? null : frontIdx);
                        }}
                    />

                    <section
                        id="pc-left"
                        aria-label={`${activeCh.label} left page`}
                        className="paper-sheet-left flex min-w-0 flex-col overflow-y-auto rounded-l-lg p-5 xl:p-6"
                        style={{
                            boxShadow: pcHalfPageStackShadow('left', frontIdx, CHAPTERS.length),
                        }}
                    >
                        {renderPcLeftHalf(view, true)}
                    </section>

                    <section
                        id="pc-right"
                        aria-label={`${activeCh.label} right page`}
                        className="paper-sheet-right flex min-w-0 flex-col overflow-y-auto rounded-r-lg p-5 xl:p-6"
                        style={{
                            boxShadow: pcHalfPageStackShadow('right', frontIdx, CHAPTERS.length),
                        }}
                    >
                        {renderPcRightHalf(view, true)}
                    </section>

                    {/* How the paper bends into the spine. It lies over the pages, which stay as they are. */}
                    <div className="page-bend page-bend-left page-bend-live" aria-hidden />
                    <div className="page-bend page-bend-right page-bend-live" aria-hidden />

                    <button
                        type="button"
                        data-peel="prev"
                        data-test="peel-prev"
                        aria-label={canPrev ? 'Previous chapter' : 'Close front cover'}
                        title={canPrev ? 'Previous chapter' : 'Close front cover'}
                        className={`corner-peel corner-peel-pc-left ${canPrev ? '' : 'corner-peel-cover-only'}`}
                        onClick={() => {
                            if (canPrev) selectChapter(frontIdx - 1);
                            else closeToCover('front');
                        }}
                    />
                    <button
                        type="button"
                        data-peel="next"
                        data-test="peel-next"
                        aria-label={canNext ? 'Next chapter' : 'Close back cover'}
                        title={canNext ? 'Next chapter' : 'Close back cover'}
                        className={`corner-peel corner-peel-pc-right ${canNext ? '' : 'corner-peel-cover-only'}`}
                        onClick={() => {
                            if (canNext) selectChapter(frontIdx + 1);
                            else closeToCover('back');
                        }}
                    />

                    <div ref={turnLayerRef} id="turn-layer" aria-hidden inert className="curl-layer curl-pc-layer" />
                </div>
            </div>
        </main>
    );
}

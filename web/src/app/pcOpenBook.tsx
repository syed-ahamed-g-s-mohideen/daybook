import type { BookView } from './bookView';
import { PageStack } from './PageLayers';
import { PcSideTabs } from './PcSideTabs';
import { pcHalfPageSheets } from '../foldGeometry';
import { RIBBON_AT, ribbonPlace } from '../utils/bookSpreads';
import { renderPcLeftHalf, renderPcRightHalf } from './pcHalves';
import { ADDRESSED } from './chapters';
import { SectionTabs } from '../book/SectionTabs';

/**
 * The open hardcover: two pages, their tabs, the ribbon and the corners.
 * @param view - What the book is drawn from.
 * @returns What it shows.
 */
export function pcOpenBook(view: BookView) {
    const {
        frontIdx,
        markedSpread,
        saveBookmark,
        closeToCover,
        selectChapter,
        activeCh,
        paperShellRef,
        turnLayerRef,
        spreadNow,
        spreadCount,
        chapterStarts,
        turnToSpread,
        subPages,
        handleSubPageTurn,
    } = view;
    const parts = ADDRESSED[frontIdx];
    const canPrev = spreadNow > 0;
    const canNext = spreadNow < spreadCount - 1;
    const tabs = { highlightIdx: frontIdx, spread: spreadNow, starts: chapterStarts, onSelectTab: selectChapter };
    const place = ribbonPlace(markedSpread, spreadNow);
    const isLaidBookmark = place === 'laid';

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
                    data-pages={spreadCount * 2}
                    className="pc-book-shell relative z-20 grid h-[var(--book-height)] min-w-0 flex-1 grid-cols-2 overflow-visible rounded-lg"
                >
                    <PcSideTabs side="left" {...tabs} />
                    <PcSideTabs side="right" {...tabs} />

                    <div className="center-spine-line" aria-hidden />
                    <div className="page-block" aria-hidden>
                        {(['left', 'right'] as const).map((side) => (
                            <PageStack key={side} side={side} sheets={pcHalfPageSheets(side, spreadNow, spreadCount)} />
                        ))}
                    </div>

                    {parts && (
                        <SectionTabs
                            pageKey={parts.key}
                            current={subPages[parts.key]}
                            onSubPageTurn={handleSubPageTurn}
                            isFoot
                        />
                    )}

                    <button
                        type="button"
                        data-test="spine-ribbon"
                        data-place={place}
                        style={{ left: `${RIBBON_AT[place]}%` }}
                        className={`${isLaidBookmark ? 'spine-ribbon-laid' : 'spine-ribbon-tail'} silk-ribbon-fabric`}
                        aria-label={
                            isLaidBookmark
                                ? `Bookmarked on ${activeCh.label} — click to remove bookmark`
                                : `Bookmark ${activeCh.label}`
                        }
                        title={
                            isLaidBookmark
                                ? `Bookmarked: ${activeCh.label} (click to remove)`
                                : `Click or pull ${place === 'loose' ? 'down' : 'up'} to bookmark this page of ${activeCh.label}`
                        }
                        onClick={() => {
                            saveBookmark(isLaidBookmark ? null : spreadNow);
                        }}
                    />

                    <section
                        id="pc-left"
                        aria-label={`${activeCh.label} left page`}
                        className="paper-sheet-left flex min-w-0 flex-col overflow-y-auto rounded-l-lg p-5 xl:p-6"
                    >
                        {renderPcLeftHalf(view, true)}
                    </section>

                    <section
                        id="pc-right"
                        aria-label={`${activeCh.label} right page`}
                        className="paper-sheet-right flex min-w-0 flex-col overflow-y-auto rounded-r-lg p-5 xl:p-6"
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
                        aria-label={canPrev ? 'Previous page' : 'Close front cover'}
                        title={canPrev ? 'Previous page' : 'Close front cover'}
                        className={`corner-peel corner-peel-pc-left ${canPrev ? '' : 'corner-peel-cover-only'}`}
                        onClick={() => {
                            if (canPrev) turnToSpread(spreadNow - 1);
                            else closeToCover('front');
                        }}
                    />
                    <button
                        type="button"
                        data-peel="next"
                        data-test="peel-next"
                        aria-label={canNext ? 'Next page' : 'Close back cover'}
                        title={canNext ? 'Next page' : 'Close back cover'}
                        className={`corner-peel corner-peel-pc-right ${canNext ? '' : 'corner-peel-cover-only'}`}
                        onClick={() => {
                            if (canNext) turnToSpread(spreadNow + 1);
                            else closeToCover('back');
                        }}
                    />

                    <div ref={turnLayerRef} id="turn-layer" aria-hidden inert className="curl-layer curl-pc-layer" />
                </div>
            </div>
        </main>
    );
}

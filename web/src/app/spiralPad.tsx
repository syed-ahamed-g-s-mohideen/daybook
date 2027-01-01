import type { BookView } from './bookView';
import { footEdges } from '../utils/bookSpreads';
import { padBackPage, padFrontPage } from './padPages';
import { padTabs } from './padTabs';
import { renderPadClosedBoard } from './padClosedBoard';

// Room that the banner of the back takes, its margin included.
const BANNER = 44;

/**
 * The pad with its rings, rims, corners and tabs.
 * @param view - What the book is drawn from.
 * @returns What it shows.
 */
export function renderSpiralPad(view: BookView) {
    const {
        isPhone,
        padHeight,
        padSide,
        coverState,
        safeBackIdx,
        padTurnedCount,
        spreadNow,
        spreadCount,
        turnToSpread,
        openFromCover,
        selectChapter,
        closeToCover,
        flipPadOver,
        paperShellRef,
        turnLayerRef,
    } = view;
    const ringCount = isPhone ? 7 : 12;
    const isFrontOpen = padSide === 'front' && coverState === 'open';
    const isMidBook = coverState === 'open' && padTurnedCount > 0;
    const hasRolledTop = isMidBook || (padSide === 'front' && coverState === 'back');
    // On the back a corner shows only where there is a chapter that it turns to.
    const padCanPullDown =
        padSide === 'front'
            ? coverState === 'open' || coverState === 'back'
            : isMidBook && safeBackIdx + 1 < padTurnedCount;
    const padCanPullUp =
        padSide === 'front' ? coverState === 'front' || coverState === 'open' : padTurnedCount > 0 && safeBackIdx > 0;
    const showingBoard = padSide === 'front' ? coverState !== 'open' : padTurnedCount === 0;
    const underClosedFront = padSide === 'front' && coverState === 'front';

    // Shared by the rolled page and the corner.
    /**
     * Turns the last turned page back down.
     */
    const pullTopDown = () => {
        if (padSide === 'front') {
            if (coverState === 'back') openFromCover();
            else if (spreadNow > 0) turnToSpread(spreadNow - 1);
            else closeToCover('front');
        } else if (safeBackIdx + 1 < padTurnedCount) {
            selectChapter(safeBackIdx + 1);
        }
    };

    return (
        <main className="pad-3d-stage mx-auto max-w-[860px] pt-4">
            <div id="pad-3d-flipper" className="pad-3d-flipper">
                <div className="pad-3d-live">
                    <button
                        type="button"
                        data-peel={hasRolledTop ? 'prev' : undefined}
                        data-test="rolled-page"
                        disabled={!padCanPullDown}
                        aria-label="Pull rolled page down"
                        aria-hidden={!hasRolledTop}
                        className={`turned-back-wrap block w-auto ${hasRolledTop ? '' : 'pointer-events-none'}`}
                        onClick={pullTopDown}
                    >
                        {hasRolledTop && <span className="turned-back-page" />}
                    </button>

                    <div className="book-cover rounded-2xl px-3.5 pt-2 pb-3 sm:rounded-3xl sm:px-5 sm:pt-2.5 sm:pb-4">
                        <button
                            type="button"
                            aria-label="Turn the notebook over by its left edge"
                            className="pad-side-drag-strip pad-side-drag-left"
                            data-pad-side-drag="1"
                            data-test="pad-flip-left"
                            title="Drag or click left leather rim to turn notebook over"
                            onClick={() => {
                                flipPadOver(1);
                            }}
                        />
                        <button
                            type="button"
                            aria-label="Turn the notebook over by its right edge"
                            className="pad-side-drag-strip pad-side-drag-right"
                            data-pad-side-drag="-1"
                            data-test="pad-flip-right"
                            title="Drag or click right leather rim to turn notebook over"
                            onClick={() => {
                                flipPadOver(-1);
                            }}
                        />

                        <div className="spiral-bar" aria-hidden>
                            {Array.from({ length: ringCount }, (_, i) => (
                                <span key={i} className="spiral-ring" />
                            ))}
                        </div>

                        <div className="flex flex-col">
                            <div
                                ref={paperShellRef}
                                className={`pad-shell ${showingBoard ? 'pad-shell-board' : ''} relative flex min-w-0 flex-col overflow-visible rounded-t-xl rounded-b-md sm:rounded-t-2xl`}
                                // The back has a banner above its page, which then keeps the same room as the front.
                                style={{ height: padHeight + (padSide === 'back' && !showingBoard ? BANNER : 0) }}
                                data-edges={isFrontOpen ? footEdges(spreadNow, spreadCount) : undefined}
                            >
                                {hasRolledTop && !showingBoard && <div className="pad-top-curl-shadow" aria-hidden />}

                                {padSide === 'front'
                                    ? coverState === 'front'
                                        ? renderPadClosedBoard(view, 'front', true)
                                        : coverState === 'back'
                                          ? renderPadClosedBoard(view, 'back', false)
                                          : padFrontPage(view)
                                    : padTurnedCount === 0
                                      ? renderPadClosedBoard(view, 'back', true)
                                      : padBackPage(view)}

                                {padCanPullDown && (
                                    <button
                                        type="button"
                                        data-peel="prev"
                                        data-test="peel-prev"
                                        aria-label="Pull down from top"
                                        className="corner-peel corner-peel-pad-top"
                                        onClick={pullTopDown}
                                    />
                                )}
                                {padCanPullUp && (
                                    <button
                                        type="button"
                                        data-peel="next"
                                        data-test="peel-next"
                                        aria-label="Pull bottom edge up"
                                        className={`corner-peel corner-peel-pad-bottom ${showingBoard ? 'corner-peel-cover-only' : ''}`}
                                        style={underClosedFront ? { zIndex: 34 } : undefined}
                                        onClick={() => {
                                            if (padSide === 'front') {
                                                if (coverState === 'front') openFromCover(0);
                                                else if (spreadNow < spreadCount - 1) turnToSpread(spreadNow + 1);
                                                else closeToCover('back');
                                            } else if (safeBackIdx > 0) {
                                                selectChapter(safeBackIdx - 1);
                                            }
                                        }}
                                    />
                                )}
                                <div
                                    ref={turnLayerRef}
                                    id="turn-layer"
                                    aria-hidden
                                    inert
                                    className="curl-layer curl-pad-layer"
                                />
                            </div>

                            {padTabs(view, underClosedFront)}
                        </div>
                    </div>
                </div>
                <div className="pad-3d-rig pointer-events-none" aria-hidden inert />
            </div>
        </main>
    );
}

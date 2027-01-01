import type { BookView } from './bookView';
import { ClosedPageLayers } from './PageLayers';
import { PcSideTabs } from './PcSideTabs';
import { PcFootTabs } from './PcFootTabs';
import { closedRibbon } from './closedRibbon';
import { pcCoverBack } from './pcCoverBack';
import { pcCoverFront } from './pcCoverFront';
import { pcHalfPageSheets } from '../foldGeometry';
import { renderPcLeftHalf, renderPcRightHalf } from './pcHalves';

/**
 * The closed hardcover on the desk.
 * @param view - What the book is drawn from.
 * @param which - The closed cover.
 * @returns What it shows.
 */
export function renderPcClosedStage(view: BookView, which: 'front' | 'back') {
    const { frontIdx, openFromCover, closedBoardRef, spreadNow, spreadCount, chapterStarts } = view;
    const tabs = { highlightIdx: frontIdx, spread: spreadNow, starts: chapterStarts, onSelectTab: openFromCover };
    const isFront = which === 'front';
    // The part tabs show while the cover swings, as they will once the book lies open.
    const { subPages, partStarts } = view;
    /**
     * Opens the book. The tabs under the cover cannot be pressed; they are only drawn as they will lie.
     * @returns Nothing.
     */
    const open = () => openFromCover();
    const foot = { openIdx: frontIdx, subPages, spread: spreadNow, starts: partStarts, onSelect: open };
    const underSide = isFront ? 'right' : 'left';
    const swingSide = isFront ? 'left' : 'right';

    return (
        // Its own elements each time: what an animation wrote on the open book's or the other cover's stays behind.
        <main
            key={which}
            className={`closed-book-stage ${isFront ? 'closed-book-stage-front' : 'closed-book-stage-back'}`}
        >
            <div className="closed-book-wrap">
                <div
                    className="relative flex min-w-0 flex-1"
                    style={{ perspective: '4200px', perspectiveOrigin: isFront ? '0% 50%' : '100% 50%' }}
                >
                    <div
                        className={`closed-paper-block ${isFront ? 'closed-paper-block-right' : 'closed-paper-block-left'}`}
                        aria-hidden
                    />

                    {closedRibbon(view, which)}

                    <div
                        aria-hidden
                        inert
                        className={`closed-under-shell ${isFront ? 'closed-under-shell-front' : 'closed-under-shell-back'}`}
                    >
                        <div className="relative h-full w-full">
                            <div
                                id="pc-closed-under"
                                className={`flex h-full w-full flex-col overflow-hidden p-5 xl:p-6 ${isFront ? 'paper-sheet-right rounded-r-lg' : 'paper-sheet-left rounded-l-lg'}`}
                            >
                                {isFront ? renderPcRightHalf(view, false) : renderPcLeftHalf(view, false)}
                            </div>
                            <ClosedPageLayers
                                side={underSide}
                                sheets={pcHalfPageSheets(underSide, spreadNow, spreadCount)}
                            />
                            <PcSideTabs side={underSide} {...tabs} />
                            <PcFootTabs side={underSide} {...foot} />
                        </div>
                    </div>

                    <div
                        ref={closedBoardRef}
                        id="pc-closed-board"
                        data-test={`closed-cover-${which}`}
                        className={`closed-cover-flipper ${isFront ? 'closed-cover-flipper-front' : 'closed-cover-flipper-back'}`}
                    >
                        <div
                            className={`closed-cover-edge ${isFront ? 'closed-cover-edge-right' : 'closed-cover-edge-left'}`}
                            aria-hidden
                        />
                        <div className="closed-face-front">
                            <div
                                className={`closed-cover-board ${isFront ? 'closed-cover-front' : 'closed-cover-back'}`}
                                onClick={() => openFromCover()}
                            >
                                {isFront ? pcCoverFront(view) : pcCoverBack(view)}
                            </div>
                        </div>

                        <div
                            aria-hidden
                            inert
                            className={`closed-face-back-shell ${isFront ? 'closed-face-back-shell-front' : 'closed-face-back-shell-back'}`}
                        >
                            <div className="relative h-full w-full">
                                <div
                                    id="pc-closed-back-page"
                                    className={`flex h-full w-full flex-col overflow-hidden p-5 xl:p-6 ${isFront ? 'paper-sheet-left rounded-l-lg' : 'paper-sheet-right rounded-r-lg'}`}
                                >
                                    {isFront ? renderPcLeftHalf(view, false) : renderPcRightHalf(view, false)}
                                </div>
                                <ClosedPageLayers
                                    side={swingSide}
                                    sheets={pcHalfPageSheets(swingSide, spreadNow, spreadCount)}
                                />
                                <div id="pc-closed-swing-tabs">
                                    <PcSideTabs side={swingSide} {...tabs} />
                                </div>
                                <PcFootTabs side={swingSide} {...foot} />
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </main>
    );
}

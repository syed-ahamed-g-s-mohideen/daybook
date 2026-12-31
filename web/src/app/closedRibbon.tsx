import type { BookView } from './bookView';
import { CHAPTERS } from './chapters';

/**
 * The silk ribbon that hangs from a closed book, to open it where it was left.
 * @param view - What the book is drawn from.
 * @param which - The closed cover.
 * @returns What it shows.
 */
export function closedRibbon(view: BookView, which: 'front' | 'back') {
    const { bookmarkedIdx, frontIdx, openFromCover, closedTailVisRef, closedSpRibbonRef } = view;
    const isFront = which === 'front';
    const bmCh = bookmarkedIdx !== null ? CHAPTERS[bookmarkedIdx] : null;
    const isBmOnPreview = bookmarkedIdx === frontIdx;

    return (
        <>
            {bmCh && (
                <>
                    <button
                        type="button"
                        data-test="closed-ribbon"
                        className="closed-ribbon-hit"
                        style={isFront ? { left: '28px' } : { right: '28px' }}
                        aria-label={`Pull crimson silk bookmark ribbon to open ${bmCh.label}`}
                        title={`Pull or click silk bookmark to open ${bmCh.label}`}
                        onClick={() => openFromCover(bookmarkedIdx!)}
                    />
                    {!isBmOnPreview && (
                        <span
                            ref={closedTailVisRef}
                            className="closed-ribbon-visual silk-ribbon-fabric"
                            style={isFront ? { left: '34px' } : { right: '34px' }}
                            aria-hidden
                        />
                    )}
                    <span
                        className="closed-ribbon-tip"
                        style={isFront ? { left: '60px' } : { right: '60px' }}
                        aria-hidden
                    >
                        🔖 {bmCh.label}
                    </span>
                </>
            )}

            {isBmOnPreview ? (
                <div
                    ref={closedSpRibbonRef}
                    id="pc-closed-spine-ribbon"
                    className="spine-ribbon-laid silk-ribbon-fabric pointer-events-none"
                    style={{
                        opacity: 1,
                        top: 'calc(100% - 4px)',
                        bottom: '-22px',
                        zIndex: 4,
                        ...(isFront
                            ? { left: '34px', transform: 'none' }
                            : { right: '34px', left: 'auto', transform: 'none' }),
                    }}
                    aria-hidden
                />
            ) : (
                <div
                    ref={closedSpRibbonRef}
                    id="pc-closed-spine-ribbon"
                    className="spine-ribbon-pull silk-ribbon-fabric pointer-events-none"
                    style={{
                        opacity: 0,
                        top: '14px',
                        ...(isFront
                            ? { left: '0', transform: 'translate3d(-50%, 0, 2.5px)' }
                            : { right: '0', left: 'auto', transform: 'translate3d(50%, 0, 2.5px)' }),
                    }}
                    aria-hidden
                />
            )}
        </>
    );
}

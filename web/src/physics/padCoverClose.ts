/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

import type { ChapterMeta } from './types';
import { animateCornerArc } from './pcCurl';
import { animatePadFrontCoverHinge } from './coverOpen';
import { mountUnifiedPadSheetRoll } from './padRoll';
import { prefersReducedMotion } from './motion';
import { takePage } from './pageCopies';

/**
 * Rolls one page of the pad over its top edge, to the inside of the back cover or from there.
 * @param opts - Stage, the page's chapter, its picture when it is no longer shown, direction and token check.
 * @param opts.stageEl - The stage that holds the book.
 * @param opts.activeIdx - Chapter of the page.
 * @param opts.chapters - The chapters of the book, in order.
 * @param opts.pageHtml - Picture of the page, when it is no longer shown.
 * @param opts.forward - Whether the page rolls away rather than comes back.
 * @param opts.checkToken - Says whether this transition still owns the book.
 */
export function rollPadPage(opts: {
    stageEl: HTMLElement | null;
    activeIdx: number;
    chapters: ChapterMeta[];
    pageHtml?: string;
    forward: boolean;
    checkToken: () => boolean;
}): void {
    const { stageEl, activeIdx, chapters, forward, checkToken } = opts;
    const shellEl = stageEl?.querySelector<HTMLElement>('.pad-shell');
    const turnLayer = stageEl?.querySelector<HTMLElement>('.curl-layer');
    if (!shellEl || !turnLayer) return;
    const roll = mountUnifiedPadSheetRoll({
        turnLayer,
        shellEl,
        navEl: stageEl?.querySelector<HTMLElement>('.pad-bottom-tabs') ?? null,
        curlingHtml: opts.pageHtml ?? takePage(shellEl.querySelector<HTMLElement>('#pad-live')),
        liftedIndices: chapters.map((_, idx) => idx).filter((idx) => idx >= activeIdx),
        topCurlingIdx: activeIdx,
        chapters,
        fromHasRoll: true,
        toHasRoll: true,
    });
    const { W, H } = roll;
    const down: [number, number] = [W * 0.5, H - 4];
    const up: [number, number] = [W * 0.5, -H * 1.02];
    animateCornerArc(
        roll.session,
        forward ? down : up,
        [W * 0.5, H * 0.08],
        forward ? up : down,
        420,
        checkToken,
        roll.cleanup,
    );
}

/**
 * Closes the pad: the front cover comes down on the page, or the last page rolls away from the back cover.
 * @param opts - Stage, which cover, the open chapter, token factory and the change of state.
 * @param opts.stageEl - The stage that holds the book.
 * @param opts.which - Which cover ends on top.
 * @param opts.activeIdx - Chapter that is open.
 * @param opts.chapters - The chapters of the book, in order.
 * @param opts.nextToken - Claims the book and says later whether the claim still holds.
 * @param opts.commitClose - Draws the closed pad.
 */
export function runPadCoverCloseAnimation(opts: {
    stageEl: HTMLElement | null;
    which: 'front' | 'back';
    activeIdx: number;
    chapters: ChapterMeta[];
    nextToken: () => () => boolean;
    commitClose: () => void;
}): void {
    const { stageEl, which, activeIdx, chapters, nextToken, commitClose } = opts;
    const pageEl = stageEl?.querySelector<HTMLElement>('#pad-live');
    if (!stageEl || !pageEl || prefersReducedMotion()) {
        commitClose();
        return;
    }
    const checkToken = nextToken();
    const pageHtml = takePage(pageEl);
    commitClose();
    if (which === 'back') {
        rollPadPage({ stageEl, activeIdx, chapters, pageHtml, forward: true, checkToken });
        return;
    }
    const coverEl = stageEl.querySelector<HTMLElement>('[data-test="closed-cover-front"]');
    if (!coverEl) return;
    const coverHtml = coverEl.outerHTML;
    coverEl.style.opacity = '0'; // the moving copy stands in for it, and the button can still take the focus
    animatePadFrontCoverHinge({
        turnLayer: stageEl.querySelector<HTMLElement>('.curl-layer'),
        coverHtml,
        opening: false,
        pageHtml,
        checkToken,
        /**
         * Shows the cover that lies on the page again.
         */
        onDone: () => {
            coverEl.style.opacity = '';
        },
    });
}

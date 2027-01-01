/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

import type { ChapterMeta } from './types';
import { animateCornerArc } from './pcCurl';
import { animatePadFrontCoverHinge } from './coverOpen';
import { mountUnifiedPadSheetRoll, type Under } from './padRoll';
import { prefersReducedMotion } from './motion';
import { takePage } from './pageCopies';

/**
 * Rolls one pad page over the top.
 * @param opts - The roll.
 * @param opts.stageEl - The stage that holds the book.
 * @param opts.lifted - Tabs that roll with the page.
 * @param opts.chapters - The chapters of the book, in order.
 * @param opts.pageHtml - Copy of the page.
 * @param opts.forward - Away or back.
 * @param opts.checkToken - Claim check.
 * @param opts.under - What was open, under a page that comes down.
 */
export function rollPadPage(opts: {
    stageEl: HTMLElement | null;
    lifted: number[];
    chapters: ChapterMeta[];
    pageHtml?: string;
    forward: boolean;
    checkToken: () => boolean;
    under?: Under;
}): void {
    const { stageEl, lifted, chapters, forward, checkToken } = opts;
    const shellEl = stageEl?.querySelector<HTMLElement>('.pad-shell');
    const turnLayer = stageEl?.querySelector<HTMLElement>('.curl-layer');
    if (!shellEl || !turnLayer) return;
    const roll = mountUnifiedPadSheetRoll({
        turnLayer,
        shellEl,
        navEl: stageEl?.querySelector<HTMLElement>('.pad-bottom-tabs') ?? null,
        curlingHtml: opts.pageHtml ?? takePage(shellEl.querySelector<HTMLElement>('#pad-live')),
        liftedIndices: lifted,
        topCurlingIdx: lifted[0] ?? -1,
        chapters,
        fromHasRoll: true,
        toHasRoll: true,
        under: opts.under,
    });
    const { W, H } = roll;
    const down: [number, number] = [W * 0.5, H - 4];
    const up: [number, number] = [W * 0.5, -H * 1.02];
    roll.setProgress(forward ? 0 : 1);
    void roll.ready.then(() => {
        if (!checkToken()) return;
        animateCornerArc(
            roll.session,
            forward ? down : up,
            [W * 0.5, H * 0.08],
            forward ? up : down,
            560,
            checkToken,
            roll.cleanup,
        );
    });
}

/**
 * Closes the pad.
 * @param opts - The closing.
 * @param opts.stageEl - The stage that holds the book.
 * @param opts.which - Which cover ends on top.
 * @param opts.lifted - Tabs that roll with the page.
 * @param opts.chapters - The chapters of the book, in order.
 * @param opts.nextToken - Claims the book.
 * @param opts.commitClose - Draws the closed pad.
 */
export function runPadCoverCloseAnimation(opts: {
    stageEl: HTMLElement | null;
    which: 'front' | 'back';
    lifted: number[];
    chapters: ChapterMeta[];
    nextToken: () => () => boolean;
    commitClose: () => void;
}): void {
    const { stageEl, which, lifted, chapters, nextToken, commitClose } = opts;
    const pageEl = stageEl?.querySelector<HTMLElement>('#pad-live');
    if (!stageEl || !pageEl || prefersReducedMotion()) {
        commitClose();
        return;
    }
    const checkToken = nextToken();
    const pageHtml = takePage(pageEl);
    commitClose();
    if (which === 'back') {
        rollPadPage({ stageEl, lifted, chapters, pageHtml, forward: true, checkToken });
        return;
    }
    const coverEl = stageEl.querySelector<HTMLElement>('[data-test="closed-cover-front"]');
    if (!coverEl) return;
    const coverHtml = coverEl.outerHTML;
    coverEl.style.opacity = '0'; // The copy stands in; the button keeps focus.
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

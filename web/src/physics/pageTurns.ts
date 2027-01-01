/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

import type { ChapterMeta } from './types';
import { animateCornerArc } from './pcCurl';
import { createPcSheet, takeSpread } from './pcSheet';
import { mountUnifiedPadSheetRoll } from './padRoll';
import { prefersReducedMotion, springSheet } from './motion';
import { takePage } from './pageCopies';

/**
 * Turns to another chapter: one bent sheet on the open book, page by page on the pad.
 * @param opts - The turn.
 * @param opts.isPc - Whether the book is the two-page one.
 * @param opts.padSide - Side of the pad that is up.
 * @param opts.activeIdx - Chapter that is open.
 * @param opts.nextIdx - Chapter to go to.
 * @param opts.chapters - The chapters of the book, in order.
 * @param opts.stageEl - The stage that holds the book.
 * @param opts.paperShellEl - The paper of the book.
 * @param opts.turnLayerEl - Layer for moving copies.
 * @param opts.navEl - Row of tabs of the pad.
 * @param opts.nextToken - Claims the book.
 * @param opts.navigateSync - Shows a chapter.
 * @param opts.onTurned - Runs when the last page has landed.
 */
export function runChapterTurnAnimation(opts: {
    isPc: boolean;
    padSide: 'front' | 'back';
    activeIdx: number;
    nextIdx: number;
    chapters: ChapterMeta[];
    stageEl: HTMLElement | null;
    paperShellEl: HTMLElement | null;
    turnLayerEl: HTMLElement | null;
    navEl: HTMLElement | null;
    nextToken: () => () => boolean;
    navigateSync: (idx: number, isSameTurn?: boolean) => void;
    onTurned: () => void;
}): void {
    const {
        isPc,
        padSide,
        activeIdx,
        nextIdx,
        chapters,
        paperShellEl,
        turnLayerEl,
        navEl,
        nextToken,
        navigateSync,
        onTurned,
    } = opts;
    if (prefersReducedMotion() || !paperShellEl || !turnLayerEl) {
        navigateSync(nextIdx);
        onTurned();
        return;
    }
    const checkTok = nextToken();
    // On the open book a far tab takes every page in between with it, in one turn.
    if (isPc) {
        const before = takeSpread(paperShellEl);
        navigateSync(nextIdx);
        const sheet = createPcSheet({
            turnLayer: turnLayerEl,
            shellEl: paperShellEl,
            before,
            after: takeSpread(paperShellEl),
            forward: nextIdx > activeIdx,
            fromIdx: activeIdx,
            toIdx: nextIdx,
            chapters,
        });
        springSheet(sheet, {
            from: { position: 0, velocity: 1.4 },
            to: 1,
            stiffness: 11,
            checkToken: checkTok,
            /**
             * Shows the new chapter.
             */
            onDone: () => {
                sheet.cleanup();
                onTurned();
            },
        });
        return;
    }
    const totalSteps = Math.abs(nextIdx - activeIdx);
    const stepDelta = nextIdx > activeIdx ? 1 : -1;

    /**
     * Turns one page of the run, then starts the next.
     * @param fromT - Current chapter.
     * @param stepIdx - How many pages of the run have turned.
     */
    const runStep = (fromT: number, stepIdx: number) => {
        if (!checkTok()) return;
        const toT = fromT + stepDelta;
        const isLast = stepIdx === totalSteps - 1;
        const duration = totalSteps === 1 ? 380 : isLast ? 300 : 140;
        const easeMode: 'out' | 'riffle' = totalSteps === 1 || isLast ? 'out' : 'riffle';
        const forward = padSide === 'back' ? toT < fromT : toT > fromT;

        const padLive = paperShellEl.querySelector<HTMLElement>('#pad-live') ?? paperShellEl;
        const outgoingHtml = takePage(padLive);
        navigateSync(toT, stepIdx > 0);
        const incomingHtml = takePage(paperShellEl.querySelector<HTMLElement>('#pad-live') ?? paperShellEl);
        const liftedIdx = padSide === 'back' ? Math.max(fromT, toT) : Math.min(fromT, toT);
        const padRoll = mountUnifiedPadSheetRoll({
            turnLayer: turnLayerEl,
            shellEl: paperShellEl,
            navEl,
            curlingHtml: forward ? outgoingHtml : incomingHtml,
            liftedIndices: [liftedIdx],
            topCurlingIdx: forward ? fromT : toT,
            chapters,
            fromHasRoll: padSide === 'back' ? fromT < chapters.length - 1 : fromT > 0,
            toHasRoll: padSide === 'back' ? toT < chapters.length - 1 : toT > 0,
        });
        const { W, H } = padRoll;
        const startPt: [number, number] = forward ? [W * 0.5, H - 4] : [W * 0.5, -H * 0.96];
        const ctrlPt: [number, number] = [W * 0.5, H * 0.08];
        const endPt: [number, number] = forward ? [W * 0.5, -H * 1.02] : [W * 0.5, H];
        animateCornerArc(
            padRoll.session,
            startPt,
            ctrlPt,
            endPt,
            duration,
            checkTok,
            () => {
                padRoll.cleanup();
                if (isLast) onTurned();
                else runStep(toT, stepIdx + 1);
            },
            easeMode,
        );
    };

    runStep(activeIdx, 0);
}

/**
 * Turns a sub-page.
 * @param opts - The turn.
 * @param opts.isPc - Whether the book is the two-page one.
 * @param opts.forward - Whether it goes to a later page.
 * @param opts.activeIdx - Chapter that is open.
 * @param opts.chapters - The chapters of the book, in order.
 * @param opts.stageEl - The stage that holds the book.
 * @param opts.paperShellEl - The paper of the book.
 * @param opts.turnLayerEl - Layer for moving copies.
 * @param opts.nextToken - Claims the book.
 * @param opts.applySubPage - Draws the page turned to.
 */
export function runSubPageTurnAnimation(opts: {
    isPc: boolean;
    forward: boolean;
    activeIdx: number;
    chapters: ChapterMeta[];
    stageEl: HTMLElement | null;
    paperShellEl: HTMLElement | null;
    turnLayerEl: HTMLElement | null;
    nextToken: () => () => boolean;
    applySubPage: () => void;
}): void {
    const { isPc, forward, activeIdx, chapters, paperShellEl, turnLayerEl, nextToken, applySubPage } = opts;
    if (prefersReducedMotion() || !paperShellEl || !turnLayerEl) {
        applySubPage();
        return;
    }
    const checkTok = nextToken();
    if (isPc) {
        const before = takeSpread(paperShellEl);
        applySubPage();
        const sheet = createPcSheet({
            turnLayer: turnLayerEl,
            shellEl: paperShellEl,
            before,
            after: takeSpread(paperShellEl),
            forward,
            fromIdx: activeIdx,
            toIdx: activeIdx,
            chapters,
        });
        springSheet(sheet, {
            from: { position: 0, velocity: 1.4 },
            to: 1,
            stiffness: 12,
            checkToken: checkTok,
            /**
             * Removes the sheet.
             * @returns Nothing.
             */
            onDone: () => sheet.cleanup(),
        });
        return;
    }

    const padLive = paperShellEl.querySelector<HTMLElement>('#pad-live') ?? paperShellEl;
    const oldPadHtml = takePage(padLive);
    applySubPage();
    const newPadHtml = takePage(paperShellEl.querySelector<HTMLElement>('#pad-live') ?? paperShellEl);
    const padRoll = mountUnifiedPadSheetRoll({
        turnLayer: turnLayerEl,
        shellEl: paperShellEl,
        navEl: null,
        curlingHtml: forward ? oldPadHtml : newPadHtml,
        liftedIndices: [],
        topCurlingIdx: activeIdx,
        chapters,
    });
    const { W, H } = padRoll;
    const startPt: [number, number] = forward ? [W * 0.5, H - 4] : [W * 0.5, -H * 0.96];
    const ctrlPt: [number, number] = [W * 0.5, H * 0.08];
    const endPt: [number, number] = forward ? [W * 0.5, -H * 1.02] : [W * 0.5, H];
    animateCornerArc(padRoll.session, startPt, ctrlPt, endPt, 340, checkTok, () => padRoll.cleanup(), 'out');
}

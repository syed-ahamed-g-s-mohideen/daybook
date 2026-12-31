/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

import type { ChapterMeta } from './types';
import { animateCornerArc, createPcPaperCurlSession } from './pcCurl';
import { mountUnifiedPadSheetRoll } from './padRoll';
import { prefersReducedMotion } from './motion';
import { takePage } from './pageCopies';

/**
 * Orchestrates single-step or multi-page riffle chapter-to-chapter paper-curl animation across PC and Spiral Pad.
 * @param opts - Refs, viewport/side flags, chapter indices, chapter metadata, token factory, and navigation callback.
 * @param opts.isPc - Whether the book is the two-page one.
 * @param opts.padSide - Side of the pad that is up.
 * @param opts.activeIdx - Chapter that is open.
 * @param opts.nextIdx - Chapter to go to.
 * @param opts.chapters - The chapters of the book, in order.
 * @param opts.stageEl - The stage that holds the book.
 * @param opts.paperShellEl - The paper of the book.
 * @param opts.turnLayerEl - Layer for moving copies.
 * @param opts.navEl - Row of tabs of the pad.
 * @param opts.nextToken - Claims the book and says later whether the claim still holds.
 * @param opts.navigateSync - Draws a chapter at once. A later page of one run is marked as the same turn.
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
        stageEl,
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
    const totalSteps = Math.abs(nextIdx - activeIdx);
    const stepDelta = nextIdx > activeIdx ? 1 : -1;

    /**
     * Turns one page of the run, then starts the next.
     * @param fromT - Chapter that is open before this page turns.
     * @param stepIdx - How many pages of the run have turned.
     */
    const runStep = (fromT: number, stepIdx: number) => {
        if (!checkTok()) return;
        const toT = fromT + stepDelta;
        const isLast = stepIdx === totalSteps - 1;
        const duration = totalSteps === 1 ? (isPc ? 420 : 380) : isLast ? 300 : 140;
        const easeMode: 'out' | 'riffle' = totalSteps === 1 || isLast ? 'out' : 'riffle';
        const forward = isPc ? toT > fromT : padSide === 'back' ? toT < fromT : toT > fromT;

        if (isPc) {
            const pcLeft = paperShellEl.querySelector<HTMLElement>('#pc-left');
            const pcRight = paperShellEl.querySelector<HTMLElement>('#pc-right');
            const oldHalfHtml = takePage(forward ? pcRight : pcLeft);
            const oldOppositeHalfHtml = takePage(forward ? pcLeft : pcRight);
            navigateSync(toT, stepIdx > 0);
            const nextLeft = paperShellEl.querySelector<HTMLElement>('#pc-left');
            const nextRight = paperShellEl.querySelector<HTMLElement>('#pc-right');
            const newOppositeHalfHtml = takePage(forward ? nextLeft : nextRight);

            const session = createPcPaperCurlSession({
                turnLayer: turnLayerEl,
                shellEl: paperShellEl,
                stageEl,
                oldHalfHtml,
                oldOppositeHalfHtml,
                newOppositeHalfHtml,
                forward,
                fromIdx: fromT,
                toIdx: toT,
                chapters,
            });
            const { W, H } = session;
            const startPt: [number, number] = forward ? [W - 4, H - 2] : [4, H - 2];
            const ctrlPt: [number, number] = forward ? [W * 0.45, H * 0.72] : [W * 0.55, H * 0.72];
            const endPt: [number, number] = forward ? [0, H] : [W, H];
            animateCornerArc(
                session,
                startPt,
                ctrlPt,
                endPt,
                duration,
                checkTok,
                () => {
                    session.cleanup();
                    if (isLast) onTurned();
                    else runStep(toT, stepIdx + 1);
                },
                easeMode,
            );
            return;
        }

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
 * Curls a sub-page within the active chapter (Schedule, Pinned Notes, All Notes, or Money Ledger).
 * @param opts - Refs, viewport flag, direction, chapter metadata, token factory, and state commit callback.
 * @param opts.isPc - Whether the book is the two-page one.
 * @param opts.forward - Whether it goes to a later page.
 * @param opts.activeIdx - Chapter that is open.
 * @param opts.chapters - The chapters of the book, in order.
 * @param opts.stageEl - The stage that holds the book.
 * @param opts.paperShellEl - The paper of the book.
 * @param opts.turnLayerEl - Layer for moving copies.
 * @param opts.nextToken - Claims the book and says later whether the claim still holds.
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
    const { isPc, forward, activeIdx, chapters, stageEl, paperShellEl, turnLayerEl, nextToken, applySubPage } = opts;
    if (prefersReducedMotion() || !paperShellEl || !turnLayerEl) {
        applySubPage();
        return;
    }
    const checkTok = nextToken();
    if (isPc) {
        const pcLeft = paperShellEl.querySelector<HTMLElement>('#pc-left');
        const pcRight = paperShellEl.querySelector<HTMLElement>('#pc-right');
        const oldHalfHtml = takePage(forward ? pcRight : pcLeft);
        const oldOppositeHalfHtml = takePage(forward ? pcLeft : pcRight);
        applySubPage();
        const newOppositeHalfHtml = takePage(
            paperShellEl.querySelector<HTMLElement>(forward ? '#pc-left' : '#pc-right'),
        );
        const session = createPcPaperCurlSession({
            turnLayer: turnLayerEl,
            shellEl: paperShellEl,
            stageEl,
            oldHalfHtml,
            oldOppositeHalfHtml,
            newOppositeHalfHtml,
            forward,
            fromIdx: activeIdx,
            toIdx: activeIdx,
            chapters,
            includeTab: false,
        });
        const { W, H } = session;
        const startPt: [number, number] = forward ? [W - 4, H - 2] : [4, H - 2];
        const ctrlPt: [number, number] = forward ? [W * 0.45, H * 0.72] : [W * 0.55, H * 0.72];
        const endPt: [number, number] = forward ? [0, H] : [W, H];
        animateCornerArc(session, startPt, ctrlPt, endPt, 340, checkTok, () => session.cleanup(), 'out');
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

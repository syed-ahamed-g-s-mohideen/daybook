/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

import type { ChapterMeta } from './types';
import type { PadSheet } from '../utils/bookSpreads';
import { animateCornerArc } from './pcCurl';
import { createPcSheet, takeSpread } from './pcSheet';
import { mountUnifiedPadSheetRoll } from './padRoll';
import { prefersReducedMotion, springSheet } from './motion';
import { takePage } from './pageCopies';

/**
 * Turns the open book of a computer to another spread, as one bent sheet or a few of them.
 * @param opts - The turn.
 * @param opts.from - Open spread.
 * @param opts.to - Spread to go to.
 * @param opts.paperShellEl - The paper of the book.
 * @param opts.turnLayerEl - Layer for moving copies.
 * @param opts.nextToken - Claims the book.
 * @param opts.navigateSpread - Opens a spread.
 * @param opts.onTurned - Runs when the sheet has landed.
 */
export function runSpreadTurnAnimation(opts: {
    from: number;
    to: number;
    paperShellEl: HTMLElement | null;
    turnLayerEl: HTMLElement | null;
    nextToken: () => () => boolean;
    navigateSpread: (index: number) => void;
    onTurned: () => void;
}): void {
    const { from, to, paperShellEl, turnLayerEl, nextToken, navigateSpread, onTurned } = opts;
    if (prefersReducedMotion() || !paperShellEl || !turnLayerEl) {
        navigateSpread(to);
        onTurned();
        return;
    }
    const checkTok = nextToken();
    const before = takeSpread(paperShellEl);
    navigateSpread(to);
    const sheet = createPcSheet({
        turnLayer: turnLayerEl,
        shellEl: paperShellEl,
        before,
        after: takeSpread(paperShellEl),
        from,
        to,
    });
    springSheet(sheet, {
        from: { position: 0, velocity: 0.9 },
        to: 1,
        stiffness: 6.5,
        checkToken: checkTok,
        /**
         * Shows the new spread.
         */
        onDone: () => {
            sheet.cleanup();
            onTurned();
        },
    });
}

// The run of pages that is going by, if any.
let riffle: { end: number; isRunning: () => boolean } | undefined;

/**
 * Where pages that are still going by will stop, for a press that cuts them short.
 * @returns The place, or nothing when no run of pages is going by.
 */
export function riffleEnd(): number | undefined {
    return riffle?.isRunning() ? riffle.end : undefined;
}

/**
 * Turns the pad, sheet by sheet through the places of a path.
 * @param opts - The turn.
 * @param opts.path - The open place, those passed and the one turned to.
 * @param opts.sheetOf - Describes the sheet between two places.
 * @param opts.chapters - The chapters of the book, in order.
 * @param opts.paperShellEl - The paper of the book.
 * @param opts.turnLayerEl - Layer for moving copies.
 * @param opts.navEl - Row of tabs of the pad.
 * @param opts.nextToken - Claims the book.
 * @param opts.navigateSync - Shows a place.
 * @param opts.onTurned - Runs when the last page has landed.
 */
export function runPadTurnAnimation(opts: {
    path: number[];
    sheetOf: (from: number, to: number) => PadSheet;
    chapters: ChapterMeta[];
    paperShellEl: HTMLElement | null;
    turnLayerEl: HTMLElement | null;
    navEl: HTMLElement | null;
    nextToken: () => () => boolean;
    navigateSync: (place: number) => void;
    onTurned: () => void;
}): void {
    const { path, sheetOf, chapters, paperShellEl, turnLayerEl, navEl, nextToken, navigateSync, onTurned } = opts;
    if (prefersReducedMotion() || !paperShellEl || !turnLayerEl) {
        navigateSync(path[path.length - 1]);
        onTurned();
        return;
    }
    const checkTok = nextToken();
    const totalSteps = path.length - 1;
    riffle = { end: path[totalSteps], isRunning: checkTok };

    /**
     * Turns one page of the run, then starts the next.
     * @param stepIdx - How many pages of the run have turned.
     */
    const runStep = (stepIdx: number) => {
        if (!checkTok()) return;
        const isLast = stepIdx === totalSteps - 1;
        const duration = totalSteps === 1 ? 620 : isLast ? 460 : 200;
        const easeMode: 'out' | 'riffle' = isLast ? 'out' : 'riffle';
        const { forward, lifted, topIdx, fromHasRoll, toHasRoll } = sheetOf(path[stepIdx], path[stepIdx + 1]);

        const padLive = paperShellEl.querySelector<HTMLElement>('#pad-live') ?? paperShellEl;
        const outgoingHtml = takePage(padLive);
        navigateSync(path[stepIdx + 1]);
        const incomingHtml = takePage(paperShellEl.querySelector<HTMLElement>('#pad-live') ?? paperShellEl);
        const padRoll = mountUnifiedPadSheetRoll({
            turnLayer: turnLayerEl,
            shellEl: paperShellEl,
            navEl,
            curlingHtml: forward ? outgoingHtml : incomingHtml,
            under: forward ? undefined : { html: outgoingHtml, isPage: true },
            liftedIndices: lifted,
            topCurlingIdx: topIdx,
            chapters,
            fromHasRoll,
            toHasRoll,
        });
        const { W, H } = padRoll;
        const startPt: [number, number] = forward ? [W * 0.5, H - 4] : [W * 0.5, -H * 0.96];
        const ctrlPt: [number, number] = [W * 0.5, H * 0.08];
        const endPt: [number, number] = forward ? [W * 0.5, -H * 1.02] : [W * 0.5, H];
        padRoll.setProgress(forward ? 0 : 1);
        void padRoll.ready.then(() => {
            if (!checkTok()) return;
            animateCornerArc(
                padRoll.session,
                startPt,
                ctrlPt,
                endPt,
                duration,
                checkTok,
                () => {
                    padRoll.cleanup();
                    if (isLast) {
                        riffle = undefined;
                        onTurned();
                    } else runStep(stepIdx + 1);
                },
                easeMode,
            );
        });
    };

    runStep(0);
}

/**
 * Turns a sub-page of the pad.
 * @param opts - The turn.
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
    forward: boolean;
    activeIdx: number;
    chapters: ChapterMeta[];
    stageEl: HTMLElement | null;
    paperShellEl: HTMLElement | null;
    turnLayerEl: HTMLElement | null;
    nextToken: () => () => boolean;
    applySubPage: () => void;
}): void {
    const { forward, activeIdx, chapters, paperShellEl, turnLayerEl, nextToken, applySubPage } = opts;
    if (prefersReducedMotion() || !paperShellEl || !turnLayerEl) {
        applySubPage();
        return;
    }
    const checkTok = nextToken();
    const padLive = paperShellEl.querySelector<HTMLElement>('#pad-live') ?? paperShellEl;
    const oldPadHtml = takePage(padLive);
    applySubPage();
    const newPadHtml = takePage(paperShellEl.querySelector<HTMLElement>('#pad-live') ?? paperShellEl);
    const padRoll = mountUnifiedPadSheetRoll({
        turnLayer: turnLayerEl,
        shellEl: paperShellEl,
        navEl: null,
        curlingHtml: forward ? oldPadHtml : newPadHtml,
        under: forward ? undefined : { html: oldPadHtml, isPage: true },
        liftedIndices: [],
        topCurlingIdx: activeIdx,
        chapters,
    });
    const { W, H } = padRoll;
    const startPt: [number, number] = forward ? [W * 0.5, H - 4] : [W * 0.5, -H * 0.96];
    const ctrlPt: [number, number] = [W * 0.5, H * 0.08];
    const endPt: [number, number] = forward ? [W * 0.5, -H * 1.02] : [W * 0.5, H];
    padRoll.setProgress(forward ? 0 : 1);
    void padRoll.ready.then(() => {
        if (!checkTok()) return;
        animateCornerArc(padRoll.session, startPt, ctrlPt, endPt, 520, checkTok, () => padRoll.cleanup(), 'out');
    });
}

/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

import { animateScalar, prefersReducedMotion, registerTurnCleanup } from './motion';
import { scrollCopies, takePage } from './pageCopies';

/**
 * Builds the 3D pad for a flip.
 * @param rigEl - .pad-3d-rig overlay container.
 * @param frontHtml - Snapshot of current side assembly.
 * @param backHtml - Snapshot of destination side assembly.
 * @param bothHaveRoll - Whether both sides show a roll.
 */
export function mountPad3DFlipLayers(
    rigEl: HTMLElement,
    frontHtml: string,
    backHtml: string,
    bothHaveRoll: boolean,
): void {
    const coverZs = [-8, -7, -6, 6, 7, 8];
    const paperZs = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5];
    const rollZs = bothHaveRoll ? [-4, -2, 0, 2, 4] : [];

    rigEl.innerHTML = `
        ${coverZs.map((z) => `<div class="pad-3d-slice-cover" style="transform: translateZ(${z}px);" aria-hidden="true"></div>`).join('')}
        ${paperZs.map((z) => `<div class="pad-3d-slice-paper" style="transform: translateZ(${z}px); background: ${Math.abs(z) % 2 === 0 ? 'var(--page-edge)' : 'var(--page-edge-line)'};" aria-hidden="true"></div>`).join('')}
        ${rollZs.map((z) => `<div class="pad-3d-slice-roll" style="transform: translateZ(${z}px);" aria-hidden="true"></div>`).join('')}
        <div class="pad-3d-edge-wall pad-3d-edge-left" aria-hidden="true"></div>
        <div class="pad-3d-edge-wall pad-3d-edge-right" aria-hidden="true"></div>
        <div class="pad-3d-face-front">${frontHtml}</div>
        <div class="pad-3d-face-back">${backHtml}</div>
    `;
}

/**
 * Turns the flipper to an angle.
 * @param flipper - #pad-3d-flipper element.
 * @param deg - Rotation angle in degrees.
 */
export function syncPad3DFlipAngle(flipper: HTMLElement, deg: number): void {
    flipper.style.transform = `rotateY(${deg.toFixed(2)}deg)`;
    const absD = Math.abs(deg);
    const hideSlices = absD >= 86 && absD <= 94;
    flipper
        .querySelectorAll<HTMLElement>('.pad-3d-slice-cover, .pad-3d-slice-paper, .pad-3d-slice-roll')
        .forEach((el) => {
            el.style.visibility = hideSlices ? 'hidden' : '';
        });
}

/**
 * Prepares both sides for a flip.
 * @param stageEl - Stage element.
 * @param bothHaveRoll - Whether both sides show a roll.
 * @param showOtherSide - Draws the other side.
 * @returns Turn and end actions.
 */
export function createPadFlip(stageEl: HTMLElement | null, bothHaveRoll: boolean, showOtherSide: () => void) {
    const flipper = stageEl?.querySelector<HTMLElement>('#pad-3d-flipper');
    const liveEl = flipper?.querySelector<HTMLElement>('.pad-3d-live');
    const rigEl = flipper?.querySelector<HTMLElement>('.pad-3d-rig');
    if (!flipper || !liveEl || !rigEl) return null;
    const thisSide = takePage(liveEl);
    showOtherSide();
    mountPad3DFlipLayers(rigEl, thisSide, takePage(liveEl), bothHaveRoll);
    liveEl.style.visibility = 'hidden';
    scrollCopies(rigEl);

    return {
        /**
         * Turns both faces to an angle.
         * @param deg - The angle, to 180 either way.
         * @returns Nothing.
         */
        update: (deg: number) => syncPad3DFlipAngle(flipper, deg),
        end: registerTurnCleanup(() => {
            flipper.style.transform = '';
            rigEl.innerHTML = '';
            liveEl.style.visibility = '';
        }),
    };
}

/**
 * Turns the spiral pad over in 3D.
 * @param opts - The flip.
 * @param opts.stageEl - The stage that holds the book.
 * @param opts.dir - Which way it turns, 1 or -1.
 * @param opts.bothHaveRoll - Whether both sides show a roll.
 * @param opts.nextToken - Claims the book.
 * @param opts.applyState - Draws the other side.
 * @param opts.onTurned - Runs once the flip is over.
 */
export function runPadFlipAnimation(opts: {
    stageEl: HTMLElement | null;
    dir: number;
    bothHaveRoll: boolean;
    nextToken: () => () => boolean;
    applyState: () => void;
    onTurned: () => void;
}): void {
    const { stageEl, dir, bothHaveRoll, nextToken, applyState, onTurned } = opts;
    const checkTok = nextToken();
    const flip = prefersReducedMotion() ? null : createPadFlip(stageEl, bothHaveRoll, applyState);
    if (!flip) {
        applyState();
        return;
    }
    /**
     * Ends the flip: what was pressed to start it is gone by now.
     */
    const end = () => {
        flip.end();
        onTurned();
    };
    animateScalar(0, dir >= 0 ? 180 : -180, 460, checkTok, flip.update, end, end);
}

/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

import type { ChapterMeta, CurlSession } from './types';
import { clampToCircle, clipHalfPlane, toClipPath } from '../foldGeometry';
import { flushActiveTurnCleanup, prefersReducedMotion, registerTurnCleanup } from './motion';
import { scrollCopies } from './pageCopies';

/**
 * Animates a 2D corner trajectory along a quadratic Bezier arc.
 * @param session - Active paper curl session.
 * @param startPt - Starting corner [x, y].
 * @param ctrlPt - Quadratic control point [x, y].
 * @param endPt - Destination corner [x, y].
 * @param durationMs - Duration in milliseconds.
 * @param checkToken - Token guard returning whether this turn is still current.
 * @param onDone - Completion callback.
 * @param easeMode - Cubic ease-out or fast multi-page riffle.
 */
export function animateCornerArc(
    session: CurlSession,
    startPt: [number, number],
    ctrlPt: [number, number],
    endPt: [number, number],
    durationMs: number,
    checkToken: () => boolean,
    onDone: () => void,
    easeMode: 'out' | 'riffle' = 'out',
): void {
    if (prefersReducedMotion()) {
        onDone();
        return;
    }
    const t0 = performance.now();
    /**
     * Draws one frame of the path, or stops when another transition has taken over.
     * @param now - Time of the frame.
     */
    const tick = (now: number) => {
        if (!checkToken()) return;
        const raw = Math.min(1, (now - t0) / Math.max(1, durationMs));
        const t = easeMode === 'riffle' ? raw * (2 - raw) : 1 - Math.pow(1 - raw, 3);
        const u = 1 - t;
        const x = u * u * startPt[0] + 2 * u * t * ctrlPt[0] + t * t * endPt[0];
        const y = u * u * startPt[1] + 2 * u * t * ctrlPt[1] + t * t * endPt[1];
        session.update(x, y);
        if (raw < 1) requestAnimationFrame(tick);
        else
            requestAnimationFrame(() => {
                if (checkToken()) onDone();
            });
    };
    session.update(startPt[0], startPt[1]);
    requestAnimationFrame(tick);
}

/**
 * Creates a PC dual-page flexible diagonal paper-curl session with physically attached die-cut side bookmark tab.
 * @param opts - Turn layer, shell, outgoing/incoming half-page HTML, direction, chapter indices, and tab metadata.
 * @param opts.turnLayer - Layer that holds the fold.
 * @param opts.shellEl - The paper of the book.
 * @param opts.stageEl - The stage that holds the book.
 * @param opts.oldHalfHtml - Half that lifts.
 * @param opts.oldOppositeHalfHtml - Half that it comes down on.
 * @param opts.newOppositeHalfHtml - Half on the back of the sheet.
 * @param opts.forward - Whether it goes on in the book.
 * @param opts.fromIdx - Chapter before.
 * @param opts.toIdx - Chapter after.
 * @param opts.chapters - The chapters of the book, in order.
 * @param opts.includeTab - Whether the chapter tab travels with the sheet.
 * @param opts.anchorY - Height at which the tab sits.
 * @param opts.isTabGrab - Whether the sheet is held by its tab.
 * @returns Interactive curl session controller.
 */
export function createPcPaperCurlSession(opts: {
    turnLayer: HTMLElement;
    shellEl: HTMLElement;
    stageEl: HTMLElement | null;
    oldHalfHtml: string;
    oldOppositeHalfHtml?: string;
    newOppositeHalfHtml: string;
    forward: boolean;
    fromIdx: number;
    toIdx: number;
    chapters: ChapterMeta[];
    includeTab?: boolean;
    anchorY?: number | null;
    isTabGrab?: boolean;
}): CurlSession {
    const {
        turnLayer,
        shellEl,
        stageEl,
        oldHalfHtml,
        oldOppositeHalfHtml,
        newOppositeHalfHtml,
        forward,
        fromIdx,
        toIdx,
        chapters,
        includeTab = true,
        anchorY = null,
        isTabGrab = false,
    } = opts;
    flushActiveTurnCleanup();
    turnLayer.innerHTML = '';
    shellEl.classList.add('is-turning');

    const rect = shellEl.getBoundingClientRect();
    const W = rect.width;
    const H = rect.height;
    const half = W / 2;

    // Keep the non-turning opposite half on the outgoing chapter until the sheet completes its turn!
    let staticHalfEl: HTMLDivElement | null = null;
    if (oldOppositeHalfHtml) {
        staticHalfEl = document.createElement('div');
        staticHalfEl.className = `curl-static-sheet flex flex-col overflow-hidden p-5 xl:p-6 ${forward ? 'paper-sheet-left rounded-l-lg' : 'paper-sheet-right rounded-r-lg'}`;
        staticHalfEl.style.position = 'absolute';
        staticHalfEl.style.top = '0';
        staticHalfEl.style.bottom = '0';
        staticHalfEl.style.left = forward ? '0px' : `${half}px`;
        staticHalfEl.style.width = `${half}px`;
        staticHalfEl.style.zIndex = '10';
        staticHalfEl.style.pointerEvents = 'none';
        staticHalfEl.innerHTML = oldOppositeHalfHtml;
    }

    const frontEl = document.createElement('div');
    frontEl.className = `curl-front-sheet flex flex-col overflow-hidden p-5 xl:p-6 ${forward ? 'paper-sheet-right rounded-r-lg' : 'paper-sheet-left rounded-l-lg'}`;
    frontEl.style.left = forward ? `${half}px` : '0px';
    frontEl.style.width = `${half}px`;
    frontEl.innerHTML = oldHalfHtml;

    const shadowClip = document.createElement('div');
    shadowClip.className = 'curl-shadow-clip';
    const shadowBand = document.createElement('div');
    shadowBand.className = 'curl-crease-band curl-shadow-band';
    shadowClip.appendChild(shadowBand);

    const flapOuter = document.createElement('div');
    flapOuter.className = 'curl-flap-outer';
    const flapPage = document.createElement('div');
    flapPage.className = `absolute top-0 bottom-0 flex flex-col overflow-hidden p-5 xl:p-6 paper-sheet-single ${forward ? 'rounded-r-lg' : 'rounded-l-lg'}`;
    flapPage.style.left = forward ? `${half}px` : '0px';
    flapPage.style.width = `${half}px`;
    flapPage.style.boxShadow = '0 0 28px rgba(15, 10, 5, 0.28)';

    const flapInner = document.createElement('div');
    flapInner.className = 'flex min-h-0 flex-1 flex-col';
    flapInner.style.transform = 'scaleX(-1)';
    flapInner.innerHTML = newOppositeHalfHtml;
    flapPage.appendChild(flapInner);
    flapOuter.appendChild(flapPage);

    const bendClip = document.createElement('div');
    bendClip.className = 'curl-shadow-clip curl-bend-clip';
    const bendBand = document.createElement('div');
    bendBand.className = 'curl-crease-band curl-bend-band';
    bendClip.appendChild(bendBand);

    const turnTabIdx = forward ? fromIdx : toIdx;
    const turnCh = chapters[turnTabIdx] ?? chapters[0];
    const tabTop = 16 + turnTabIdx * 105;
    const tabH = 112;
    const tabW = 37;
    const tabX0 = forward ? W - 3 : -34;
    const tabX1 = tabX0 + tabW;
    const tabPoly: [number, number][] = [
        [tabX0, tabTop],
        [tabX1, tabTop],
        [tabX1, tabTop + tabH],
        [tabX0, tabTop + tabH],
    ];

    const hiddenBtns: HTMLElement[] = [];
    let frontTabEl: HTMLDivElement | null = null;
    let flapTabEl: HTMLDivElement | null = null;

    if (includeTab && stageEl) {
        stageEl.querySelectorAll<HTMLElement>('[data-tab-side]').forEach((btn) => {
            const idx = Number(btn.dataset.tab);
            const side = btn.dataset.tabSide;
            const shouldHide = forward
                ? (side === 'right' && idx >= fromIdx && idx < toIdx) || (side === 'left' && idx === turnTabIdx)
                : (side === 'left' && idx >= toIdx && idx < fromIdx) || (side === 'right' && idx === turnTabIdx);
            if (shouldHide) {
                btn.style.visibility = 'hidden';
                hiddenBtns.push(btn);
            }
        });

        frontTabEl = document.createElement('div');
        frontTabEl.className = 'curl-attached-tab';
        frontTabEl.style.left = `${tabX0}px`;
        frontTabEl.style.top = `${tabTop}px`;
        frontTabEl.style.width = `${tabW}px`;
        frontTabEl.style.height = `${tabH}px`;
        frontTabEl.style.zIndex = '16';
        frontTabEl.style.backgroundColor = forward ? 'var(--paper-bg)' : 'var(--paper-left)';
        if (forward) {
            frontTabEl.style.borderRadius = '0 8px 8px 0';
            frontTabEl.style.borderLeft = 'none';
            frontTabEl.style.borderRight = `3.5px solid ${turnCh.tabVar}`;
            frontTabEl.style.paddingLeft = '6px';
        } else {
            frontTabEl.style.borderRadius = '8px 0 0 8px';
            frontTabEl.style.borderRight = 'none';
            frontTabEl.style.borderLeft = `3.5px solid ${turnCh.tabVar}`;
            frontTabEl.style.paddingRight = '6px';
        }
        frontTabEl.innerHTML = `<span class="curl-tab-inner"><span class="tab-icon">${turnCh.icon}</span><span>${turnCh.label}</span></span>`;

        flapTabEl = document.createElement('div');
        flapTabEl.className = 'curl-attached-tab';
        flapTabEl.style.left = `${tabX0}px`;
        flapTabEl.style.top = `${tabTop}px`;
        flapTabEl.style.width = `${tabW}px`;
        flapTabEl.style.height = `${tabH}px`;
        flapTabEl.style.backgroundColor = forward ? 'var(--paper-left)' : 'var(--paper-bg)';
        if (forward) {
            flapTabEl.style.borderRadius = '0 8px 8px 0';
            flapTabEl.style.borderLeft = 'none';
            flapTabEl.style.borderRight = `3.5px solid ${turnCh.tabVar}`;
            flapTabEl.style.paddingLeft = '6px';
        } else {
            flapTabEl.style.borderRadius = '8px 0 0 8px';
            flapTabEl.style.borderRight = 'none';
            flapTabEl.style.borderLeft = `3.5px solid ${turnCh.tabVar}`;
            flapTabEl.style.paddingRight = '6px';
        }
        flapTabEl.innerHTML = `<span class="curl-tab-inner" style="transform: scaleX(-1)"><span class="tab-icon">${turnCh.icon}</span><span>${turnCh.label}</span></span>`;
        flapOuter.appendChild(flapTabEl);
    }

    if (staticHalfEl) turnLayer.appendChild(staticHalfEl);
    turnLayer.appendChild(shadowClip);
    turnLayer.appendChild(frontEl);
    if (frontTabEl) turnLayer.appendChild(frontTabEl);
    turnLayer.appendChild(flapOuter);
    turnLayer.appendChild(bendClip);
    scrollCopies(turnLayer);

    const cx = forward ? W : 0;
    const nearTab = anchorY !== null && anchorY >= tabTop - 32 && anchorY <= tabTop + tabH + 32;
    const cy = isTabGrab ? tabTop + tabH / 2 : anchorY === null ? H : Math.max(0, Math.min(H, anchorY));
    const maxSlope = isTabGrab || nearTab ? 0.08 : 0.42;
    const pagePoly: [number, number][] = forward
        ? [
              [half, 0],
              [W, 0],
              [W, H],
              [half, H],
          ]
        : [
              [0, 0],
              [half, 0],
              [half, H],
              [0, H],
          ];
    const rBot = Math.hypot(half, H - cy);
    const rTop = Math.hypot(half, cy);

    /**
     * Folds the page so that its corner follows a point.
     * @param rawX - Where the corner is pulled to across.
     * @param rawY - Where it is pulled to down.
     */
    const update = (rawX: number, rawY: number) => {
        const clampedX = forward ? Math.min(W - 2, rawX) : Math.max(2, rawX);
        const horizSpan = Math.max(4, Math.abs(cx - clampedX));
        const clampedY = cy + Math.max(-horizSpan * maxSlope, Math.min(horizSpan * maxSlope, rawY - cy));

        let [px, py] = clampToCircle(clampedX, clampedY, half, H, rBot);
        [px, py] = clampToCircle(px, py, half, 0, rTop);
        const dx = cx - px;
        const dy = cy - py;
        const dist = Math.hypot(dx, dy);
        if (dist < 2) {
            frontEl.style.clipPath = 'none';
            if (frontTabEl) frontTabEl.style.clipPath = 'none';
            flapPage.style.clipPath = 'polygon(0 0, 0 0, 0 0)';
            if (flapTabEl) flapTabEl.style.clipPath = 'polygon(0 0, 0 0, 0 0)';
            shadowClip.style.clipPath = 'polygon(0 0, 0 0, 0 0)';
            bendClip.style.clipPath = 'polygon(0 0, 0 0, 0 0)';
            return;
        }
        const nx = dx / dist;
        const ny = dy / dist;
        const mx = (cx + px) / 2;
        const my = (cy + py) / 2;
        const d = nx * mx + ny * my;

        const frontPoly = clipHalfPlane(pagePoly, nx, ny, d, true);
        const peeledPoly = clipHalfPlane(pagePoly, nx, ny, d, false);
        const ox = forward ? half : 0;
        frontEl.style.clipPath = toClipPath(frontPoly, ox, 0);
        flapPage.style.clipPath = toClipPath(peeledPoly, ox, 0);
        shadowClip.style.clipPath = toClipPath(peeledPoly, 0, 0);

        if (frontTabEl && flapTabEl) {
            const frontTabPoly = clipHalfPlane(tabPoly, nx, ny, d, true);
            const peeledTabPoly = clipHalfPlane(tabPoly, nx, ny, d, false);
            frontTabEl.style.clipPath = toClipPath(frontTabPoly, tabX0, tabTop);
            flapTabEl.style.clipPath = toClipPath(peeledTabPoly, tabX0, tabTop);
        }

        const a = 1 - 2 * nx * nx;
        const b = -2 * nx * ny;
        const c = b;
        const dm = 1 - 2 * ny * ny;
        const tx = 2 * nx * d;
        const ty = 2 * ny * d;
        flapOuter.style.transform = `matrix(${a.toFixed(5)}, ${b.toFixed(5)}, ${c.toFixed(5)}, ${dm.toFixed(5)}, ${tx.toFixed(2)}, ${ty.toFixed(2)})`;

        const reflectedPoly = peeledPoly.map(([x, y]) => [a * x + c * y + tx, b * x + dm * y + ty] as [number, number]);
        bendClip.style.clipPath = toClipPath(reflectedPoly, 0, 0);

        const theta = (Math.atan2(ny, nx) * 180) / Math.PI - 90;
        const progress = Math.min(1, dist / W);
        const intensity = Math.sin(Math.min(1, progress) * Math.PI * 0.92) * Math.min(1, dist / 48);
        shadowBand.style.transform = `translate3d(${mx.toFixed(1)}px, ${my.toFixed(1)}px, 0) rotate(${theta.toFixed(2)}deg) translate3d(-1400px, 0px, 0)`;
        shadowBand.style.opacity = intensity.toFixed(3);
        bendBand.style.transform = `translate3d(${mx.toFixed(1)}px, ${my.toFixed(1)}px, 0) rotate(${theta.toFixed(2)}deg) translate3d(-1400px, -92px, 0)`;
        bendBand.style.opacity = intensity.toFixed(3);
    };

    const cleanup = registerTurnCleanup(() => {
        turnLayer.innerHTML = '';
        shellEl.classList.remove('is-turning');
        hiddenBtns.forEach((btn) => {
            btn.style.visibility = '';
        });
    });

    return { W, H, cx, cy, update, cleanup };
}

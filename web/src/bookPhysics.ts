/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

import { clampToCircle, clipHalfPlane, pcHalfPageStackShadow, toClipPath } from './foldGeometry';

export type ChapterMeta = {
    to: string;
    label: string;
    num: string;
    icon: string;
    tabVar: string;
};

let activeTurnCleanup: (() => void) | null = null;

/**
 * Synchronously flushes any in-flight turn/hinge/flip DOM cleanup before starting a new transition.
 */
export function flushActiveTurnCleanup(): void {
    if (activeTurnCleanup) {
        const fn = activeTurnCleanup;
        activeTurnCleanup = null;
        fn();
    }
}

/**
 * Registers an active transition cleanup callback and returns an idempotent wrapper.
 * @param fn - Cleanup function to run once.
 * @returns Idempotent cleanup wrapper.
 */
function registerTurnCleanup(fn: () => void): () => void {
    let done = false;
    const wrapped = () => {
        if (done) return;
        done = true;
        if (activeTurnCleanup === wrapped) activeTurnCleanup = null;
        fn();
    };
    activeTurnCleanup = wrapped;
    return wrapped;
}

/**
 * Strips test/id attributes from transient animation snapshot HTML so E2E locators only match live DOM nodes.
 * @param html - Raw snapshot HTML string.
 * @returns Sanitized HTML string without data-test or id attributes.
 */
function stripSnapshotIds(html: string): string {
    return html.replace(/\s(?:data-test|id)="[^"]*"/g, '');
}

/**
 * Copies a page as it looks now. How far it is scrolled is written into the copy, first for the page itself.
 * @param page - The page, if it is there.
 * @returns HTML of its content, without names that tests look for.
 */
function takePage(page: HTMLElement | null | undefined): string {
    if (!page) return '';
    const copy = page.cloneNode(true) as HTMLElement;
    const copies = copy.querySelectorAll<HTMLElement>('*');
    page.querySelectorAll('*').forEach((element, index) => {
        if (element.scrollTop > 0) copies[index].dataset.scroll = `${element.scrollTop}`;
    });
    return stripSnapshotIds(`<!--scroll ${page.scrollTop}-->${copy.innerHTML}`);
}

/**
 * Scrolls copied pages to where the real ones were. A copy can be scrolled only once it is in the document.
 * @param root - What holds the copies.
 */
function scrollCopies(root: HTMLElement): void {
    root.querySelectorAll<HTMLElement>('[data-scroll]').forEach((element) => {
        element.scrollTop = Number(element.dataset.scroll);
    });
    const comments = document.createTreeWalker(root, NodeFilter.SHOW_COMMENT);
    while (comments.nextNode()) {
        const [, top] = /^scroll (.+)$/.exec(comments.currentNode.nodeValue!) ?? [];
        if (Number(top) > 0) comments.currentNode.parentElement!.scrollTop = Number(top);
    }
}

/**
 * Remembers how far the pages are scrolled, for a drag that is let go.
 * @param shell - What holds the pages.
 * @returns Puts them back once the same pages are shown again.
 */
function rememberScroll(shell: HTMLElement): () => void {
    const tops = [...shell.querySelectorAll('*')].map((element) => element.scrollTop);
    return () => {
        shell.querySelectorAll('*').forEach((element, index) => {
            if (tops[index] > 0) element.scrollTop = tops[index];
        });
    };
}

/**
 * Checks whether the user prefers reduced motion.
 * @returns True when animations should complete immediately.
 */
export function prefersReducedMotion(): boolean {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Animates a scalar from start to end with cubic ease-out, cancelling cleanly if the token changes.
 * @param fromVal - Initial value.
 * @param toVal - Target value.
 * @param durationMs - Animation duration in milliseconds.
 * @param checkToken - Returns true while this animation remains active.
 * @param onStep - Callback receiving interpolated value each frame.
 * @param onDone - Callback invoked once complete.
 * @param onCancel - Optional callback invoked when superseded by a newer token.
 */
export function animateScalar(
    fromVal: number,
    toVal: number,
    durationMs: number,
    checkToken: () => boolean,
    onStep: (val: number) => void,
    onDone: () => void,
    onCancel?: () => void,
): void {
    if (prefersReducedMotion()) {
        onStep(toVal);
        onDone();
        return;
    }
    const t0 = performance.now();
    const tick = (now: number) => {
        if (!checkToken()) {
            onCancel?.();
            return;
        }
        const raw = Math.min(1, (now - t0) / Math.max(1, durationMs));
        const eased = 1 - Math.pow(1 - raw, 3);
        onStep(fromVal + (toVal - fromVal) * eased);
        if (raw < 1) requestAnimationFrame(tick);
        else
            requestAnimationFrame(() => {
                if (checkToken()) onDone();
                else onCancel?.();
            });
    };
    onStep(fromVal);
    requestAnimationFrame(tick);
}

export type CurlSession = {
    W: number;
    H: number;
    cx: number;
    cy: number;
    update: (x: number, y: number, anchorX?: number) => void;
    cleanup: () => void;
};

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

const padPageCls = () => (window.innerWidth < 640 ? 'p-3 pt-6' : 'p-4 pt-7'); // as the live page of the pad has it

/**
 * Mounts the unified Tablet & Phone top-spiral cylindrical roll session (page + die-cut bottom tab curling together as one continuous piece).
 * @param opts - Turn layer, curling sheet HTML, lifted tab indices, chapter list, and roll parameters.
 * @returns Unified roll controller and cleanup function.
 */
export function mountUnifiedPadSheetRoll(opts: {
    turnLayer: HTMLElement;
    shellEl: HTMLElement;
    navEl: HTMLElement | null;
    curlingHtml: string;
    liftedIndices: number[];
    topCurlingIdx: number;
    chapters: ChapterMeta[];
    vanishAtTop?: boolean;
    fromHasRoll?: boolean;
    toHasRoll?: boolean;
}) {
    const {
        turnLayer,
        shellEl,
        navEl,
        curlingHtml,
        liftedIndices,
        topCurlingIdx,
        chapters,
        vanishAtTop = false,
        fromHasRoll,
        toHasRoll,
    } = opts;
    flushActiveTurnCleanup();
    turnLayer.innerHTML = '';

    const rect = shellEl.getBoundingClientRect();
    const W = rect.width;
    const H = rect.height;
    const isPhone = window.innerWidth < 640;
    const wrapEl = shellEl.closest('.pad-3d-flipper')?.querySelector<HTMLElement>('.turned-back-wrap');
    const rollVisualEl = wrapEl?.querySelector<HTMLElement>('.turned-back-page') ?? null;
    const rollShadowEl = shellEl.querySelector<HTMLElement>('.pad-top-curl-shadow');
    const prevWrapOpacity = wrapEl?.style.opacity ?? '';
    const prevShadowOpacity = rollShadowEl?.style.opacity ?? '';
    // Keep a transient top-roll visual alive when dragging backward from Ch 02 -> Ch 01 (React unmounts the live one immediately).
    let tempTopRoll: HTMLDivElement | null = null;
    if (fromHasRoll && !toHasRoll && wrapEl && !rollVisualEl) {
        tempTopRoll = document.createElement('div');
        tempTopRoll.className = 'turned-back-page pointer-events-none';
        wrapEl.appendChild(tempTopRoll);
    }
    const wrapRect = wrapEl ? wrapEl.getBoundingClientRect() : null;
    const rollFinalH = wrapRect && wrapRect.height > 0 ? wrapRect.height : isPhone ? 26 : 32;
    const rollFinalTop = wrapRect ? wrapRect.top - rect.top : isPhone ? -16 : -22;
    const rollFinalInsetX = wrapRect ? Math.max(0, wrapRect.left - rect.left) : isPhone ? 10 : 14;
    const rollFinalBottom = rollFinalTop + rollFinalH;

    const frontEl = document.createElement('div');
    frontEl.className = `curl-front-sheet paper-sheet-single flex flex-col overflow-hidden rounded-t-xl rounded-b-md sm:rounded-t-2xl ${padPageCls()}`;
    frontEl.innerHTML = curlingHtml;

    const tabH = isPhone ? 34 : 38;
    const totalH = H + tabH;
    const gapPx = isPhone ? 4 : 6;
    const padLeftPx = isPhone ? 2 : 6;
    const nCols = chapters.length;
    const colW = (W - padLeftPx * 2 - gapPx * (nCols - 1)) / nCols;

    const hiddenBtns: HTMLElement[] = [];
    if (navEl) {
        const liftedSet = new Set(liftedIndices);
        navEl.querySelectorAll<HTMLElement>('.bottom-bookmark').forEach((btn, idx) => {
            if (liftedSet.has(idx)) {
                btn.style.visibility = 'hidden';
                hiddenBtns.push(btn);
            }
        });
    }

    const frontTabs = liftedIndices.map((tIdx) => {
        const tCh = chapters[tIdx] ?? chapters[0];
        const isTopSheetTab = tIdx === topCurlingIdx;
        const leftX = padLeftPx + tIdx * (colW + gapPx);
        const el = document.createElement('div');
        el.className = `bottom-bookmark ${isTopSheetTab ? 'active' : ''} pointer-events-none`;
        el.style.position = 'absolute';
        el.style.top = `${H - 2}px`;
        el.style.left = `${leftX}px`;
        el.style.width = `${colW}px`;
        el.style.height = `${tabH + 2}px`;
        el.style.marginTop = '0';
        el.style.zIndex = isTopSheetTab ? '17' : '16';
        el.style.transition = 'none';
        el.style.setProperty('--tab-ink', tCh.tabVar);
        el.innerHTML = `<span class="tab-icon">${tCh.icon}</span><span class="truncate">${tCh.label}</span>`;
        return { el, leftX };
    });

    const flapOuter = document.createElement('div');
    flapOuter.style.position = 'absolute';
    flapOuter.style.left = '0';
    flapOuter.style.top = '0';
    flapOuter.style.width = `${W}px`;
    flapOuter.style.height = `${totalH + 260}px`;
    flapOuter.style.transformOrigin = '0 0';
    flapOuter.style.zIndex = '42';
    flapOuter.style.pointerEvents = 'none';
    flapOuter.style.filter =
        'drop-shadow(0 10px 18px rgba(15, 10, 5, 0.28)) drop-shadow(0 2px 5px rgba(15, 10, 5, 0.18))';
    flapOuter.style.display = 'none';

    const flapTabsBack = liftedIndices.map((tIdx) => {
        const tCh = chapters[tIdx] ?? chapters[0];
        const leftX = padLeftPx + tIdx * (colW + gapPx);
        const el = document.createElement('div');
        el.style.position = 'absolute';
        el.style.left = `${leftX}px`;
        el.style.top = `${H - 3}px`;
        el.style.width = `${colW}px`;
        el.style.height = `${tabH + 3}px`;
        el.style.borderRadius = isPhone ? '0 0 9px 9px' : '0 0 10px 10px';
        el.style.backgroundColor = 'var(--paper-bg)';
        el.style.borderLeft = '1px solid var(--paper-border)';
        el.style.borderRight = '1px solid var(--paper-border)';
        el.style.borderBottom = `${isPhone ? 3 : 3.5}px solid ${tCh.tabVar}`;
        flapOuter.appendChild(el);
        return { el, leftX };
    });

    const flapPageBack = document.createElement('div');
    flapPageBack.style.position = 'absolute';
    flapPageBack.style.left = '0';
    flapPageBack.style.right = '0';
    flapPageBack.style.top = '0';
    flapPageBack.style.height = `${totalH + 260}px`;
    flapPageBack.style.borderRadius = isPhone ? '12px 12px 4px 4px' : '16px 16px 4px 4px';
    flapPageBack.style.backgroundColor = 'var(--paper-bg)';
    flapOuter.appendChild(flapPageBack);

    const underShadow = document.createElement('div');
    underShadow.className = 'curl-pad-front-shadow';

    turnLayer.appendChild(underShadow);
    turnLayer.appendChild(frontEl);
    frontTabs.forEach(({ el }) => turnLayer.appendChild(el));
    turnLayer.appendChild(flapOuter);
    scrollCopies(turnLayer);

    const isDarkTheme = () => {
        const t = document.documentElement.dataset.theme;
        if (t === 'midnight') return true;
        if (t === 'forest' || t === 'espresso') return false;
        return window.matchMedia('(prefers-color-scheme: dark)').matches;
    };

    const buildRollBackground = (yStart: number, spanLen: number) => {
        const stops = isDarkTheme()
            ? 'rgba(0,0,0,0.44) 0%, rgba(0,0,0,0.16) 18%, rgba(255,255,255,0.08) 58%, rgba(255,255,255,0.18) 80%, rgba(0,0,0,0.42) 100%'
            : 'rgba(28,25,23,0.26) 0%, rgba(28,25,23,0.12) 14%, rgba(28,25,23,0.02) 42%, rgba(255,255,255,0.58) 68%, rgba(255,255,255,0.86) 84%, rgba(28,25,23,0.16) 100%';
        return {
            image: `linear-gradient(to bottom, ${stops}), radial-gradient(var(--paper-dot) 1px, transparent 1px)`,
            size: `100% ${Math.max(8, spanLen).toFixed(1)}px, 18px 18px`,
            pos: `0px ${yStart.toFixed(1)}px, 0px 0px`,
        };
    };

    const setProgress = (rawP: number, rawX = W / 2) => {
        const p = Math.max(0, Math.min(1, rawP));
        if (p <= 0.002) {
            frontEl.style.clipPath = 'none';
            frontTabs.forEach(({ el }) => {
                el.style.clipPath = 'none';
            });
            flapOuter.style.display = 'none';
            underShadow.style.opacity = '0';
            return;
        }

        const creaseY = totalH * (1 - p);
        const L = totalH - creaseY;
        const lPage = Math.max(0, H - creaseY);
        const pPage = Math.max(0, Math.min(1, lPage / H));

        const useX = Number.isFinite(rawX) ? rawX : W / 2;
        const rawBias = Math.max(-1, Math.min(1, (useX / W - 0.5) * 2));
        const tiltEnv = Math.sin(Math.max(0, (p - 0.05) / 0.95) * Math.PI);
        const tiltDeg = -(rawBias * 1.9 * tiltEnv);
        const slope = Math.tan((-tiltDeg * Math.PI) / 180);
        const yAtX = (x: number) => creaseY + slope * (x - W / 2);
        const leftY = yAtX(0);
        const rightY = yAtX(W);

        if (Math.min(leftY, rightY) >= H) {
            frontEl.style.clipPath = 'none';
        } else if (pPage >= 0.996) {
            frontEl.style.clipPath = 'polygon(0 0, 0 0, 0 0)';
        } else {
            frontEl.style.clipPath = `polygon(0px 0px, ${W.toFixed(1)}px 0px, ${W.toFixed(1)}px ${Math.max(0, Math.min(H, rightY)).toFixed(1)}px, 0px ${Math.max(0, Math.min(H, leftY)).toFixed(1)}px)`;
        }

        const fTabFullH = tabH + 2;
        frontTabs.forEach(({ el, leftX }) => {
            const yL = yAtX(leftX) - (H - 2);
            const yR = yAtX(leftX + colW) - (H - 2);
            if (yL <= 0 && yR <= 0) {
                el.style.clipPath = 'polygon(0 0, 0 0, 0 0)';
            } else if (yL >= fTabFullH && yR >= fTabFullH) {
                el.style.clipPath = 'none';
            } else {
                el.style.clipPath = `polygon(0px 0px, ${colW.toFixed(1)}px 0px, ${colW.toFixed(1)}px ${Math.max(0, Math.min(fTabFullH, yR)).toFixed(1)}px, 0px ${Math.max(0, Math.min(fTabFullH, yL)).toFixed(1)}px)`;
            }
        });

        const k = 2 / Math.PI;
        const endTargetH = vanishAtTop ? 6 : rollFinalH;
        const fullRollR = endTargetH * pPage + Math.sin(pPage * Math.PI) * Math.min(H * 0.24, 155) + (1 - pPage) * 30;
        const rPage = lPage <= 0 ? 0 : Math.min(lPage * 0.96, fullRollR);
        const wrapPageLen = rPage / k;

        const topMorph = Math.max(0, Math.min(1, (pPage - 0.78) / 0.22));
        const insetPx = rollFinalInsetX * topMorph;
        flapPageBack.style.left = `${insetPx.toFixed(1)}px`;
        flapPageBack.style.right = `${insetPx.toFixed(1)}px`;

        const pageWidthEl = W - insetPx * 2;
        if (wrapPageLen <= 0.4) {
            flapPageBack.style.clipPath = 'polygon(0 0, 0 0, 0 0)';
        } else {
            const bgPage = buildRollBackground(creaseY, wrapPageLen);
            flapPageBack.style.backgroundImage = bgPage.image;
            flapPageBack.style.backgroundSize = bgPage.size;
            flapPageBack.style.backgroundPosition = bgPage.pos;
            flapPageBack.style.backgroundRepeat = 'no-repeat, repeat';
            const pTopL = Math.max(0, yAtX(insetPx));
            const pTopR = Math.max(0, yAtX(W - insetPx));
            const pBotL = pTopL + wrapPageLen;
            const pBotR = pTopR + wrapPageLen;
            flapPageBack.style.clipPath = `polygon(0px ${pTopL.toFixed(1)}px, ${pageWidthEl.toFixed(1)}px ${pTopR.toFixed(1)}px, ${pageWidthEl.toFixed(1)}px ${pBotR.toFixed(1)}px, 0px ${pBotL.toFixed(1)}px)`;
        }

        const wrapTabMax = tabH + 2;
        const tabVisibleSpan = Math.min(L, wrapTabMax);
        const bTabFullH = tabH + 3;
        const tabOriginY = H - 3;
        flapTabsBack.forEach(({ el, leftX }) => {
            const cL = yAtX(leftX) - tabOriginY;
            const cR = yAtX(leftX + colW) - tabOriginY;
            const tTopL = Math.max(0, Math.min(bTabFullH, cL));
            const tTopR = Math.max(0, Math.min(bTabFullH, cR));
            const tBotL = Math.max(0, Math.min(bTabFullH, cL + wrapTabMax));
            const tBotR = Math.max(0, Math.min(bTabFullH, cR + wrapTabMax));
            if (lPage > 34 || (tBotL <= tTopL + 0.2 && tBotR <= tTopR + 0.2)) {
                el.style.display = 'none';
            } else {
                const bgTab = buildRollBackground(creaseY, tabVisibleSpan);
                el.style.display = '';
                el.style.backgroundImage = bgTab.image;
                el.style.backgroundSize = `${W.toFixed(1)}px ${Math.max(8, tabVisibleSpan).toFixed(1)}px, 18px 18px`;
                el.style.backgroundPosition = `${(-leftX).toFixed(1)}px ${(creaseY - tabOriginY).toFixed(1)}px, 0px 0px`;
                el.style.backgroundRepeat = 'no-repeat, repeat';
                el.style.clipPath = `polygon(0px ${tTopL.toFixed(1)}px, ${colW.toFixed(1)}px ${tTopR.toFixed(1)}px, ${colW.toFixed(1)}px ${tBotR.toFixed(1)}px, 0px ${tBotL.toFixed(1)}px)`;
            }
        });

        const rollBottomShift = rollFinalBottom * Math.pow(pPage, 1.8);
        const anchorY = creaseY + rollBottomShift;
        flapOuter.style.display = vanishAtTop && p >= 0.985 ? 'none' : 'block';
        flapOuter.style.transform = `translate3d(${(W / 2).toFixed(1)}px, ${anchorY.toFixed(1)}px, 0) rotate(${tiltDeg.toFixed(2)}deg) scale(1, ${(-k).toFixed(4)}) translate3d(${(-W / 2).toFixed(1)}px, ${(-creaseY).toFixed(1)}px, 0)`;

        if (pPage <= 0.002) {
            underShadow.style.opacity = '0';
        } else {
            underShadow.style.transform = `translate3d(0px, ${Math.max(0, creaseY - 2).toFixed(1)}px, 0) rotate(${tiltDeg.toFixed(2)}deg)`;
            underShadow.style.opacity = Math.min(
                1,
                Math.sin(pPage * Math.PI * 0.85) + (vanishAtTop ? 0 : 0.14),
            ).toFixed(3);
        }

        // Keep top rolled paper cylinder consistent with the sheet's actual position:
        // - Turning Ch 01 -> Ch 02 (fromHasRoll=false, toHasRoll=true): do NOT pop the roll out until pPage >= 0.82!
        // - Turning Ch 02 -> Ch 01 (fromHasRoll=true, toHasRoll=false): keep the roll visible until pPage <= 0.25!
        if (fromHasRoll !== undefined && toHasRoll !== undefined && wrapEl) {
            if (!fromHasRoll && toHasRoll) {
                const show = pPage >= 0.82 ? Math.min(1, (pPage - 0.82) / 0.18) : 0;
                wrapEl.style.opacity = show.toFixed(3);
                if (rollShadowEl) rollShadowEl.style.opacity = show.toFixed(3);
            } else if (fromHasRoll && !toHasRoll) {
                const show = pPage <= 0.2 ? 0 : Math.min(1, (pPage - 0.2) / 0.35);
                wrapEl.style.opacity = show.toFixed(3);
                if (tempTopRoll) tempTopRoll.style.opacity = show.toFixed(3);
            }
        }
    };

    const cleanup = registerTurnCleanup(() => {
        turnLayer.innerHTML = '';
        if (wrapEl) wrapEl.style.opacity = prevWrapOpacity;
        if (rollShadowEl) rollShadowEl.style.opacity = prevShadowOpacity;
        tempTopRoll?.remove();
        hiddenBtns.forEach((btn) => {
            btn.style.visibility = '';
        });
    });

    const session: CurlSession = {
        W,
        H,
        cx: W / 2,
        cy: H,
        update: (rawX: number, rawY: number, anchorX = W / 2) => {
            const dy = Math.max(0, H - rawY);
            const p = Math.max(0, Math.min(1, dy / (H * 1.95)));
            setProgress(p, Number.isFinite(rawX) ? rawX : anchorX);
        },
        cleanup,
    };

    return { W, H, setProgress, cleanup, session };
}

/**
 * Syncs the continuous crimson silk bookmark ribbon position & z-index across 0°..180° PC cover swing.
 * @param spRibbon - Inner spine ribbon element.
 * @param tailVis - Optional closed ribbon tail element.
 * @param tipEl - Optional hover tooltip badge.
 * @param isFront - True when swinging Front Cover, false for Back Cover.
 * @param isBm - True when the target chapter has the bookmark ribbon laid in its crease.
 * @param absDeg - Current cover opening angle in degrees [0..180].
 */
export function syncPcCoverRibbon(
    spRibbon: HTMLElement | null,
    tailVis: HTMLElement | null,
    tipEl: HTMLElement | null,
    isFront: boolean,
    isBm: boolean,
    absDeg: number,
): void {
    if (tipEl) tipEl.style.opacity = absDeg > 6 ? '0' : '';
    if (!spRibbon) return;
    spRibbon.className = `${isBm ? 'spine-ribbon-laid' : 'spine-ribbon-pull'} silk-ribbon-fabric pointer-events-none`;
    if (isBm) {
        spRibbon.style.bottom = '-22px';
        const u = Math.max(0, Math.min(1, absDeg / 180));
        const s = u * u * (3 - 2 * u);
        const offsetPx = 34 * (1 - s);
        spRibbon.style.left = isFront ? `${offsetPx.toFixed(2)}px` : 'auto';
        spRibbon.style.right = isFront ? 'auto' : `${offsetPx.toFixed(2)}px`;
        if (absDeg <= 90) {
            spRibbon.style.top = 'calc(100% - 4px)';
            spRibbon.style.zIndex = '4';
            spRibbon.style.transform = 'none';
        } else {
            const centerShift = Math.max(0, (u - 0.5) / 0.5);
            const xPct = isFront ? -50 * centerShift : 50 * centerShift;
            spRibbon.style.top = '14px';
            spRibbon.style.zIndex = '22';
            spRibbon.style.transform = `translateX(${xPct.toFixed(2)}%)`;
        }
        spRibbon.style.opacity = '1';
        if (tailVis) tailVis.style.opacity = '0';
    } else {
        spRibbon.style.top = '14px';
        spRibbon.style.bottom = '';
        spRibbon.style.left = isFront ? '0' : 'auto';
        spRibbon.style.right = isFront ? 'auto' : '0';
        spRibbon.style.transform = `translate3d(${isFront ? '-50%' : '50%'}, 0, 2.5px)`;
        spRibbon.style.opacity = absDeg < 158 ? '0' : Math.min(1, (absDeg - 158) / 18).toFixed(3);
        if (tailVis) {
            const retract = Math.max(0, Math.min(1, absDeg / 65));
            tailVis.style.opacity = (1 - retract).toFixed(3);
            tailVis.style.bottom = `${(-22 + retract * 20).toFixed(1)}px`;
        }
    }
}

/**
 * Mounts a solid 18px-thick concentric rounded 3D spiral notebook rig for smooth 0°..±180° left/right pad flips.
 * @param rigEl - .pad-3d-rig overlay container.
 * @param frontHtml - Snapshot of current side assembly.
 * @param backHtml - Snapshot of destination side assembly.
 * @param bothHaveRoll - Whether both faces currently have a top rolled paper cylinder.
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
 * Updates the 3D rotation angle of #pad-3d-flipper while hiding XY slices edge-on (86°..94°) for a whisker-free spine.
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
 * Animates opening or closing the PC 3D spine-locked hardcover (0° <-> ±180°).
 * @param opts - Flipper board element, ribbon elements, direction, bookmark flag, and completion callback.
 */
export function animatePcCoverSwing(opts: {
    boardEl: HTMLElement | null;
    spRibbonEl: HTMLElement | null;
    tailVisEl: HTMLElement | null;
    tipEl?: HTMLElement | null;
    isFront: boolean;
    opening: boolean;
    isBm: boolean;
    startDeg?: number;
    checkToken: () => boolean;
    onDone: () => void;
}): void {
    const { boardEl, spRibbonEl, tailVisEl, tipEl = null, isFront, opening, isBm, checkToken, onDone } = opts;
    if (!boardEl || prefersReducedMotion()) {
        onDone();
        return;
    }
    const openDeg = isFront ? -180 : 180;
    const fromDeg = opts.startDeg ?? (opening ? 0 : openDeg);
    const toDeg = opening ? openDeg : 0;
    const rem = Math.max(0.18, Math.abs(toDeg - fromDeg) / 180);
    animateScalar(
        fromDeg,
        toDeg,
        Math.round(440 * rem),
        checkToken,
        (deg) => {
            boardEl.style.transform = `rotateY(${deg.toFixed(2)}deg)`;
            syncPcCoverRibbon(spRibbonEl, tailVisEl, tipEl, isFront, isBm, Math.abs(deg));
        },
        onDone,
        onDone,
    );
}

/**
 * Animates the Tablet & Phone 3D top-spiral hinged Front Cover (rotateX 0° <-> 94°).
 * @param opts - Turn layer, cover HTML, opening direction, start progress, token check, and completion callback.
 */
export function animatePadFrontCoverHinge(opts: {
    turnLayer: HTMLElement | null;
    coverHtml: string;
    opening: boolean;
    pageHtml?: string; // page that the cover comes down on
    startProgress?: number;
    checkToken: () => boolean;
    onDone: () => void;
}): void {
    const { turnLayer, coverHtml, opening, pageHtml, checkToken, onDone } = opts;
    flushActiveTurnCleanup();
    if (!turnLayer || prefersReducedMotion()) {
        onDone();
        return;
    }
    turnLayer.innerHTML = '';
    turnLayer.style.zIndex = '32';
    const spiralBar = turnLayer.closest('.book-cover')?.querySelector<HTMLElement>('.spiral-bar');
    if (spiralBar) spiralBar.style.zIndex = '36';

    const castShadow = document.createElement('div');
    castShadow.className = 'pad-cover-cast-shadow';
    const stageEl = document.createElement('div');
    stageEl.className = 'pad-cover-hinge-stage rounded-t-xl rounded-b-lg sm:rounded-t-2xl sm:rounded-b-xl';
    const boardEl = document.createElement('div');
    boardEl.className = 'pad-cover-hinge-board';
    boardEl.style.borderRadius = 'inherit';
    boardEl.innerHTML = `
        <div class="pad-cover-hinge-front">${stripSnapshotIds(coverHtml)}</div>
        <div class="pad-cover-hinge-back"></div>
        <div class="pad-cover-hinge-lip"></div>
    `;
    stageEl.appendChild(boardEl);
    if (pageHtml !== undefined) {
        const pageEl = document.createElement('div');
        pageEl.className = `curl-front-sheet paper-sheet-single flex flex-col overflow-hidden rounded-t-xl rounded-b-md sm:rounded-t-2xl ${padPageCls()}`;
        pageEl.innerHTML = pageHtml;
        turnLayer.appendChild(pageEl);
    }
    turnLayer.appendChild(castShadow);
    turnLayer.appendChild(stageEl);
    scrollCopies(turnLayer);

    const finishHinge = registerTurnCleanup(() => {
        turnLayer.innerHTML = '';
        turnLayer.style.zIndex = '';
        if (spiralBar) spiralBar.style.zIndex = '';
        onDone();
    });

    const fromP = opts.startProgress ?? (opening ? 0 : 1);
    const toP = opening ? 1 : 0;
    const rem = Math.max(0.2, Math.abs(toP - fromP));
    animateScalar(
        fromP,
        toP,
        Math.round(420 * rem),
        checkToken,
        (p) => {
            const clamped = Math.max(0, Math.min(1, p));
            const deg = clamped * 94;
            boardEl.style.transform = `rotateX(${deg.toFixed(2)}deg)`;
            boardEl.style.opacity = deg > 84 ? ((94 - deg) / 10).toFixed(3) : '1';
            castShadow.style.opacity = Math.max(0, (1 - clamped) * 0.85).toFixed(3);
        },
        finishHinge,
        finishHinge,
    );
}

/**
 * Orchestrates opening from Closed Front/Back Cover across PC (3D spine swing) and Pad (3D top-spiral hinge).
 * @param opts - Refs, viewport mode, cover state, bookmark match, token factory, and synchronous navigation callback.
 */
export function runCoverOpenAnimation(opts: {
    isPc: boolean;
    coverState: 'front' | 'back' | 'open';
    isBm: boolean;
    resolvedIdx: number;
    startDeg?: number;
    stageEl: HTMLElement | null;
    closedBoardEl: HTMLElement | null;
    closedSpRibbonEl: HTMLElement | null;
    closedTailVisEl: HTMLElement | null;
    turnLayerEl: HTMLElement | null;
    chapters: ChapterMeta[];
    nextToken: () => () => boolean;
    navigateSync: (idx: number) => void;
}): void {
    const {
        isPc,
        coverState,
        chapters,
        isBm,
        resolvedIdx,
        startDeg,
        stageEl,
        closedBoardEl,
        closedSpRibbonEl,
        closedTailVisEl,
        turnLayerEl,
        nextToken,
        navigateSync,
    } = opts;
    const checkTok = nextToken();
    if (isPc && closedBoardEl && !prefersReducedMotion()) {
        const tipEl = stageEl?.querySelector<HTMLElement>('.closed-ribbon-tip') ?? null;
        const finishPcCover = registerTurnCleanup(() => navigateSync(resolvedIdx));
        animatePcCoverSwing({
            boardEl: closedBoardEl,
            spRibbonEl: closedSpRibbonEl,
            tailVisEl: closedTailVisEl,
            tipEl,
            isFront: coverState === 'front',
            opening: true,
            isBm,
            startDeg,
            checkToken: checkTok,
            onDone: finishPcCover,
        });
        return;
    }
    if (!isPc && coverState === 'front' && !prefersReducedMotion()) {
        const coverEl = stageEl?.querySelector('[data-test="closed-cover-front"]');
        const coverHtml = coverEl ? coverEl.outerHTML : '';
        navigateSync(resolvedIdx);
        const postTurnLayer = stageEl?.querySelector<HTMLElement>('.curl-layer') ?? turnLayerEl;
        animatePadFrontCoverHinge({
            turnLayer: postTurnLayer,
            coverHtml,
            opening: true,
            checkToken: checkTok,
            onDone: () => {},
        });
        return;
    }
    navigateSync(resolvedIdx);
    if (!isPc && coverState === 'back' && !prefersReducedMotion()) {
        rollPadPage({ stageEl, activeIdx: resolvedIdx, chapters, forward: false, checkToken: checkTok });
    }
}

/**
 * Rolls one page of the pad over its top edge, to the inside of the back cover or from there.
 * @param opts - Stage, the page's chapter, its picture when it is no longer shown, direction and token check.
 */
function rollPadPage(opts: {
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
        onDone: () => {
            coverEl.style.opacity = '';
        },
    });
}

/**
 * Orchestrates single-step or multi-page riffle chapter-to-chapter paper-curl animation across PC and Spiral Pad.
 * @param opts - Refs, viewport/side flags, chapter indices, chapter metadata, token factory, and navigation callback.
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

/**
 * Creates a smooth spine-locked 3D hardcover closing stage over the real desk (matching the approved preview 1:1).
 * Hides the open book spread underneath so ZERO dangling opposite page sticks out past the closing cover!
 * Progress 0 = wide open (±180°), Progress 1 = fully shut (0°).
 * @param opts - Book shell, which cover is closing, active profile/theme labels, and current chapter index.
 * @returns Close session controller with `update(progress)` and `cleanup()`.
 */
export function createPcCloseCoverSession(opts: {
    paperShellEl: HTMLElement;
    which: 'front' | 'back';
    profileName: string;
    profileIcon: string;
    themeLabel: string;
    themeIcon: string;
    activeIdx?: number;
    isBm?: boolean;
    chapters?: ChapterMeta[];
}): { update: (progress: number) => void; cleanup: () => void } {
    const {
        paperShellEl,
        which,
        profileName,
        profileIcon,
        themeLabel,
        themeIcon,
        activeIdx = 0,
        isBm = false,
        chapters = [],
    } = opts;
    flushActiveTurnCleanup();
    const coverEl = paperShellEl.closest<HTMLElement>('.book-cover') ?? paperShellEl;
    const frameEl = coverEl.parentElement ?? coverEl;
    const isFront = which === 'front';
    const openDeg = isFront ? -180 : 180;
    const leftHtml = takePage(paperShellEl.querySelector<HTMLElement>('#pc-left'));
    const rightHtml = takePage(paperShellEl.querySelector<HTMLElement>('#pc-right'));
    const total = Math.max(1, chapters.length || 5);
    const underSide: 'left' | 'right' = isFront ? 'right' : 'left';
    const swingSide: 'left' | 'right' = isFront ? 'left' : 'right';

    const buildTabsHtml = (side: 'left' | 'right') => {
        if (!chapters.length) return '';
        const isLeft = side === 'left';
        return `
            <nav class="diary-tabs-col ${isLeft ? 'diary-tabs-col-left' : 'diary-tabs-col-right'}" aria-hidden="true">
                ${chapters
                    .map((ch, idx) => {
                        const visible = isLeft ? idx < activeIdx : idx >= activeIdx;
                        const isActive = !isLeft && idx === activeIdx;
                        const isTopLeft = isLeft && idx === activeIdx - 1;
                        const topPx = 16 + idx * 105;
                        const zIdx = isLeft ? idx + 1 : chapters.length - idx;
                        return `<span class="side-bookmark ${isLeft ? 'side-bookmark-left' : 'side-bookmark-right'} ${isActive ? 'active' : ''} ${isTopLeft ? 'is-top-left' : ''} ${visible ? '' : 'is-hidden-slot'}" style="--tab-ink: ${ch.tabVar}; top: ${topPx}px; z-index: ${zIdx};"><span class="tab-icon">${ch.icon}</span><span>${ch.label}</span></span>`;
                    })
                    .join('')}
            </nav>
        `;
    };

    // Hide the live open book so the swinging half sits over empty desk space (identical to preview)!
    const prevVisibility = coverEl.style.visibility;
    coverEl.style.visibility = 'hidden';

    const stage = document.createElement('div');
    stage.className = `closed-book-stage pc-close-stage ${isFront ? 'closed-book-stage-front' : 'closed-book-stage-back'}`;
    stage.innerHTML = `
        <div class="closed-book-wrap">
            <div class="relative flex min-w-0 flex-1" style="perspective: 2200px; perspective-origin: ${isFront ? '0% 50%' : '100% 50%'};">
                <div class="closed-paper-block ${isFront ? 'closed-paper-block-right' : 'closed-paper-block-left'}" aria-hidden="true"></div>
                <div class="pc-close-ribbon ${isBm ? 'spine-ribbon-laid' : 'spine-ribbon-pull'} silk-ribbon-fabric pointer-events-none" aria-hidden="true"></div>
                <div class="closed-under-shell ${isFront ? 'closed-under-shell-front' : 'closed-under-shell-back'}">
                    <div class="relative h-full w-full">
                        <div class="flex h-full w-full flex-col overflow-hidden p-5 xl:p-6 ${isFront ? 'paper-sheet-right rounded-r-lg' : 'paper-sheet-left rounded-l-lg'}" style="box-shadow: ${pcHalfPageStackShadow(underSide, activeIdx, total)};">
                            ${isFront ? rightHtml : leftHtml}
                        </div>
                        ${buildTabsHtml(underSide)}
                    </div>
                </div>
                <div class="closed-cover-flipper ${isFront ? 'closed-cover-flipper-front' : 'closed-cover-flipper-back'}" style="transform: rotateY(${openDeg}deg);">
                    <div class="closed-cover-edge ${isFront ? 'closed-cover-edge-right' : 'closed-cover-edge-left'}" aria-hidden="true"></div>
                    <div class="closed-face-front">
                        <div class="closed-cover-board ${isFront ? 'closed-cover-front' : 'closed-cover-back'}">
                            ${
                                isFront
                                    ? `
                                <div class="cover-spine-ridge cover-spine-ridge-left" aria-hidden="true"></div>
                                <div class="relative z-10 flex items-center justify-between gap-2">
                                    <span class="font-mono text-[11px] font-semibold uppercase tracking-[0.22em]" style="color: var(--cover-emboss-muted)">Est. 2026 · Hardcover</span>
                                    <span class="cover-action-btn !px-3 !py-1 !text-xs">${themeIcon} ${themeLabel}</span>
                                </div>
                                <div class="cover-emboss-frame relative z-10 my-auto text-center">
                                    <div class="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border font-serif text-2xl font-bold shadow-inner" style="border-color: var(--cover-stitch); background: rgba(255,255,255,0.08); color: var(--cover-emboss)">D</div>
                                    <h2 class="font-serif text-4xl font-bold tracking-tight" style="color: var(--cover-emboss)">Daybook</h2>
                                    <p class="mt-2 font-mono text-xs uppercase tracking-[0.24em]" style="color: var(--cover-emboss-muted)">Ledger · Schedule · Sticky Notes</p>
                                    <div class="mx-auto my-6 h-px w-24" style="background: var(--cover-stitch)"></div>
                                    <div class="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold" style="border-color: var(--cover-stitch); background: rgba(0,0,0,0.14); color: var(--cover-emboss)">
                                        <span data-profile="icon"></span><span data-profile="name"></span>
                                    </div>
                                    <div class="mt-7">
                                        <span class="cover-action-btn"><span>Open Journal</span><span>→</span></span>
                                    </div>
                                </div>
                                <div class="relative z-10 flex items-center justify-between font-mono text-[11px]" style="color: var(--cover-emboss-muted)">
                                    <span>5 Chapters · 10 Pages</span>
                                    <span>Drag right edge or click cover</span>
                                </div>
                            `
                                    : `
                                <div class="cover-spine-ridge cover-spine-ridge-right" aria-hidden="true"></div>
                                <div class="relative z-10 flex items-center justify-between gap-2">
                                    <span class="cover-action-btn !px-3 !py-1 !text-xs">${themeIcon} ${themeLabel}</span>
                                    <span class="font-mono text-[11px] font-semibold uppercase tracking-[0.22em]" style="color: var(--cover-emboss-muted)">Back Cover</span>
                                </div>
                                <div class="cover-emboss-frame relative z-10 my-auto text-center">
                                    <div class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border font-serif text-xl font-bold" style="border-color: var(--cover-stitch); background: rgba(255,255,255,0.06); color: var(--cover-emboss)">D</div>
                                    <p class="font-serif text-2xl font-bold tracking-tight" style="color: var(--cover-emboss)" data-profile="name"></p>
                                    <p class="mt-1.5 font-mono text-xs uppercase tracking-[0.2em]" style="color: var(--cover-emboss-muted)">End of Chapters · 2026</p>
                                    <div class="mt-7">
                                        <span class="cover-action-btn"><span>←</span><span>Reopen Journal</span></span>
                                    </div>
                                </div>
                                <div class="relative z-10 flex items-center justify-between font-mono text-[11px]" style="color: var(--cover-emboss-muted)">
                                    <span>Drag left edge or click cover</span>
                                    <span>Daybook Edition</span>
                                </div>
                            `
                            }
                        </div>
                    </div>
                    <div class="closed-face-back-shell ${isFront ? 'closed-face-back-shell-front' : 'closed-face-back-shell-back'}">
                        <div class="relative h-full w-full">
                            <div class="flex h-full w-full flex-col overflow-hidden p-5 xl:p-6 ${isFront ? 'paper-sheet-left rounded-l-lg' : 'paper-sheet-right rounded-r-lg'}" style="box-shadow: ${pcHalfPageStackShadow(swingSide, activeIdx, total)};">
                                ${isFront ? leftHtml : rightHtml}
                            </div>
                            ${buildTabsHtml(swingSide)}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;

    stage.querySelectorAll<HTMLElement>('[data-profile]').forEach((element) => {
        element.textContent = element.dataset.profile === 'icon' ? profileIcon : profileName;
    });
    stage.inert = true;
    stage.ariaHidden = 'true';
    frameEl.style.position = 'relative';
    frameEl.appendChild(stage);
    scrollCopies(stage);
    const flap = stage.querySelector<HTMLElement>('.closed-cover-flipper')!;
    const ribbonEl = stage.querySelector<HTMLElement>('.pc-close-ribbon');

    const update = (rawP: number) => {
        const p = Math.max(0, Math.min(1, rawP));
        const deg = openDeg * (1 - p);
        flap.style.transform = `rotateY(${deg.toFixed(2)}deg)`;
        syncPcCoverRibbon(ribbonEl, null, null, isFront, isBm, Math.abs(deg));
    };

    const cleanup = registerTurnCleanup(() => {
        stage.remove();
        coverEl.style.visibility = prevVisibility;
    });

    update(0);
    return { update, cleanup };
}

/**
 * Animates closing the open PC spread to Front or Back hardcover in 3D.
 * @param opts - Shell, target cover, profile/theme labels, token factory, and state commit callback.
 */
export function runCoverCloseAnimation(opts: {
    paperShellEl: HTMLElement | null;
    which: 'front' | 'back';
    profileName: string;
    profileIcon: string;
    themeLabel: string;
    themeIcon: string;
    activeIdx?: number;
    isBm?: boolean;
    chapters?: ChapterMeta[];
    startProgress?: number;
    nextToken: () => () => boolean;
    commitClose: () => void;
}): void {
    const {
        paperShellEl,
        which,
        profileName,
        profileIcon,
        themeLabel,
        themeIcon,
        activeIdx,
        isBm,
        chapters,
        startProgress = 0,
        nextToken,
        commitClose,
    } = opts;
    if (!paperShellEl || prefersReducedMotion()) {
        commitClose();
        return;
    }
    const checkTok = nextToken();
    const sess = createPcCloseCoverSession({
        paperShellEl,
        which,
        profileName,
        profileIcon,
        themeLabel,
        themeIcon,
        activeIdx,
        isBm,
        chapters,
    });
    const rem = Math.max(0.18, 1 - startProgress);
    animateScalar(
        startProgress,
        1,
        Math.round(440 * rem),
        checkTok,
        (p) => sess.update(p),
        () => {
            // The book is put back first, since a button of a hidden book cannot take the focus.
            sess.cleanup();
            commitClose();
        },
        () => sess.cleanup(),
    );
}

/**
 * Gets the pad ready to be turned over, with a picture of this side in front and of the other side at the back.
 * @param stageEl - Stage element.
 * @param bothHaveRoll - Whether both sides have a rolled page at the top.
 * @param showOtherSide - Shows the other side, so that its picture can be taken.
 * @returns Turns the pad to an angle, and ends with the live side that shows by then. Nothing when there is no pad.
 */
function createPadFlip(stageEl: HTMLElement | null, bothHaveRoll: boolean, showOtherSide: () => void) {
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
 * @param opts - Stage element, direction, whether both faces have a top roll, token factory, and the change of side.
 */
export function runPadFlipAnimation(opts: {
    stageEl: HTMLElement | null;
    dir: number;
    bothHaveRoll: boolean;
    nextToken: () => () => boolean;
    applyState: () => void;
}): void {
    const { stageEl, dir, bothHaveRoll, nextToken, applyState } = opts;
    const checkTok = nextToken();
    const flip = prefersReducedMotion() ? null : createPadFlip(stageEl, bothHaveRoll, applyState);
    if (!flip) {
        applyState();
        return;
    }
    animateScalar(0, dir >= 0 ? 180 : -180, 460, checkTok, flip.update, flip.end, flip.end);
}

/** What the book can be told to do. */
export type BookMoves = {
    nextToken: () => () => boolean;
    navigateSync: (idx: number) => void;
    onShowChapter: (idx: number) => void; // while a page is held, so without a new address
    onOpenCover: (targetIdx?: number, startDeg?: number) => void;
    onCoverState: (state: 'front' | 'open' | 'back') => void;
    onCloseCover: (which: 'front' | 'back') => void;
    onTurnPadOver: () => void;
    onToggleBookmark: (next: number | null) => void;
};

/**
 * Binds pointer drag gestures for closed/open covers, chapter tabs, page corners/edges, silk bookmark ribbon, and 3D pad flips.
 * @param opts - Container refs, current state, chapter metadata, and state-transition callbacks.
 * @returns Cleanup function removing pointerdown listeners.
 */
export function bindInteractiveBookGestures(opts: {
    book: { current: BookMoves }; // read at the moment of a drag, so it is always the latest
    stageEl: HTMLElement | null;
    paperShellEl: HTMLElement | null;
    turnLayerEl: HTMLElement | null;
    navEl: HTMLElement | null;
    closedBoardEl: HTMLElement | null;
    closedSpRibbonEl: HTMLElement | null;
    closedTailVisEl: HTMLElement | null;
    isPc: boolean;
    coverState: 'front' | 'open' | 'back';
    padSide: 'front' | 'back';
    activeIdx: number;
    padTurnedCount: number;
    bookmarkedIdx: number | null;
    chapters: ChapterMeta[];
    profileName?: string;
    profileIcon?: string;
    themeLabel?: string;
    themeIcon?: string;
}): () => void {
    const {
        stageEl,
        paperShellEl,
        turnLayerEl,
        navEl,
        closedBoardEl,
        closedSpRibbonEl,
        closedTailVisEl,
        isPc,
        coverState,
        padSide,
        activeIdx,
        padTurnedCount,
        bookmarkedIdx,
        chapters,
        book,
        profileName = 'Personal Journal',
        profileIcon = '📔',
        themeLabel = 'Forest',
        themeIcon = '🌿',
    } = opts;
    if (!stageEl) return () => {};

    const cleanups: (() => void)[] = [];
    const listen = (el: Element | null, handler: (ev: PointerEvent) => void) => {
        if (!el) return;
        const fn = (ev: Event) => handler(ev as PointerEvent);
        el.addEventListener('pointerdown', fn);
        cleanups.push(() => el.removeEventListener('pointerdown', fn));
    };

    const suppressNextClick = () => {
        const swallow = (ev: Event) => {
            ev.preventDefault();
            ev.stopPropagation();
        };
        window.addEventListener('click', swallow, { capture: true, once: true });
        setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 260);
    };

    // 1. PC Closed Hardcover interactive drag (board, edge, peeking tabs, and silk ribbon tail)
    if (isPc && coverState !== 'open' && closedBoardEl) {
        const isFront = coverState === 'front';
        const tipEl = stageEl.querySelector<HTMLElement>('.closed-ribbon-tip');
        const attachClosedDrag = (el: HTMLElement, targetTab?: number) => {
            listen(el, (startEv) => {
                if (startEv.button !== 0 || prefersReducedMotion()) return;
                if (
                    (startEv.target as HTMLElement | null)?.closest(
                        '[data-test="theme-toggle"], [data-test="closed-ribbon"]',
                    )
                )
                    return;
                startEv.preventDefault();
                const pid = startEv.pointerId;
                const startX = startEv.clientX;
                const box = closedBoardEl.getBoundingClientRect();
                const stageBox = stageEl.getBoundingClientRect();
                let moved = false;
                let captured = false;
                let curDeg = 0;
                let lastX = startX;
                let lastTime = performance.now();
                let vx = 0;
                let released = false;
                const resolvedIdx = targetTab ?? (isFront ? 0 : chapters.length - 1);

                const onMove = (ev: PointerEvent) => {
                    if (released) return;
                    if (
                        moved &&
                        (ev.clientX < stageBox.left - 32 ||
                            ev.clientX > stageBox.right + 32 ||
                            ev.clientY < box.top - 32 ||
                            ev.clientY > box.bottom + 32)
                    ) {
                        onUp();
                        return;
                    }
                    const dx = ev.clientX - startX;
                    if (!moved && Math.abs(dx) > 5) {
                        moved = true;
                        flushActiveTurnCleanup();
                        try {
                            stageEl.setPointerCapture(pid);
                            captured = true;
                        } catch {
                            /* ignore */
                        }
                    }
                    if (!moved) return;
                    const now = performance.now();
                    const dt = Math.max(1, now - lastTime);
                    vx = (ev.clientX - lastX) / dt;
                    lastX = ev.clientX;
                    lastTime = now;
                    const frac = isFront
                        ? Math.max(0, Math.min(1, -dx / (box.width * 0.85)))
                        : Math.max(0, Math.min(1, dx / (box.width * 0.85)));
                    curDeg = isFront ? -frac * 180 : frac * 180;
                    closedBoardEl.style.transform = `rotateY(${curDeg.toFixed(2)}deg)`;
                    syncPcCoverRibbon(
                        closedSpRibbonEl,
                        closedTailVisEl,
                        tipEl,
                        isFront,
                        bookmarkedIdx === resolvedIdx,
                        Math.abs(curDeg),
                    );
                };

                const onUp = () => {
                    if (released) return;
                    released = true;
                    if (captured) {
                        try {
                            stageEl.releasePointerCapture(pid);
                        } catch {
                            /* ignore */
                        }
                    }
                    window.removeEventListener('pointermove', onMove);
                    window.removeEventListener('pointerup', onUp);
                    window.removeEventListener('pointercancel', onUp);
                    if (!moved) return;
                    suppressNextClick();
                    const flickOpen = isFront ? -vx > 0.25 : vx > 0.25;
                    if (Math.abs(curDeg) > 26 || flickOpen) {
                        book.current.onOpenCover(resolvedIdx, curDeg);
                    } else {
                        const checkTok = book.current.nextToken();
                        animateScalar(
                            curDeg,
                            0,
                            260,
                            checkTok,
                            (d) => {
                                closedBoardEl.style.transform = `rotateY(${d.toFixed(2)}deg)`;
                                syncPcCoverRibbon(
                                    closedSpRibbonEl,
                                    closedTailVisEl,
                                    tipEl,
                                    isFront,
                                    bookmarkedIdx === resolvedIdx,
                                    Math.abs(d),
                                );
                            },
                            () => {
                                closedBoardEl.style.transform = '';
                                syncPcCoverRibbon(
                                    closedSpRibbonEl,
                                    closedTailVisEl,
                                    tipEl,
                                    isFront,
                                    bookmarkedIdx === resolvedIdx,
                                    0,
                                );
                            },
                        );
                    }
                };
                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
                window.addEventListener('pointercancel', onUp);
            });
        };

        attachClosedDrag(closedBoardEl);
        stageEl.querySelectorAll<HTMLElement>('[data-tab-side]').forEach((tabBtn) => {
            attachClosedDrag(tabBtn, Number(tabBtn.dataset.tab));
        });

        const ribbonHit = stageEl.querySelector<HTMLElement>('[data-test="closed-ribbon"]');
        const ribbonVis = closedTailVisEl ?? closedSpRibbonEl;
        if (ribbonHit && bookmarkedIdx !== null) {
            listen(ribbonHit, (startEv) => {
                if (startEv.button !== 0 || prefersReducedMotion()) return;
                startEv.preventDefault();
                const startX = startEv.clientX;
                const startY = startEv.clientY;
                let moved = false;
                let released = false;

                const onMove = (ev: PointerEvent) => {
                    if (released) return;
                    const pullDist = Math.hypot(ev.clientX - startX, Math.max(0, ev.clientY - startY));
                    if (!moved && pullDist > 4) moved = true;
                    if (!moved || !ribbonVis) return;
                    const stretch = Math.min(26, pullDist * 0.6);
                    ribbonVis.style.transition = 'none';
                    ribbonVis.style.bottom = `${-22 - stretch}px`;
                };

                const onUp = () => {
                    if (released) return;
                    released = true;
                    window.removeEventListener('pointermove', onMove);
                    window.removeEventListener('pointerup', onUp);
                    window.removeEventListener('pointercancel', onUp);
                    if (ribbonVis) {
                        ribbonVis.style.transition = '';
                        ribbonVis.style.bottom = '';
                    }
                    if (!moved) return;
                    suppressNextClick();
                    book.current.onOpenCover(bookmarkedIdx);
                };
                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
                window.addEventListener('pointercancel', onUp);
            });
        }
    }

    // 1b. PC Open-Book outer leather close strips (smooth interactive 3D cover close following cursor!)
    if (isPc && coverState === 'open' && paperShellEl) {
        stageEl.querySelectorAll<HTMLElement>('[data-cover-close]').forEach((strip) => {
            const which = strip.dataset.coverClose === 'back' ? 'back' : 'front';
            listen(strip, (startEv) => {
                if (startEv.button !== 0 || prefersReducedMotion()) return;
                startEv.preventDefault();
                const pid = startEv.pointerId;
                const startX = startEv.clientX;
                const box = paperShellEl.getBoundingClientRect();
                let moved = false;
                let captured = false;
                let progress = 0;
                let closeSess: { update: (p: number) => void; cleanup: () => void } | null = null;
                let checkTok: () => boolean = () => false;
                let released = false;

                const onMove = (ev: PointerEvent) => {
                    if (released) return;
                    const dx = ev.clientX - startX;
                    if (!moved && Math.abs(dx) > 5) {
                        moved = true;
                        try {
                            stageEl.setPointerCapture(pid);
                            captured = true;
                        } catch {
                            /* ignore */
                        }
                        checkTok = book.current.nextToken();
                        closeSess = createPcCloseCoverSession({
                            paperShellEl,
                            which,
                            profileName,
                            profileIcon,
                            themeLabel,
                            themeIcon,
                            activeIdx,
                            isBm: bookmarkedIdx === activeIdx,
                            chapters,
                        });
                    }
                    if (!moved || !closeSess) return;
                    const raw = which === 'front' ? dx / (box.width * 0.45) : -dx / (box.width * 0.45);
                    progress = Math.max(0, Math.min(1, raw));
                    closeSess.update(progress);
                };

                const onUp = () => {
                    if (released) return;
                    released = true;
                    if (captured) {
                        try {
                            stageEl.releasePointerCapture(pid);
                        } catch {
                            /* ignore */
                        }
                    }
                    window.removeEventListener('pointermove', onMove);
                    window.removeEventListener('pointerup', onUp);
                    window.removeEventListener('pointercancel', onUp);
                    if (!moved || !closeSess) return;
                    suppressNextClick();
                    const activeClose = closeSess;
                    const commit = progress > 0.22;
                    animateScalar(
                        progress,
                        commit ? 1 : 0,
                        Math.round(320 * Math.max(0.2, commit ? 1 - progress : progress)),
                        checkTok,
                        (p) => activeClose.update(p),
                        () => {
                            if (commit) book.current.onCoverState(which);
                            activeClose.cleanup();
                        },
                        () => activeClose.cleanup(),
                    );
                };

                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
                window.addEventListener('pointercancel', onUp);
            });
        });
    }

    // 1c. Tablet & Phone Closed Front Cover interactive drag up to open
    if (!isPc && coverState === 'front') {
        const padFrontBoard = stageEl.querySelector<HTMLElement>('[data-test="closed-cover-front"]');
        if (padFrontBoard) {
            listen(padFrontBoard, (startEv) => {
                if (startEv.button !== 0 || prefersReducedMotion()) return;
                if ((startEv.target as HTMLElement | null)?.closest('[data-test="theme-toggle"]')) return;
                startEv.preventDefault();
                const startY = startEv.clientY;
                let moved = false;
                let released = false;

                const onMove = (ev: PointerEvent) => {
                    if (released) return;
                    const dy = startY - ev.clientY;
                    if (dy > 28 && !moved) {
                        moved = true;
                        suppressNextClick();
                        book.current.onOpenCover(0);
                        onUp();
                    }
                };

                const onUp = () => {
                    if (released) return;
                    released = true;
                    window.removeEventListener('pointermove', onMove);
                    window.removeEventListener('pointerup', onUp);
                    window.removeEventListener('pointercancel', onUp);
                };

                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
                window.addEventListener('pointercancel', onUp);
            });
        }
    }

    // 2. PC Open Spine Bookmark Ribbon pull/lift
    const spineRibbon = stageEl.querySelector<HTMLElement>('[data-test="spine-ribbon"]');
    if (isPc && coverState === 'open' && spineRibbon) {
        const isLaid = bookmarkedIdx === activeIdx;
        listen(spineRibbon, (startEv) => {
            if (startEv.button !== 0) return;
            const pid = startEv.pointerId;
            const startY = startEv.clientY;
            const shellH = paperShellEl?.getBoundingClientRect().height ?? 640;
            let moved = false;
            let captured = false;
            let lastDy = 0;
            let released = false;

            const onMove = (ev: PointerEvent) => {
                if (released) return;
                const dy = ev.clientY - startY;
                if (!moved && Math.abs(dy) > 5) {
                    moved = true;
                    try {
                        stageEl.setPointerCapture(pid);
                        captured = true;
                    } catch {
                        /* ignore */
                    }
                }
                if (!moved) return;
                lastDy = dy;
                spineRibbon.style.transition = 'none';
                if (!isLaid) {
                    spineRibbon.style.height = `${Math.max(36, Math.min(shellH + 34, 44 + Math.max(0, dy)))}px`;
                    spineRibbon.style.opacity = '1';
                } else {
                    spineRibbon.style.bottom = `${-36 + Math.max(0, Math.min(shellH, -dy))}px`;
                }
            };

            const onUp = () => {
                if (released) return;
                released = true;
                if (captured) {
                    try {
                        stageEl.releasePointerCapture(pid);
                    } catch {
                        /* ignore */
                    }
                }
                spineRibbon.style.transition = '';
                spineRibbon.style.height = '';
                spineRibbon.style.bottom = '';
                window.removeEventListener('pointermove', onMove);
                window.removeEventListener('pointerup', onUp);
                window.removeEventListener('pointercancel', onUp);
                if (!moved) return;
                suppressNextClick();
                if (!isLaid && lastDy > 55) book.current.onToggleBookmark(activeIdx);
                else if (isLaid && -lastDy > 75) book.current.onToggleBookmark(null);
            };
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
            window.addEventListener('pointercancel', onUp);
        });
    }

    // 3. Tablet & Phone left/right leather rim drag -> 18px 3D notebook flip!
    if (!isPc) {
        stageEl.querySelectorAll<HTMLElement>('[data-pad-side-drag]').forEach((strip) => {
            listen(strip, (startEv) => {
                if (startEv.button !== 0 || prefersReducedMotion()) return;
                const pid = startEv.pointerId;
                const dir = Number(strip.dataset.padSideDrag) || -1;
                const startX = startEv.clientX;
                const box = (stageEl.querySelector('#pad-3d-flipper') ?? stageEl).getBoundingClientRect();
                let flip: ReturnType<typeof createPadFlip> = null;
                let checkTok: () => boolean = () => false;
                let moved = false;
                let captured = false;
                let curDeg = 0;
                let released = false;

                const onMove = (ev: PointerEvent) => {
                    if (released) return;
                    const dx = ev.clientX - startX;
                    if (!moved && Math.abs(dx) > 6) {
                        moved = true;
                        try {
                            stageEl.setPointerCapture(pid);
                            captured = true;
                        } catch {
                            /* ignore */
                        }
                        checkTok = book.current.nextToken();
                        flip = createPadFlip(stageEl, padTurnedCount > 0 && padTurnedCount < chapters.length, () =>
                            book.current.onTurnPadOver(),
                        );
                    }
                    if (!moved) return;
                    const signed = dir > 0 ? Math.max(0, dx) : Math.max(0, -dx);
                    const frac = Math.min(1, signed / (box.width * 0.85));
                    curDeg = (dir > 0 ? 1 : -1) * frac * 180;
                    flip?.update(curDeg);
                };

                const onUp = () => {
                    if (released) return;
                    released = true;
                    if (captured) {
                        try {
                            stageEl.releasePointerCapture(pid);
                        } catch {
                            /* ignore */
                        }
                    }
                    window.removeEventListener('pointermove', onMove);
                    window.removeEventListener('pointerup', onUp);
                    window.removeEventListener('pointercancel', onUp);
                    if (!moved || !flip) return;
                    suppressNextClick();
                    const { update, end } = flip;
                    const commit = Math.abs(curDeg) > 36;
                    const toDeg = commit ? dir * 180 : 0;
                    const finish = registerTurnCleanup(() => {
                        if (!commit) book.current.onTurnPadOver();
                        end();
                    });
                    const left = Math.abs(toDeg - curDeg) / 180;
                    animateScalar(
                        curDeg,
                        toDeg,
                        Math.round(460 * Math.max(0.3, left)),
                        checkTok,
                        update,
                        finish,
                        finish,
                    );
                };
                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
                window.addEventListener('pointercancel', onUp);
            });
        });
    }

    // 4. Interactive Page & Tab Dragging (PC diagonal 2D fold + Pad unified sheet+tab roll)
    const attachPageOrTabDrag = (handle: HTMLElement, forward: boolean, targetIdx: number, isTabGrab: boolean) => {
        // The back of the pad holds only the pages that are turned.
        if (!isPc && padSide === 'back' && (targetIdx < 0 || targetIdx >= padTurnedCount)) return;
        listen(handle, (startEv) => {
            if (startEv.button !== 0 || prefersReducedMotion()) return;
            startEv.preventDefault();
            const pid = startEv.pointerId;
            const startX = startEv.clientX;
            const startY = startEv.clientY;
            let moved = false;
            let captured = false;
            let session: CurlSession | null = null;
            let closeSess: { update: (p: number) => void; cleanup: () => void } | null = null;
            let closeProgress = 0;
            const isClosingCover = isPc && coverState === 'open' && (targetIdx < 0 || targetIdx >= chapters.length);
            const closeTarget: 'front' | 'back' = targetIdx < 0 ? 'front' : 'back';
            let targetPt: [number, number] | null = null;
            let renderPt: [number, number] | null = null;
            let rafId = 0;
            let lastTime = performance.now();
            let vx = 0;
            let checkTok: () => boolean = () => false;
            let released = false;
            const origIdx = activeIdx;
            const isLastPadPage = !isPc && targetIdx >= chapters.length;
            let putScrollBack = () => {};
            // Shows the page that comes, or the one that was there, while nothing is decided.
            const show = (idx: number) => {
                if (isLastPadPage) book.current.onCoverState(idx === origIdx ? 'open' : 'back');
                else book.current.onShowChapter(idx);
            };

            if (!paperShellEl || !turnLayerEl) return;
            const box = paperShellEl.getBoundingClientRect();
            const coverBox = (stageEl.querySelector('.book-cover') ?? paperShellEl).getBoundingClientRect();
            const grabAnchorX = Math.max(0, Math.min(box.width, startX - box.left));
            const grabAnchorY = Math.max(0, Math.min(box.height, startY - box.top));
            const maxBottomBound = Math.max(coverBox.bottom + 36, startY + 32);
            const minTopBound = Math.min(coverBox.top - 48, startY - 48);

            const pumpDrag = () => {
                rafId = 0;
                if (!session || !targetPt || !renderPt || !checkTok()) return;
                renderPt[0] += (targetPt[0] - renderPt[0]) * 0.42;
                renderPt[1] += (targetPt[1] - renderPt[1]) * 0.42;
                session.update(renderPt[0], renderPt[1], grabAnchorX);
                if (Math.hypot(targetPt[0] - renderPt[0], targetPt[1] - renderPt[1]) > 0.4) {
                    rafId = requestAnimationFrame(pumpDrag);
                }
            };

            const onMove = (ev: PointerEvent) => {
                if (released) return;
                if (
                    moved &&
                    (ev.clientX < coverBox.left - 24 ||
                        ev.clientX > coverBox.right + 24 ||
                        ev.clientY < minTopBound ||
                        ev.clientY > maxBottomBound)
                ) {
                    onUp();
                    return;
                }
                const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
                if (!moved && dist > 6) {
                    moved = true;
                    try {
                        stageEl.setPointerCapture(pid);
                        captured = true;
                    } catch {
                        /* ignore */
                    }
                    if (coverState !== 'open') {
                        // The cover opens where a click opens it, and a tab at its own chapter.
                        book.current.onOpenCover(isTabGrab ? targetIdx : undefined);
                        onUp();
                        return;
                    }
                    if (!isPc && targetIdx < 0) {
                        suppressNextClick();
                        book.current.onCloseCover('front');
                        onUp();
                        return;
                    }
                    checkTok = book.current.nextToken();
                    if (!isClosingCover) putScrollBack = rememberScroll(paperShellEl);
                    if (isClosingCover) {
                        closeSess = createPcCloseCoverSession({
                            paperShellEl,
                            which: closeTarget,
                            profileName,
                            profileIcon,
                            themeLabel,
                            themeIcon,
                            activeIdx: origIdx,
                            isBm: bookmarkedIdx === origIdx,
                            chapters,
                        });
                        closeProgress = 0;
                    } else if (isPc) {
                        const pcLeft = paperShellEl.querySelector<HTMLElement>('#pc-left');
                        const pcRight = paperShellEl.querySelector<HTMLElement>('#pc-right');
                        const oldHalfHtml = takePage(forward ? pcRight : pcLeft);
                        const oldOppositeHalfHtml = takePage(forward ? pcLeft : pcRight);
                        show(targetIdx);
                        const newOppositeHalfHtml = takePage(
                            paperShellEl.querySelector<HTMLElement>(forward ? '#pc-left' : '#pc-right'),
                        );
                        session = createPcPaperCurlSession({
                            turnLayer: turnLayerEl,
                            shellEl: paperShellEl,
                            stageEl,
                            oldHalfHtml,
                            oldOppositeHalfHtml,
                            newOppositeHalfHtml,
                            forward,
                            fromIdx: origIdx,
                            toIdx: targetIdx,
                            chapters,
                            anchorY: grabAnchorY,
                            isTabGrab,
                        });
                        targetPt = [session.cx, session.cy];
                        renderPt = [session.cx, session.cy];
                    } else {
                        const padLive = paperShellEl.querySelector<HTMLElement>('#pad-live') ?? paperShellEl;
                        const outgoingHtml = takePage(padLive);
                        show(targetIdx);
                        const incomingHtml = takePage(
                            paperShellEl.querySelector<HTMLElement>('#pad-live') ?? paperShellEl,
                        );
                        const lo = Math.min(origIdx, targetIdx);
                        const hi = Math.max(origIdx, targetIdx);
                        const liftedIndices: number[] = [];
                        if (padSide === 'front') {
                            for (let k = lo; k < hi; k++) liftedIndices.push(k);
                        } else {
                            for (let k = lo + 1; k <= hi; k++) liftedIndices.push(k);
                        }
                        const padRoll = mountUnifiedPadSheetRoll({
                            turnLayer: turnLayerEl,
                            shellEl: paperShellEl,
                            navEl,
                            curlingHtml: forward ? outgoingHtml : incomingHtml,
                            liftedIndices,
                            topCurlingIdx: forward ? origIdx : targetIdx,
                            chapters,
                            fromHasRoll: padSide === 'back' ? origIdx < chapters.length - 1 : origIdx > 0,
                            toHasRoll: padSide === 'back' ? targetIdx < chapters.length - 1 : targetIdx > 0,
                        });
                        if (!forward) {
                            show(origIdx);
                            putScrollBack();
                        }
                        session = padRoll.session;
                        const init: [number, number] = forward
                            ? [grabAnchorX, box.height]
                            : [grabAnchorX, -box.height * 0.95];
                        targetPt = [...init];
                        renderPt = [...init];
                    }
                }
                if (isClosingCover && closeSess) {
                    const dx = ev.clientX - startX;
                    const raw = closeTarget === 'front' ? dx / (box.width * 0.45) : -dx / (box.width * 0.45);
                    closeProgress = Math.max(0, Math.min(1, raw));
                    closeSess.update(closeProgress);
                    return;
                }
                if (!moved || !session || !targetPt) return;

                let px: number;
                let py: number;
                if (isPc) {
                    if (isTabGrab) {
                        const pullX = forward ? Math.max(8, startX - ev.clientX) : Math.max(8, ev.clientX - startX);
                        px = forward ? box.width - pullX : pullX;
                        py = session.cy + (ev.clientY - startY) * 0.12;
                    } else {
                        px = ev.clientX - box.left;
                        py = Math.max(0, Math.min(box.height, ev.clientY - box.top));
                    }
                } else if (forward) {
                    const liftY = Math.max(0, startY - ev.clientY);
                    px = Math.max(0, Math.min(box.width, ev.clientX - box.left));
                    py = box.height - liftY * 2.05;
                } else {
                    const pullY = Math.max(0, ev.clientY - startY);
                    const frac = Math.min(1, pullY / (box.height * 0.92));
                    px = Math.max(0, Math.min(box.width, ev.clientX - box.left));
                    py = -box.height * 0.95 + frac * (box.height * 1.95);
                }
                const now = performance.now();
                const dt = Math.max(1, now - lastTime);
                if (targetPt) vx = (px - targetPt[0]) / dt;
                lastTime = now;
                targetPt = [px, py];
                if (!rafId) rafId = requestAnimationFrame(pumpDrag);
            };

            const onUp = () => {
                if (released) return;
                released = true;
                if (captured) {
                    try {
                        stageEl.releasePointerCapture(pid);
                    } catch {
                        /* ignore */
                    }
                }
                window.removeEventListener('pointermove', onMove);
                window.removeEventListener('pointerup', onUp);
                window.removeEventListener('pointercancel', onUp);
                if (rafId) {
                    cancelAnimationFrame(rafId);
                    rafId = 0;
                }
                if (isClosingCover && closeSess) {
                    suppressNextClick();
                    const activeClose = closeSess;
                    const commit = closeProgress > 0.22;
                    animateScalar(
                        closeProgress,
                        commit ? 1 : 0,
                        Math.round(320 * Math.max(0.2, commit ? 1 - closeProgress : closeProgress)),
                        checkTok,
                        (p) => activeClose.update(p),
                        () => {
                            if (commit) book.current.onCoverState(closeTarget);
                            activeClose.cleanup();
                        },
                        () => activeClose.cleanup(),
                    );
                    return;
                }
                if (!moved || !session || !renderPt) return;
                suppressNextClick();

                const { W, H, cx, cy } = session;
                const curPt = renderPt;
                let commit: boolean;
                let endPt: [number, number];
                let ctrlPt: [number, number];
                if (isPc) {
                    const progress = forward ? (W - curPt[0]) / W : curPt[0] / W;
                    const flick = forward ? -vx : vx;
                    commit = progress > 0.15 || flick > 0.25;
                    const destX = commit ? (forward ? 0 : W) : cx;
                    endPt = [destX, cy];
                    ctrlPt = [(curPt[0] + destX) / 2, (curPt[1] + cy) / 2];
                } else if (forward) {
                    const progress = Math.max(0, (H - curPt[1]) / (H * 1.95));
                    commit = progress > 0.2;
                    endPt = commit ? [W * 0.5, -H * 1.02] : [W * 0.5, H];
                    ctrlPt = [W * 0.5, (curPt[1] + endPt[1]) / 2];
                } else {
                    const progress = Math.max(0, (curPt[1] + H * 0.95) / (H * 1.95));
                    commit = progress > 0.2;
                    endPt = commit ? [W * 0.5, H] : [W * 0.5, -H * 1.02];
                    ctrlPt = [W * 0.5, (curPt[1] + endPt[1]) / 2];
                }
                const activeSess = session;
                // It also runs when something else starts before the page has settled.
                const settle = registerTurnCleanup(() => {
                    if (!commit) {
                        show(origIdx);
                        putScrollBack();
                    } else if (!isLastPadPage) {
                        book.current.navigateSync(targetIdx);
                    }
                    activeSess.cleanup();
                });
                animateCornerArc(
                    { ...activeSess, update: (x, y) => activeSess.update(x, y, grabAnchorX) },
                    curPt,
                    ctrlPt,
                    endPt,
                    360,
                    checkTok,
                    settle,
                    'out',
                );
            };

            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
            window.addEventListener('pointercancel', onUp);
        });
    };

    stageEl.querySelectorAll<HTMLElement>('[data-peel]').forEach((peel) => {
        const forward = peel.dataset.peel === 'next';
        const target =
            !isPc && padSide === 'back'
                ? forward
                    ? activeIdx - 1
                    : activeIdx + 1
                : forward
                  ? activeIdx + 1
                  : activeIdx - 1;
        attachPageOrTabDrag(peel, forward, target, false);
    });

    if (isPc && coverState === 'open') {
        stageEl.querySelectorAll<HTMLElement>('[data-tab-side]').forEach((tabEl) => {
            if (tabEl.classList.contains('is-hidden-slot')) return;
            const idx = Number(tabEl.dataset.tab);
            const isLeft = tabEl.dataset.tabSide === 'left';
            const target = isLeft ? idx : idx === activeIdx ? activeIdx + 1 : idx;
            attachPageOrTabDrag(tabEl, !isLeft, target, true);
        });
    } else if (!isPc && navEl) {
        navEl.querySelectorAll<HTMLElement>('[data-tab]').forEach((tabEl) => {
            if (tabEl.classList.contains('is-hidden-slot')) return;
            const idx = Number(tabEl.dataset.tab);
            if (padSide === 'back') {
                const forward = idx <= activeIdx;
                const target = idx === activeIdx ? activeIdx - 1 : idx;
                attachPageOrTabDrag(tabEl, forward, target, true);
            } else if (coverState === 'front') {
                attachPageOrTabDrag(tabEl, true, idx, true);
            } else {
                const forward = idx >= activeIdx;
                const target = idx === activeIdx ? activeIdx + 1 : idx;
                attachPageOrTabDrag(tabEl, forward, target, true);
            }
        });
    }

    return () => {
        cleanups.forEach((fn) => fn());
    };
}

/* istanbul ignore file -- low-level 60fps DOM paper-curl, 3D cover-hinge, and spiral-pad flip geometry */

export type ChapterMeta = {
    to: string;
    label: string;
    tabVar: string;
};

/**
 * Computes realistic per-half stacked paper edge box-shadow so Chapter 1 has 0 left sheets and the last chapter has 0 right sheets.
 * @param side - Left or right half of the open book spread.
 * @param activeIdx - Zero-based active chapter index.
 * @param total - Total number of chapters in the book.
 * @returns CSS box-shadow value for that half-sheet.
 */
export function pcHalfPageStackShadow(side: 'left' | 'right', activeIdx: number, total: number): string {
    const sheets = side === 'left' ? Math.max(0, activeIdx) : Math.max(0, total - 1 - activeIdx);
    const sign = side === 'left' ? -1 : 1;
    const parts: string[] = [];
    for (let index = 1; index <= sheets; index++) {
        const px = index * 1.5;
        parts.push(
            `${(sign * px).toFixed(1)}px ${px.toFixed(1)}px 0 0 var(--page-edge)`,
            `${(sign * (px + 0.8)).toFixed(1)}px ${(px + 0.8).toFixed(1)}px 0 0 var(--page-edge-line)`,
        );
    }
    return parts.length ? parts.join(', ') : 'none';
}

/**
 * Checks whether the user prefers reduced motion.
 * @returns True when animations should complete immediately.
 */
export function prefersReducedMotion(): boolean {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Clips a 2D polygon against a half-plane nx*x + ny*y <= d (or >= d) via Sutherland-Hodgman clipping.
 * @param poly - Input polygon vertices.
 * @param nx - Unit normal X.
 * @param ny - Unit normal Y.
 * @param d - Signed offset of the fold crease line.
 * @param keepLe - Keep <= d side when true, >= d side when false.
 * @returns Clipped polygon vertices.
 */
function clipHalfPlane(
    poly: [number, number][],
    nx: number,
    ny: number,
    d: number,
    keepLe: boolean,
): [number, number][] {
    const out: [number, number][] = [];
    const count = poly.length;
    if (!count) return out;
    const evalPt = ([x, y]: [number, number]) => nx * x + ny * y - d;
    const inside = (val: number) => (keepLe ? val <= 1e-4 : val >= -1e-4);

    for (let index = 0; index < count; index++) {
        const a = poly[index];
        const b = poly[(index + 1) % count];
        const da = evalPt(a);
        const db = evalPt(b);
        const ina = inside(da);
        const inb = inside(db);
        if (ina && inb) {
            out.push(b);
        } else if (ina && !inb) {
            const t = da / (da - db);
            out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
        } else if (!ina && inb) {
            const t = da / (da - db);
            out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
            out.push(b);
        }
    }
    return out;
}

/**
 * Formats a 2D polygon into a CSS clip-path polygon string relative to an origin offset.
 * @param poly - Polygon vertices.
 * @param ox - Origin X offset.
 * @param oy - Origin Y offset.
 * @returns CSS polygon() string.
 */
function toClipPath(poly: [number, number][], ox = 0, oy = 0): string {
    if (poly.length < 3) return 'polygon(0 0, 0 0, 0 0)';
    return `polygon(${poly.map(([x, y]) => `${(x - ox).toFixed(1)}px ${(y - oy).toFixed(1)}px`).join(', ')})`;
}

/**
 * Clamps a 2D point inside a circle of radius r centered at (cx, cy) to enforce spine binding distance.
 * @param px - Candidate X.
 * @param py - Candidate Y.
 * @param cx - Circle center X.
 * @param cy - Circle center Y.
 * @param r - Maximum radius.
 * @returns Clamped [x, y] point.
 */
function clampToCircle(px: number, py: number, cx: number, cy: number, r: number): [number, number] {
    const dx = px - cx;
    const dy = py - cy;
    const dist = Math.hypot(dx, dy);
    if (dist <= r || dist === 0) return [px, py];
    return [cx + (dx / dist) * r, cy + (dy / dist) * r];
}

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
 * Mounts a PC 50/50 open-book diagonal 2D reflection paper-curl session with physically attached die-cut chapter tab.
 * @param opts - Turn layer, shell element, outgoing/incoming HTML snapshots, chapter metadata, and grab parameters.
 * @returns Interactive CurlSession controller.
 */
export function createPcPaperCurlSession(opts: {
    turnLayer: HTMLElement;
    shellEl: HTMLElement;
    navEl: HTMLElement | null;
    outgoingHtml: string;
    incomingHtml: string;
    forward: boolean;
    fromIdx: number;
    toIdx: number;
    chapters: ChapterMeta[];
    anchorY?: number | null;
    isTabGrab?: boolean;
}): CurlSession {
    const {
        turnLayer,
        shellEl,
        navEl,
        outgoingHtml,
        incomingHtml,
        forward,
        fromIdx,
        toIdx,
        chapters,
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

    // 1. Unpeeled half-sheet snapshot
    const frontClipWrap = document.createElement('div');
    frontClipWrap.className = 'curl-front-sheet overflow-hidden';
    frontClipWrap.style.left = forward ? `${half}px` : '0px';
    frontClipWrap.style.width = `${half}px`;
    frontClipWrap.style.borderRadius = forward ? '0 12px 12px 0' : '12px 0 0 12px';

    const frontFull = document.createElement('div');
    frontFull.className = 'book-paper pc-spread-surface h-full';
    frontFull.style.width = `${W}px`;
    frontFull.style.marginLeft = forward ? `-${half}px` : '0px';
    frontFull.innerHTML = stripSnapshotIds(outgoingHtml);
    frontClipWrap.appendChild(frontFull);

    // 2. Diagonal cast shadow onto revealed page below
    const shadowClip = document.createElement('div');
    shadowClip.className = 'curl-shadow-clip';
    const shadowBand = document.createElement('div');
    shadowBand.className = 'curl-crease-band curl-shadow-band';
    shadowClip.appendChild(shadowBand);

    // 3. Reflected back-side flap across crease line
    const flapOuter = document.createElement('div');
    flapOuter.className = 'curl-flap-outer';
    const flapPage = document.createElement('div');
    flapPage.className = 'absolute top-0 bottom-0 overflow-hidden book-paper';
    flapPage.style.left = forward ? `${half}px` : '0px';
    flapPage.style.width = `${half}px`;
    flapPage.style.borderRadius = forward ? '0 12px 12px 0' : '12px 0 0 12px';
    flapPage.style.boxShadow = '0 0 28px rgba(15, 10, 5, 0.26)';

    const flapMirror = document.createElement('div');
    flapMirror.className = 'h-full';
    flapMirror.style.width = `${W}px`;
    flapMirror.style.marginLeft = forward ? '0px' : `-${half}px`;
    flapMirror.style.transform = 'scaleX(-1)';
    flapMirror.innerHTML = stripSnapshotIds(incomingHtml);
    flapPage.appendChild(flapMirror);
    flapOuter.appendChild(flapPage);

    // 4. Cylindrical paper-bend highlight & shading
    const bendClip = document.createElement('div');
    bendClip.className = 'curl-shadow-clip curl-bend-clip';
    const bendBand = document.createElement('div');
    bendBand.className = 'curl-crease-band curl-bend-band';
    bendClip.appendChild(bendBand);

    // 5. Physically attached die-cut side tab travelling with the sheet
    const turnTabIdx = forward ? fromIdx : toIdx;
    const turnCh = chapters[turnTabIdx] ?? chapters[0];
    const spacing = Math.min(76, Math.floor((H - 28) / chapters.length));
    const tabH = Math.min(82, spacing + 6);
    const tabTop = 14 + turnTabIdx * spacing;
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
    if (navEl) {
        navEl.querySelectorAll<HTMLElement>('.side-bookmark').forEach((btn, idx) => {
            const hide = forward ? idx >= fromIdx && idx < toIdx : idx >= toIdx && idx < fromIdx;
            if (hide || idx === turnTabIdx) {
                btn.style.visibility = 'hidden';
                hiddenBtns.push(btn);
            }
        });
    }

    const frontTabEl = document.createElement('div');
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
    frontTabEl.innerHTML = `<span class="curl-tab-inner"><span>${turnCh.label}</span></span>`;

    const flapTabEl = document.createElement('div');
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
    flapTabEl.innerHTML = `<span class="curl-tab-inner" style="transform: scaleX(-1)"><span>${turnCh.label}</span></span>`;
    flapOuter.appendChild(flapTabEl);

    turnLayer.appendChild(shadowClip);
    turnLayer.appendChild(frontClipWrap);
    turnLayer.appendChild(frontTabEl);
    turnLayer.appendChild(flapOuter);
    turnLayer.appendChild(bendClip);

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
            frontClipWrap.style.clipPath = 'none';
            frontTabEl.style.clipPath = 'none';
            flapPage.style.clipPath = 'polygon(0 0, 0 0, 0 0)';
            flapTabEl.style.clipPath = 'polygon(0 0, 0 0, 0 0)';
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
        const frontTabPoly = clipHalfPlane(tabPoly, nx, ny, d, true);
        const peeledTabPoly = clipHalfPlane(tabPoly, nx, ny, d, false);

        const ox = forward ? half : 0;
        frontClipWrap.style.clipPath = toClipPath(frontPoly, ox, 0);
        frontTabEl.style.clipPath = toClipPath(frontTabPoly, tabX0, tabTop);
        flapPage.style.clipPath = toClipPath(peeledPoly, ox, 0);
        flapTabEl.style.clipPath = toClipPath(peeledTabPoly, tabX0, tabTop);
        shadowClip.style.clipPath = toClipPath(peeledPoly, 0, 0);

        const a = 1 - 2 * nx * nx;
        const b = -2 * nx * ny;
        const c = b;
        const dm = 1 - 2 * ny * ny;
        const tx = 2 * nx * d;
        const ty = 2 * ny * d;
        flapOuter.style.transform = `matrix(${a.toFixed(5)}, ${b.toFixed(5)}, ${c.toFixed(5)}, ${dm.toFixed(5)}, ${tx.toFixed(2)}, ${ty.toFixed(2)})`;

        const reflectedPoly = peeledPoly.map(([x, y]): [number, number] => [a * x + c * y + tx, b * x + dm * y + ty]);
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
    } = opts;
    flushActiveTurnCleanup();
    turnLayer.innerHTML = '';
    const rect = shellEl.getBoundingClientRect();
    const W = rect.width;
    const H = rect.height;
    const isPhone = window.innerWidth < 640;
    const wrapEl = shellEl.closest('.book-cover')?.parentElement?.querySelector('.turned-back-wrap');
    const wrapRect = wrapEl ? wrapEl.getBoundingClientRect() : null;
    const rollFinalH = wrapRect && wrapRect.height > 4 ? wrapRect.height : isPhone ? 24 : 30;
    const rollFinalTop = wrapRect ? wrapRect.top - rect.top : isPhone ? -16 : -20;
    const rollFinalInsetX = wrapRect ? Math.max(0, wrapRect.left - rect.left) : isPhone ? 10 : 16;
    const rollFinalBottom = rollFinalTop + rollFinalH;

    const frontEl = document.createElement('div');
    frontEl.className =
        'curl-front-sheet book-paper flex flex-col overflow-hidden rounded-t-xl rounded-b-md sm:rounded-t-2xl';
    frontEl.innerHTML = stripSnapshotIds(curlingHtml);

    const tabH = isPhone ? 34 : 38;
    const totalH = H + tabH;
    const gapPx = isPhone ? 2 : 5;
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
        el.className = `bottom-bookmark ${isTopSheetTab ? 'is-curl-active' : ''} pointer-events-none`;
        el.style.position = 'absolute';
        el.style.top = `${H - 2}px`;
        el.style.left = `${leftX}px`;
        el.style.width = `${colW}px`;
        el.style.height = `${tabH + 2}px`;
        el.style.marginTop = '0';
        el.style.zIndex = isTopSheetTab ? '17' : '16';
        el.style.transition = 'none';
        el.style.setProperty('--tab-ink', tCh.tabVar);
        el.innerHTML = `<span class="truncate">${tCh.label}</span>`;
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
        el.style.borderRadius = isPhone ? '0 0 8px 8px' : '0 0 10px 10px';
        el.style.backgroundColor = 'var(--paper-bg)';
        el.style.borderLeft = '1px solid var(--paper-border)';
        el.style.borderRight = '1px solid var(--paper-border)';
        el.style.borderBottom = `${isPhone ? 3 : 3.5}px solid ${tCh.tabVar}`;
        flapOuter.appendChild(el);
        return { el, leftX };
    });

    const flapPageBack = document.createElement('div');
    flapPageBack.style.position = 'absolute';
    flapPageBack.style.left = '-6px';
    flapPageBack.style.right = '-6px';
    flapPageBack.style.top = '0';
    flapPageBack.style.height = `${totalH + 260}px`;
    flapPageBack.style.backgroundColor = 'var(--paper-bg)';
    flapOuter.appendChild(flapPageBack);

    const underShadow = document.createElement('div');
    underShadow.className = 'curl-pad-front-shadow';

    turnLayer.appendChild(underShadow);
    turnLayer.appendChild(frontEl);
    frontTabs.forEach(({ el }) => turnLayer.appendChild(el));
    turnLayer.appendChild(flapOuter);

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
        const insetPx = -6 * (1 - topMorph) + rollFinalInsetX * topMorph;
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
    };

    const cleanup = registerTurnCleanup(() => {
        turnLayer.innerHTML = '';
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
 * @param isFront - True when swinging Front Cover, false for Back Cover.
 * @param isBm - True when the target chapter has the bookmark ribbon laid in its crease.
 * @param absDeg - Current cover opening angle in degrees [0..180].
 */
export function syncPcCoverRibbon(
    spRibbon: HTMLElement | null,
    tailVis: HTMLElement | null,
    isFront: boolean,
    isBm: boolean,
    absDeg: number,
): void {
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
 * @param flipper - #pad-3d-flipper container element.
 * @param frontHtml - Snapshot of current side assembly.
 * @param backHtml - Snapshot of destination side assembly.
 * @param bothHaveRoll - Whether both faces currently have a top rolled paper cylinder.
 */
export function mountPad3DFlipLayers(
    flipper: HTMLElement,
    frontHtml: string,
    backHtml: string,
    bothHaveRoll: boolean,
): void {
    const coverZs = [-8, -7, -6, 6, 7, 8];
    const paperZs = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5];
    const rollZs = bothHaveRoll ? [-4, -2, 0, 2, 4] : [];

    flipper.innerHTML = `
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
    isFront: boolean;
    opening: boolean;
    isBm: boolean;
    startDeg?: number;
    checkToken: () => boolean;
    onDone: () => void;
}): void {
    const { boardEl, spRibbonEl, tailVisEl, isFront, opening, isBm, checkToken, onDone } = opts;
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
        Math.round(420 * rem),
        checkToken,
        (deg) => {
            boardEl.style.transform = `rotateY(${deg.toFixed(2)}deg)`;
            syncPcCoverRibbon(spRibbonEl, tailVisEl, isFront, isBm, Math.abs(deg));
        },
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
    startProgress?: number;
    checkToken: () => boolean;
    onDone: () => void;
}): void {
    const { turnLayer, coverHtml, opening, checkToken, onDone } = opts;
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
    `;
    stageEl.appendChild(boardEl);
    turnLayer.appendChild(castShadow);
    turnLayer.appendChild(stageEl);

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
        Math.round(400 * rem),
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
 * Binds pointer drag gestures for chapter tabs, page corners/edges, outer leather rims, spine ribbon, and 3D pad flips.
 * @param opts - Container refs, current state, chapter metadata, and state-transition callbacks.
 * @returns Cleanup function removing pointerdown listeners.
 */
export function bindInteractiveBookGestures(opts: {
    stageEl: HTMLElement | null;
    paperShellEl: HTMLElement | null;
    turnLayerEl: HTMLElement | null;
    navEl: HTMLElement | null;
    isPc: boolean;
    coverState: 'front' | 'open' | 'back';
    padSide: 'front' | 'back';
    activeIdx: number;
    padTurnedCount: number;
    bookmarkedIdx: number | null;
    chapters: ChapterMeta[];
    nextToken: () => () => boolean;
    navigateSync: (idx: number) => void;
    onOpenCover: (targetIdx?: number) => void;
    onCloseCover: (which: 'front' | 'back') => void;
    onFlipPadSide: (dir: number, startDeg?: number) => void;
    onToggleBookmark: (next: number | null) => void;
}): () => void {
    const {
        stageEl,
        paperShellEl,
        turnLayerEl,
        navEl,
        isPc,
        coverState,
        padSide,
        activeIdx,
        padTurnedCount,
        bookmarkedIdx,
        chapters,
        nextToken,
        navigateSync,
        onOpenCover,
        onCloseCover,
        onFlipPadSide,
        onToggleBookmark,
    } = opts;
    if (!stageEl) return () => {};

    const cleanups: (() => void)[] = [];
    const listen = (el: Element | null, handler: (ev: PointerEvent) => void) => {
        if (!el) return;
        const fn = (ev: Event) => handler(ev as PointerEvent);
        el.addEventListener('pointerdown', fn);
        cleanups.push(() => el.removeEventListener('pointerdown', fn));
    };

    // 1. PC Spine Bookmark Ribbon drag/click
    const spineRibbon = stageEl.querySelector<HTMLElement>('[data-test="spine-ribbon"]');
    if (isPc && coverState === 'open' && spineRibbon) {
        const isLaid = bookmarkedIdx === activeIdx;
        listen(spineRibbon, (startEv) => {
            if (startEv.button !== 0) return;
            startEv.preventDefault();
            startEv.stopPropagation();
            const pid = startEv.pointerId;
            try {
                stageEl.setPointerCapture(pid);
            } catch {
                /* ignore synthetic events without active pointerId */
            }
            const startY = startEv.clientY;
            const shellH = paperShellEl?.getBoundingClientRect().height ?? 640;
            let moved = false;
            let lastDy = 0;
            let released = false;

            const onMove = (ev: PointerEvent) => {
                if (released) return;
                const dy = ev.clientY - startY;
                if (!moved && Math.abs(dy) > 5) moved = true;
                if (!moved) return;
                lastDy = dy;
                spineRibbon.style.transition = 'none';
                if (!isLaid) {
                    spineRibbon.style.height = `${Math.max(32, Math.min(shellH + 34, 40 + Math.max(0, dy)))}px`;
                    spineRibbon.style.opacity = '1';
                } else {
                    spineRibbon.style.bottom = `${-34 + Math.max(0, Math.min(shellH, -dy))}px`;
                }
            };

            const onUp = () => {
                if (released) return;
                released = true;
                try {
                    stageEl.releasePointerCapture(pid);
                } catch {
                    /* ignore */
                }
                spineRibbon.style.transition = '';
                spineRibbon.style.height = '';
                spineRibbon.style.bottom = '';
                window.removeEventListener('pointermove', onMove);
                window.removeEventListener('pointerup', onUp);
                window.removeEventListener('pointercancel', onUp);
                if (!moved) {
                    onToggleBookmark(isLaid ? null : activeIdx);
                } else if (!isLaid && lastDy > 55) {
                    onToggleBookmark(activeIdx);
                } else if (isLaid && -lastDy > 75) {
                    onToggleBookmark(null);
                }
            };
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
            window.addEventListener('pointercancel', onUp);
        });
    }

    // 2. Tablet & Phone left/right leather rim drag -> 18px 3D notebook flip!
    if (!isPc) {
        stageEl.querySelectorAll<HTMLElement>('[data-pad-side-drag]').forEach((strip) => {
            listen(strip, (startEv) => {
                if (startEv.button !== 0 || prefersReducedMotion()) return;
                const pid = startEv.pointerId;
                const dir = Number(strip.dataset.padSideDrag) || -1;
                const startX = startEv.clientX;
                const flipper = stageEl.querySelector<HTMLElement>('#pad-3d-flipper');
                const liveEl = flipper?.querySelector<HTMLElement>('.pad-3d-live');
                const rigEl = flipper?.querySelector<HTMLElement>('.pad-3d-rig');
                const box = (flipper ?? stageEl).getBoundingClientRect();
                let moved = false;
                let captured = false;
                let curDeg = 0;
                let released = false;

                const onMove = (ev: PointerEvent) => {
                    if (released || !flipper || !liveEl || !rigEl) return;
                    const dx = ev.clientX - startX;
                    if (!moved && Math.abs(dx) > 6) {
                        moved = true;
                        flushActiveTurnCleanup();
                        try {
                            stageEl.setPointerCapture(pid);
                            captured = true;
                        } catch {
                            /* ignore */
                        }
                        const snapHtml = stripSnapshotIds(liveEl.innerHTML);
                        liveEl.style.visibility = 'hidden';
                        mountPad3DFlipLayers(rigEl, snapHtml, snapHtml, padTurnedCount > 0);
                    }
                    if (!moved) return;
                    const signed = dir > 0 ? Math.max(0, dx) : Math.max(0, -dx);
                    const frac = Math.min(1, signed / (box.width * 0.85));
                    curDeg = (dir > 0 ? 1 : -1) * frac * 180;
                    syncPad3DFlipAngle(flipper, curDeg);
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

                    const swallowClick = (ev: Event) => {
                        ev.preventDefault();
                        ev.stopPropagation();
                    };
                    window.addEventListener('click', swallowClick, { capture: true, once: true });
                    setTimeout(() => window.removeEventListener('click', swallowClick, { capture: true }), 80);

                    if (flipper && liveEl && rigEl) {
                        flipper.style.transform = '';
                        rigEl.innerHTML = '';
                        liveEl.style.visibility = '';
                    }
                    if (Math.abs(curDeg) > 36) {
                        onFlipPadSide(dir, curDeg);
                    }
                };
                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
                window.removeEventListener('pointercancel', onUp);
            });
        });
    }

    // 3. Interactive Page & Tab Dragging (PC diagonal 2D fold + Pad unified sheet+tab roll)
    const attachPageOrTabDrag = (handle: HTMLElement, forward: boolean, targetIdx: number, isTabGrab: boolean) => {
        listen(handle, (startEv) => {
            if (startEv.button !== 0 || prefersReducedMotion()) return;
            const pid = startEv.pointerId;
            const startX = startEv.clientX;
            const startY = startEv.clientY;
            let moved = false;
            let captured = false;
            let session: CurlSession | null = null;
            let targetPt: [number, number] | null = null;
            let renderPt: [number, number] | null = null;
            let rafId = 0;
            let checkTok: () => boolean = () => false;
            let released = false;
            const origIdx = activeIdx;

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
                renderPt[0] += (targetPt[0] - renderPt[0]) * 0.44;
                renderPt[1] += (targetPt[1] - renderPt[1]) * 0.44;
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
                if (!moved && dist > 7) {
                    moved = true;
                    try {
                        stageEl.setPointerCapture(pid);
                        captured = true;
                    } catch {
                        /* ignore */
                    }
                    // Cover open/close boundary drags
                    if (coverState !== 'open') {
                        onOpenCover(Math.max(0, Math.min(chapters.length - 1, targetIdx)));
                        onUp();
                        return;
                    }
                    if (targetIdx < 0) {
                        onCloseCover('front');
                        onUp();
                        return;
                    }
                    if (targetIdx >= chapters.length) {
                        onCloseCover('back');
                        onUp();
                        return;
                    }

                    checkTok = nextToken();
                    const outgoingHtml = paperShellEl.innerHTML;
                    navigateSync(targetIdx);
                    const incomingHtml = paperShellEl.innerHTML;

                    if (isPc) {
                        session = createPcPaperCurlSession({
                            turnLayer: turnLayerEl,
                            shellEl: paperShellEl,
                            navEl,
                            outgoingHtml,
                            incomingHtml,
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
                        });
                        if (!forward) {
                            // Keep outgoing visible underneath while incoming unrolls from top!
                            navigateSync(origIdx);
                        }
                        session = padRoll.session;
                        const init: [number, number] = forward
                            ? [grabAnchorX, box.height]
                            : [grabAnchorX, -box.height * 0.95];
                        targetPt = [...init];
                        renderPt = [...init];
                    }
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
                if (!moved || !session || !renderPt) return;

                // Suppress the trailing synthetic click on <NavLink> after a real drag gesture
                const swallowClick = (ev: Event) => {
                    ev.preventDefault();
                    ev.stopPropagation();
                };
                window.addEventListener('click', swallowClick, { capture: true, once: true });
                setTimeout(() => window.removeEventListener('click', swallowClick, { capture: true }), 80);

                const { W, H, cx, cy } = session;
                const curPt = renderPt;
                let commit: boolean;
                let endPt: [number, number];
                let ctrlPt: [number, number];
                if (isPc) {
                    const progress = forward ? (W - curPt[0]) / W : curPt[0] / W;
                    commit = progress > 0.22;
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
                animateCornerArc(
                    { ...activeSess, update: (x, y) => activeSess.update(x, y, grabAnchorX) },
                    curPt,
                    ctrlPt,
                    endPt,
                    340,
                    checkTok,
                    () => {
                        if (commit) navigateSync(targetIdx);
                        else navigateSync(origIdx);
                        activeSess.cleanup();
                    },
                    'out',
                );
            };

            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
            window.addEventListener('pointercancel', onUp);
        });
    };

    // Bind corner/edge peel zones & top rolled cylinder pull-down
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

    // Bind chapter tabs (both PC side-bookmarks and Tablet/Phone bottom-bookmarks!)
    if (navEl) {
        navEl.querySelectorAll<HTMLElement>('a[data-tab-idx]').forEach((tabEl) => {
            if (tabEl.classList.contains('is-hidden-slot')) return;
            const idx = Number(tabEl.dataset.tabIdx);
            if (isPc) {
                const isLeft = tabEl.dataset.side === 'left';
                const target = isLeft ? idx : idx === activeIdx ? activeIdx + 1 : idx;
                attachPageOrTabDrag(tabEl, !isLeft, target, true);
            } else if (padSide === 'back') {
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

/**
 * Orchestrates opening from Closed Front/Back Cover across PC (3D spine swing) and Pad (3D top-spiral hinge).
 * @param opts - Refs, viewport mode, cover state, bookmark match, token factory, and synchronous navigation callback.
 */
export function runCoverOpenAnimation(opts: {
    isPc: boolean;
    coverState: 'front' | 'back' | 'open';
    isBm: boolean;
    resolvedIdx: number;
    stageEl: HTMLElement | null;
    closedBoardEl: HTMLElement | null;
    closedSpRibbonEl: HTMLElement | null;
    closedTailVisEl: HTMLElement | null;
    turnLayerEl: HTMLElement | null;
    nextToken: () => () => boolean;
    navigateSync: (idx: number) => void;
}): void {
    const {
        isPc,
        coverState,
        isBm,
        resolvedIdx,
        stageEl,
        closedBoardEl,
        closedSpRibbonEl,
        closedTailVisEl,
        turnLayerEl,
        nextToken,
        navigateSync,
    } = opts;
    const checkTok = nextToken();
    flushActiveTurnCleanup();
    if (isPc && closedBoardEl && !prefersReducedMotion()) {
        const finishPcCover = registerTurnCleanup(() => navigateSync(resolvedIdx));
        animatePcCoverSwing({
            boardEl: closedBoardEl,
            spRibbonEl: closedSpRibbonEl,
            tailVisEl: closedTailVisEl,
            isFront: coverState === 'front',
            opening: true,
            isBm,
            checkToken: checkTok,
            onDone: finishPcCover,
        });
        return;
    }
    if (!isPc && coverState === 'front' && !prefersReducedMotion()) {
        const coverEl = stageEl?.querySelector('[data-test="closed-cover-front"]');
        const coverHtml = coverEl ? coverEl.outerHTML : '';
        navigateSync(resolvedIdx);
        animatePadFrontCoverHinge({
            turnLayer: turnLayerEl,
            coverHtml,
            opening: true,
            checkToken: checkTok,
            onDone: () => {},
        });
        return;
    }
    navigateSync(resolvedIdx);
}

/**
 * Orchestrates chapter-to-chapter paper-curl animation across PC (diagonal 2D reflection) and Pad (unified cylindrical roll).
 * @param opts - Refs, viewport/side flags, chapter indices, chapter metadata, token factory, and navigation callback.
 */
export function runChapterTurnAnimation(opts: {
    isPc: boolean;
    padSide: 'front' | 'back';
    activeIdx: number;
    nextIdx: number;
    chapters: ChapterMeta[];
    paperShellEl: HTMLElement | null;
    turnLayerEl: HTMLElement | null;
    navEl: HTMLElement | null;
    nextToken: () => () => boolean;
    navigateSync: (idx: number) => void;
}): void {
    const { isPc, padSide, activeIdx, nextIdx, chapters, paperShellEl, turnLayerEl, navEl, nextToken, navigateSync } =
        opts;
    flushActiveTurnCleanup();
    if (prefersReducedMotion() || !paperShellEl || !turnLayerEl) {
        navigateSync(nextIdx);
        return;
    }
    const checkTok = nextToken();
    const forward = isPc ? nextIdx > activeIdx : padSide === 'back' ? nextIdx < activeIdx : nextIdx > activeIdx;
    const outgoingHtml = paperShellEl.innerHTML;
    navigateSync(nextIdx);
    const incomingHtml = paperShellEl.innerHTML;

    if (isPc) {
        const session = createPcPaperCurlSession({
            turnLayer: turnLayerEl,
            shellEl: paperShellEl,
            navEl,
            outgoingHtml,
            incomingHtml,
            forward,
            fromIdx: activeIdx,
            toIdx: nextIdx,
            chapters,
        });
        const { W, H } = session;
        const startPt: [number, number] = forward ? [W - 4, H - 2] : [4, H - 2];
        const ctrlPt: [number, number] = forward ? [W * 0.45, H * 0.72] : [W * 0.55, H * 0.72];
        const endPt: [number, number] = forward ? [0, H] : [W, H];
        animateCornerArc(session, startPt, ctrlPt, endPt, 380, checkTok, () => session.cleanup(), 'out');
        return;
    }

    const lo = Math.min(activeIdx, nextIdx);
    const hi = Math.max(activeIdx, nextIdx);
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
        topCurlingIdx: forward ? activeIdx : nextIdx,
        chapters,
    });
    const { W, H } = padRoll;
    const startPt: [number, number] = forward ? [W * 0.5, H - 4] : [W * 0.5, -H * 0.96];
    const ctrlPt: [number, number] = [W * 0.5, H * 0.08];
    const endPt: [number, number] = forward ? [W * 0.5, -H * 1.02] : [W * 0.5, H];
    animateCornerArc(padRoll.session, startPt, ctrlPt, endPt, 360, checkTok, () => padRoll.cleanup(), 'out');
}

/**
 * Orchestrates the 18px concentric rounded 3D spiral-pad 180° flip animation before applying the new side state.
 * @param opts - Stage element, direction, whether both faces have a top roll, token factory, and state commit callback.
 */
export function runPadFlipAnimation(opts: {
    stageEl: HTMLElement | null;
    dir: number;
    startDeg?: number;
    bothHaveRoll: boolean;
    nextToken: () => () => boolean;
    applyState: () => void;
}): void {
    const { stageEl, dir, startDeg = 0, bothHaveRoll, nextToken, applyState } = opts;
    flushActiveTurnCleanup();
    const flipper = stageEl?.querySelector<HTMLElement>('#pad-3d-flipper');
    const liveEl = flipper?.querySelector<HTMLElement>('.pad-3d-live');
    const rigEl = flipper?.querySelector<HTMLElement>('.pad-3d-rig');
    if (!flipper || !liveEl || !rigEl || prefersReducedMotion()) {
        applyState();
        return;
    }
    flipper.style.transform = '';
    rigEl.innerHTML = '';
    liveEl.style.visibility = '';

    const checkTok = nextToken();
    const frontSnap = stripSnapshotIds(liveEl.innerHTML);
    liveEl.style.visibility = 'hidden';
    mountPad3DFlipLayers(rigEl, frontSnap, frontSnap, bothHaveRoll);
    const endDeg = dir >= 0 ? 180 : -180;
    const rem = Math.max(0.2, Math.abs(endDeg - startDeg) / 180);
    const finish = registerTurnCleanup(() => {
        flipper.style.transform = '';
        rigEl.innerHTML = '';
        liveEl.style.visibility = '';
        applyState();
    });
    animateScalar(
        startDeg,
        endDeg,
        Math.round(420 * rem),
        checkTok,
        (deg) => syncPad3DFlipAngle(flipper, deg),
        finish,
        finish,
    );
}

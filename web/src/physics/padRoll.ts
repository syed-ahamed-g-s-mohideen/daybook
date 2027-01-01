/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

import type { ChapterMeta, CurlSession } from './types';
import { flushActiveTurnCleanup, registerTurnCleanup } from './motion';
import { scrollCopies } from './pageCopies';

/**
 * Spacing of a page of the pad, as its live page has it.
 * @returns The classes.
 */
export const padPageCls = () => (window.innerWidth < 640 ? 'p-3 pt-6' : 'p-4 pt-7');

/**
 * Rolls a sheet and its tab over the top.
 * @param opts - The roll.
 * @param opts.turnLayer - Layer that holds the moving sheet.
 * @param opts.shellEl - The pad.
 * @param opts.navEl - Its row of tabs.
 * @param opts.curlingHtml - Markup of the sheet that rolls.
 * @param opts.liftedIndices - Tabs that leave with the sheet.
 * @param opts.topCurlingIdx - Chapter of the sheet.
 * @param opts.chapters - The chapters of the book, in order.
 * @param opts.vanishAtTop - Whether the sheet leaves no roll behind.
 * @param opts.fromHasRoll - Whether a roll shows before.
 * @param opts.toHasRoll - Whether they show there after.
 * @returns Roll controls.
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
    // Keeps the roll React has already removed.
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
    const evenW = (W - padLeftPx * 2 - gapPx * (nCols - 1)) / nCols;
    const liveTabs = navEl?.querySelectorAll<HTMLElement>('.bottom-bookmark');
    /**
     * Where a tab stands: as the live one does, whose column may be wider than its share.
     * @param idx - Position of the chapter.
     * @returns Left edge and width.
     */
    const columnOf = (idx: number) => {
        const tab = liveTabs?.[idx];
        return tab
            ? { leftX: tab.offsetLeft, colW: tab.offsetWidth }
            : { leftX: padLeftPx + idx * (evenW + gapPx), colW: evenW };
    };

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

    // A tab that goes with the sheet is not also left at the top.
    const topTabs = shellEl.querySelector<HTMLElement>('.pad-top-tabs');
    if (topTabs && liftedIndices.length) {
        topTabs.style.visibility = 'hidden';
        hiddenBtns.push(topTabs);
    }

    const frontTabs = liftedIndices.map((tIdx) => {
        const tCh = chapters[tIdx] ?? chapters[0];
        const isTopSheetTab = tIdx === topCurlingIdx;
        const { leftX, colW } = columnOf(tIdx);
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
        return { el, leftX, colW };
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
        const { leftX, colW } = columnOf(tIdx);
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
        return { el, leftX, colW };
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

    /**
     * Whether the theme in use is a dark one, where the roll is shaded more.
     * @returns True when dark.
     */
    const isDarkTheme = () => {
        const t = document.documentElement.dataset.theme;
        if (t === 'midnight') return true;
        if (t === 'forest' || t === 'espresso') return false;
        return window.matchMedia('(prefers-color-scheme: dark)').matches;
    };

    /**
     * Shading of the rolled part of the sheet.
     * @param yStart - Where the roll begins.
     * @param spanLen - How long it is.
     * @returns Background layers.
     */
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

    /**
     * Draws the sheet and its tab as far rolled as asked.
     * @param rawP - Progress, 0 flat and 1 gone.
     * @param rawX - Pointer position.
     */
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
        /**
         * Height of the tilted crease at a distance across the page.
         * @param x - The distance from the left edge.
         * @returns The height.
         */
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
        frontTabs.forEach(({ el, leftX, colW }) => {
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
        flapTabsBack.forEach(({ el, leftX, colW }) => {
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

        // The roll appears or goes late, to match the sheet.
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
        /**
         * Draws the roll under the pointer.
         * @param rawX - Where the pointer is across the page.
         * @param rawY - Where it is down the page.
         * @param anchorX - Used across when the pointer gives none.
         */
        update: (rawX: number, rawY: number, anchorX = W / 2) => {
            const dy = Math.max(0, H - rawY);
            const p = Math.max(0, Math.min(1, dy / (H * 1.95)));
            setProgress(p, Number.isFinite(rawX) ? rawX : anchorX);
        },
        cleanup,
    };

    return { W, H, setProgress, cleanup, session };
}

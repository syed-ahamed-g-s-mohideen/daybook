/* istanbul ignore file -- draws with WebGL in a real browser; the shape of the paper is tested in utils/sheetTurn */

import type { ChapterMeta, CurlSession } from './types';
import { flushActiveTurnCleanup, registerTurnCleanup } from './motion';
import { inStudio } from './faceShot';
import { openLeafScene, type Scene } from './leafScene';
import { scrollCopies } from './pageCopies';

/**
 * Spacing of a page of the pad, as its live page has it.
 * @returns The classes.
 */
export const padPageCls = () => (window.innerWidth < 640 ? 'p-3 pt-6' : 'p-4 pt-7');

/**
 * What lies under a sheet that comes down: a copy of a page, or of a cover.
 */
export type Under = { html: string; isPage: boolean };

/**
 * How a copy of a page of the pad is cut and spaced.
 * @returns The classes.
 */
const padSheetCls = () =>
    `paper-sheet-single flex flex-col overflow-hidden rounded-t-xl rounded-b-md sm:rounded-t-2xl ${padPageCls()}`;

/**
 * The two faces of a sheet of the pad: what is written on it, and on the back ruled paper with that writing
 * showing through.
 * @param picture - Print of the sheet.
 * @returns Both faces.
 */
function padFaces(picture: HTMLCanvasElement) {
    const back = document.createElement('canvas');
    back.width = picture.width;
    back.height = picture.height;
    const ink = back.getContext('2d')!;
    ink.translate(0, back.height);
    ink.scale(1, -1);
    // The paper first, in the shape of the sheet, then the writing seen through it.
    ink.drawImage(picture, 0, 0);
    ink.globalCompositeOperation = 'source-atop';
    const theme = getComputedStyle(document.documentElement);
    ink.globalAlpha = 0.8;
    ink.fillStyle = theme.getPropertyValue('--paper-bg').trim();
    ink.fillRect(0, 0, back.width, back.height);
    ink.globalAlpha = 1;
    ink.fillStyle = theme.getPropertyValue('--paper-border').trim();
    const line = 28 * Math.min(window.devicePixelRatio, 2);
    for (let y = line * 2; y < back.height - line; y += line) ink.fillRect(0, y, back.width, Math.max(1, line / 28));
    return { front: picture, back };
}

/**
 * Turns a sheet and its tab over the top.
 * @param opts - The roll.
 * @param opts.turnLayer - Layer that holds the moving sheet.
 * @param opts.shellEl - The pad.
 * @param opts.navEl - Its row of tabs.
 * @param opts.curlingHtml - Markup of the sheet that rolls.
 * @param opts.liftedIndices - Tabs that leave with the sheet.
 * @param opts.topCurlingIdx - Chapter of the sheet.
 * @param opts.chapters - The chapters of the book, in order.
 * @param opts.fromHasRoll - Whether a roll shows before.
 * @param opts.toHasRoll - Whether they show there after.
 * @param opts.under - What was open, for a sheet that comes down over it: the book already shows what the sheet
 * brings, so this stands until the sheet has covered it.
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
    fromHasRoll?: boolean;
    toHasRoll?: boolean;
    under?: Under;
}) {
    const { turnLayer, shellEl, navEl, curlingHtml, liftedIndices, topCurlingIdx, chapters, fromHasRoll, toHasRoll } =
        opts;
    flushActiveTurnCleanup();
    turnLayer.innerHTML = '';
    if (opts.under) {
        const held = document.createElement('div');
        held.className = opts.under.isPage ? `curl-front-sheet ${padSheetCls()}` : 'curl-front-sheet flex flex-col';
        held.innerHTML = opts.under.html;
        turnLayer.appendChild(held);
    }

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

    const frontEl = document.createElement('div');
    frontEl.className = `curl-front-sheet ${padSheetCls()}`;
    frontEl.innerHTML = curlingHtml;

    const liveTabs = navEl?.querySelectorAll<HTMLElement>('.bottom-bookmark');
    // As tall as the live tabs, which stack their sign over their name on a narrow screen.
    const tabH = Math.max(isPhone ? 34 : 38, ...[...(liveTabs ?? [])].map((tab) => tab.offsetHeight));
    const totalH = H + tabH;
    const gapPx = isPhone ? 4 : 6;
    const padLeftPx = isPhone ? 2 : 6;
    const nCols = chapters.length;
    const evenW = (W - padLeftPx * 2 - gapPx * (nCols - 1)) / nCols;
    /**
     * Where a tab stands: as the live one does, whose column may be wider than its share.
     * @param idx - Position of the chapter.
     * @returns Left edge and width.
     */
    const columnOf = (idx: number) => {
        const tab = liveTabs?.[idx];
        // A tab that has gone to the top of the pad has no width left here.
        return tab && tab.offsetWidth >= evenW / 2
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

    const frontTabs = liftedIndices.map((tIdx) => {
        const tCh = chapters[tIdx] ?? chapters[0];
        const isTopSheetTab = tIdx === topCurlingIdx;
        const { leftX, colW } = columnOf(tIdx);
        const el = document.createElement('div');
        el.className = `bottom-bookmark ${isTopSheetTab ? 'active' : ''} pointer-events-none`;
        el.style.position = 'absolute';
        el.style.top = `${H}px`;
        el.style.left = `${leftX}px`;
        el.style.width = `${colW}px`;
        el.style.height = `${tabH}px`;
        el.style.marginTop = '0';
        el.style.zIndex = isTopSheetTab ? '17' : '16';
        el.style.transition = 'none';
        el.style.setProperty('--tab-ink', tCh.tabVar);
        el.innerHTML = `<span class="tab-icon">${tCh.icon}</span><span class="truncate">${tCh.label}</span>`;
        return { el, leftX, colW };
    });

    // The sheet and the tabs that go with it are one piece of paper, printed whole.
    const sheetEl = document.createElement('div');
    Object.assign(sheetEl.style, { position: 'relative', width: `${W}px`, height: `${totalH}px` });
    Object.assign(frontEl.style, { bottom: 'auto', height: `${H}px` });
    sheetEl.append(frontEl, ...frontTabs.map(({ el }) => el));
    turnLayer.appendChild(sheetEl);
    scrollCopies(turnLayer);
    const scrolled = frontEl.scrollTop;

    let scene: Scene | null = null;
    let closed = false;
    let at = 0;

    const ready = inStudio({ shell: shellEl, half: W, height: totalH }, sheetEl.cloneNode(true) as HTMLElement).then(
        (picture) => {
            if (closed) return;
            scene = openLeafScene({
                layer: turnLayer,
                hinge: 'top',
                half: totalH,
                length: totalH,
                height: W,
                forward: true,
                scrolled,
                faces: [padFaces(picture)],
            });
            if (!scene) return;
            scene.draw([at], at);
            sheetEl.remove();
        },
        () => {},
    );

    /**
     * Draws the sheet as far turned as asked.
     * @param rawP - Progress, 0 flat and 1 gone.
     */
    const setProgress = (rawP: number) => {
        const p = Math.max(0, Math.min(1, rawP));
        at = p;
        // Until the print is ready the flat sheet stands in, while it is still mostly down.
        sheetEl.style.visibility = p < 0.5 ? '' : 'hidden';
        scene?.draw([p], p);
        const pPage = Math.max(0, Math.min(1, (H - totalH * (1 - p)) / H));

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
        closed = true;
        scene?.close();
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
         * Draws the sheet under the pointer.
         * @param _x - Where the pointer is across the page.
         * @param rawY - Where it is down the page.
         */
        update: (_x: number, rawY: number) => {
            const dy = Math.max(0, H - rawY);
            setProgress(Math.max(0, Math.min(1, dy / (H * 1.95))));
        },
        cleanup,
    };

    return { W, H, ready, setProgress, cleanup, session };
}

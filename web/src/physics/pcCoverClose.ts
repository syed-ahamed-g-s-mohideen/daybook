/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

import type { ChapterMeta } from './types';
import { animateScalar, flushActiveTurnCleanup, prefersReducedMotion, registerTurnCleanup } from './motion';
import { pcHalfPageStackShadow } from '../foldGeometry';
import { scrollCopies, takePage } from './pageCopies';
import { syncPcCoverRibbon } from './coverOpen';

/**
 * Creates a smooth spine-locked 3D hardcover closing stage over the real desk (matching the approved preview 1:1).
 * Hides the open book spread underneath so ZERO dangling opposite page sticks out past the closing cover!
 * Progress 0 = wide open (±180°), Progress 1 = fully shut (0°).
 * @param opts - Book shell, which cover is closing, active profile/theme labels, and current chapter index.
 * @param opts.paperShellEl - The paper of the open book.
 * @param opts.which - Which cover is closing.
 * @param opts.profileName - Name of the profile, printed on the cover.
 * @param opts.profileIcon - Sign of the profile.
 * @param opts.themeLabel - Name of the theme, printed on the cover.
 * @param opts.themeIcon - Sign of the theme.
 * @param opts.activeIdx - Chapter that is open.
 * @param opts.isBm - Whether the ribbon marks it.
 * @param opts.chapters - The chapters of the book, in order.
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

    /**
     * Column of chapter tabs as it stands beside one half while the cover closes.
     * @param side - Which side of the book.
     * @returns The markup, empty without chapters.
     */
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
                                    <span class="font-mono text-[12px] font-semibold uppercase tracking-[0.22em]" style="color: var(--cover-emboss-muted)">Est. 2026 · Hardcover</span>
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
                                <div class="relative z-10 flex items-center justify-between font-mono text-[12px]" style="color: var(--cover-emboss-muted)">
                                    <span>5 Chapters · 10 Pages</span>
                                    <span>Drag right edge or click cover</span>
                                </div>
                            `
                                    : `
                                <div class="cover-spine-ridge cover-spine-ridge-right" aria-hidden="true"></div>
                                <div class="relative z-10 flex items-center justify-between gap-2">
                                    <span class="cover-action-btn !px-3 !py-1 !text-xs">${themeIcon} ${themeLabel}</span>
                                    <span class="font-mono text-[12px] font-semibold uppercase tracking-[0.22em]" style="color: var(--cover-emboss-muted)">Back Cover</span>
                                </div>
                                <div class="cover-emboss-frame relative z-10 my-auto text-center">
                                    <div class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border font-serif text-xl font-bold" style="border-color: var(--cover-stitch); background: rgba(255,255,255,0.06); color: var(--cover-emboss)">D</div>
                                    <p class="font-serif text-2xl font-bold tracking-tight" style="color: var(--cover-emboss)" data-profile="name"></p>
                                    <p class="mt-1.5 font-mono text-xs uppercase tracking-[0.2em]" style="color: var(--cover-emboss-muted)">End of Chapters · 2026</p>
                                    <div class="mt-7">
                                        <span class="cover-action-btn"><span>←</span><span>Reopen Journal</span></span>
                                    </div>
                                </div>
                                <div class="relative z-10 flex items-center justify-between font-mono text-[12px]" style="color: var(--cover-emboss-muted)">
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

    /**
     * Draws the cover as far closed as asked.
     * @param rawP - Progress, 0 wide open and 1 shut.
     */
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
 * @param opts.paperShellEl - The paper of the open book.
 * @param opts.which - Which cover is closing.
 * @param opts.profileName - Name of the profile, printed on the cover.
 * @param opts.profileIcon - Sign of the profile.
 * @param opts.themeLabel - Name of the theme, printed on the cover.
 * @param opts.themeIcon - Sign of the theme.
 * @param opts.activeIdx - Chapter that is open.
 * @param opts.isBm - Whether the ribbon marks it.
 * @param opts.chapters - The chapters of the book, in order.
 * @param opts.startProgress - How far a drag has closed it.
 * @param opts.nextToken - Claims the book and says later whether the claim still holds.
 * @param opts.commitClose - Draws the closed book.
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

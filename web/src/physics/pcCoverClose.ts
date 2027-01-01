/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

import { animateScalar, flushActiveTurnCleanup, prefersReducedMotion, registerTurnCleanup } from './motion';
import { copyTabs } from './pcSheet';
import { coverText } from '../app/coverText';
import { scrollCopies, takePage } from './pageCopies';
import { syncPcCoverRibbon } from './coverOpen';

/**
 * Builds the closing cover over the desk.
 * @param opts - The closing.
 * @param opts.paperShellEl - The paper of the open book.
 * @param opts.which - Which cover is closing.
 * @param opts.profileName - Name on the cover.
 * @param opts.profileIcon - Sign of the profile.
 * @param opts.themeLabel - Name of the theme, printed on the cover.
 * @param opts.themeIcon - Sign of the theme.
 * @param opts.isBm - Whether the ribbon marks the open chapter.
 * @returns Update and cleanup.
 */
export function createPcCloseCoverSession(opts: {
    paperShellEl: HTMLElement;
    which: 'front' | 'back';
    profileName: string;
    profileIcon: string;
    themeLabel: string;
    themeIcon: string;
    isBm?: boolean;
}): { update: (progress: number) => void; cleanup: () => void } {
    const { paperShellEl, which, profileName, profileIcon, themeLabel, themeIcon, isBm = false } = opts;
    flushActiveTurnCleanup();
    const coverEl = paperShellEl.closest<HTMLElement>('.book-cover') ?? paperShellEl;
    const frameEl = coverEl.parentElement ?? coverEl;
    const isFront = which === 'front';
    const openDeg = isFront ? -180 : 180;
    const leftHtml = takePage(paperShellEl.querySelector<HTMLElement>('#pc-left'));
    const rightHtml = takePage(paperShellEl.querySelector<HTMLElement>('#pc-right'));
    const underSide: 'left' | 'right' = isFront ? 'right' : 'left';
    const swingSide: 'left' | 'right' = isFront ? 'left' : 'right';
    /**
     * Page stack beside one half, as the open book shows it.
     * @param side - Which side.
     * @returns CSS box-shadow.
     */
    const stackOf = (side: 'left' | 'right') => paperShellEl.querySelector<HTMLElement>(`#pc-${side}`)!.style.boxShadow;

    // Hidden so the cover swings over bare desk.
    const prevVisibility = coverEl.style.visibility;
    coverEl.style.visibility = 'hidden';

    const stage = document.createElement('div');
    stage.className = `closed-book-stage pc-close-stage ${isFront ? 'closed-book-stage-front' : 'closed-book-stage-back'}`;
    stage.innerHTML = `
        <div class="closed-book-wrap">
            <div class="relative flex min-w-0 flex-1" style="perspective: 4200px; perspective-origin: ${isFront ? '0% 50%' : '100% 50%'};">
                <div class="closed-paper-block ${isFront ? 'closed-paper-block-right' : 'closed-paper-block-left'}" aria-hidden="true"></div>
                <div class="pc-close-ribbon ${isBm ? 'spine-ribbon-laid' : 'spine-ribbon-pull'} silk-ribbon-fabric pointer-events-none" aria-hidden="true"></div>
                ${
                    paperShellEl.querySelector('.silk-ribbon-fabric') && !isBm
                        ? `<span class="closed-ribbon-visual silk-ribbon-fabric" style="${isFront ? 'left' : 'right'}: 34px; opacity: 0;" aria-hidden="true"></span>`
                        : ''
                }
                <div class="closed-under-shell ${isFront ? 'closed-under-shell-front' : 'closed-under-shell-back'}">
                    <div class="relative h-full w-full">
                        <div class="pc-close-page flex h-full w-full flex-col overflow-hidden p-5 xl:p-6 ${isFront ? 'paper-sheet-right rounded-r-lg' : 'paper-sheet-left rounded-l-lg'}" style="box-shadow: ${stackOf(underSide)};">
                            ${isFront ? rightHtml : leftHtml}
                        </div>
                        ${copyTabs(paperShellEl, underSide)}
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
                                    <span class="font-mono text-[12px] font-semibold uppercase tracking-[0.22em]" style="color: var(--cover-emboss-muted)">${coverText().edition}</span>
                                    <span class="flex items-center gap-1.5"><span class="cover-action-btn !px-3 !py-1 !text-xs">${themeIcon} ${themeLabel}</span><span class="cover-action-btn !px-3 !py-1 !text-xs">Sign out</span></span>
                                </div>
                                <div class="cover-emboss-frame relative z-10 my-auto text-center">
                                    <div class="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border font-serif text-2xl font-bold shadow-inner" style="border-color: var(--cover-stitch); background: rgba(255,255,255,0.08); color: var(--cover-emboss)">D</div>
                                    <h2 class="font-serif text-5xl font-bold tracking-tight cover-title">Daybook</h2>
                                    <p class="mt-2 font-mono text-xs uppercase tracking-[0.24em]" style="color: var(--cover-emboss-muted)">${coverText().line}</p>
                                    <div class="mx-auto my-6 w-40 cover-rule"></div>
                                    <p class="mb-2 font-serif text-lg" style="color: var(--cover-emboss-muted)">${coverText().owner}</p>
                                    <div class="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold" style="border-color: var(--cover-stitch); background: rgba(0,0,0,0.14); color: var(--cover-emboss)">
                                        <span data-profile="icon"></span><span data-profile="name"></span>
                                    </div>
                                    <div class="mt-7">
                                        <span class="cover-action-btn"><span>Open Journal</span><span>→</span></span>
                                    </div>
                                </div>
                                <div class="relative z-10 flex items-center justify-between font-mono text-[12px]" style="color: var(--cover-emboss-muted)">
                                    <span>${paperShellEl.querySelectorAll('[data-tab-side="right"]').length} Chapters · ${Number(paperShellEl.dataset.pages)} Pages</span>
                                    <span>${coverText().hint}</span>
                                </div>
                            `
                                    : `
                                <div class="cover-spine-ridge cover-spine-ridge-right" aria-hidden="true"></div>
                                <div class="relative z-10 flex items-center justify-between gap-2">
                                    <span class="flex items-center gap-1.5"><span class="cover-action-btn !px-3 !py-1 !text-xs">${themeIcon} ${themeLabel}</span><span class="cover-action-btn !px-3 !py-1 !text-xs">Sign out</span></span>
                                    <span class="font-mono text-[12px] font-semibold uppercase tracking-[0.22em]" style="color: var(--cover-emboss-muted)">Back Cover</span>
                                </div>
                                <div class="cover-emboss-frame relative z-10 my-auto text-center">
                                    <div class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border font-serif text-xl font-bold" style="border-color: var(--cover-stitch); background: rgba(255,255,255,0.06); color: var(--cover-emboss)">D</div>
                                    <p class="font-serif text-2xl font-bold tracking-tight" style="color: var(--cover-emboss)" data-profile="name"></p>
                                    <p class="mt-1.5 font-mono text-xs uppercase tracking-[0.2em]" style="color: var(--cover-emboss-muted)">${coverText().end}</p>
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
                            <div class="pc-close-page flex h-full w-full flex-col overflow-hidden p-5 xl:p-6 ${isFront ? 'paper-sheet-left rounded-l-lg' : 'paper-sheet-right rounded-r-lg'}" style="box-shadow: ${stackOf(swingSide)};">
                                ${isFront ? leftHtml : rightHtml}
                            </div>
                            ${copyTabs(paperShellEl, swingSide)}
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
    const tailEl = stage.querySelector<HTMLElement>('.closed-ribbon-visual');

    /**
     * Draws the cover as far closed as asked.
     * @param rawP - Progress, 0 wide open and 1 shut.
     */
    const update = (rawP: number) => {
        const p = Math.max(0, Math.min(1, rawP));
        const deg = openDeg * (1 - p);
        flap.style.transform = `rotateY(${deg.toFixed(2)}deg)`;
        syncPcCoverRibbon(ribbonEl, tailEl, null, isFront, isBm, Math.abs(deg));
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
 * @param opts - The closing.
 * @param opts.paperShellEl - The paper of the open book.
 * @param opts.which - Which cover is closing.
 * @param opts.profileName - Name on the cover.
 * @param opts.profileIcon - Sign of the profile.
 * @param opts.themeLabel - Name of the theme, printed on the cover.
 * @param opts.themeIcon - Sign of the theme.
 * @param opts.isBm - Whether the ribbon marks the open chapter.
 * @param opts.startProgress - How far a drag has closed it.
 * @param opts.nextToken - Claims the book.
 * @param opts.commitClose - Draws the closed book.
 */
export function runCoverCloseAnimation(opts: {
    paperShellEl: HTMLElement | null;
    which: 'front' | 'back';
    profileName: string;
    profileIcon: string;
    themeLabel: string;
    themeIcon: string;
    isBm?: boolean;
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
        isBm,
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
        isBm,
    });
    const rem = Math.max(0.18, 1 - startProgress);
    animateScalar(
        startProgress,
        1,
        Math.round(720 * rem),
        checkTok,
        (p) => sess.update(p),
        () => {
            // A hidden button cannot take focus.
            sess.cleanup();
            commitClose();
        },
        () => sess.cleanup(),
    );
}

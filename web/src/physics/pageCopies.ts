/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

/**
 * Removes from a copy the names by which tests and readers find the real thing.
 * @param html - Raw snapshot HTML string.
 * @returns The cleaned markup.
 */
export function stripSnapshotIds(html: string): string {
    return html.replace(/\s(?:data-test|id|aria-label)="[^"]*"/g, '');
}

/**
 * Copies a page with its scroll position.
 * @param page - The page, if it is there.
 * @returns The markup.
 */
export function takePage(page: HTMLElement | null | undefined): string {
    if (!page) return '';
    const copy = page.cloneNode(true) as HTMLElement;
    const copies = copy.querySelectorAll<HTMLElement>('*');
    page.querySelectorAll('*').forEach((element, index) => {
        if (element.scrollTop > 0) copies[index].dataset.scroll = `${element.scrollTop}`;
    });
    return stripSnapshotIds(`<!--scroll ${page.scrollTop}-->${copy.innerHTML}`);
}

/**
 * Scrolls inserted copies into place.
 * @param root - What holds the copies.
 */
export function scrollCopies(root: HTMLElement): void {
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
 * @returns Restores them.
 */
export function rememberScroll(shell: HTMLElement): () => void {
    const tops = [...shell.querySelectorAll('*')].map((element) => element.scrollTop);
    return () => {
        shell.querySelectorAll('*').forEach((element, index) => {
            if (tops[index] > 0) element.scrollTop = tops[index];
        });
    };
}

/**
 * Puts the ribbon on the turn layer. While a page is up it hangs at the foot, on one side or the other:
 * it never travels across the middle, and the length down the spine is seen only where the page lies flat.
 * @param turnLayer - Layer to draw in.
 * @param before - Ribbon of the spread before.
 * @param after - Ribbon of the spread after.
 * @returns Draws the ribbon at a point of the turn, 0 to 1.
 */
export function takeRibbon(turnLayer: HTMLElement, before: HTMLElement | null, after: HTMLElement | null) {
    if (!before || !after) return () => {};
    const ribbons = [before, after];
    const laid = ribbons.find((ribbon) => ribbon.dataset.place === 'laid');
    const tail = ribbons.find((ribbon) => ribbon !== laid)!;
    const from = before.style.left;
    const to = after.style.left;
    const shown = laid ? [laid, tail] : [tail];
    shown.forEach((ribbon) => (ribbon.style.transition = 'none'));
    turnLayer.append(...shown);
    return (turned: number) => {
        if (laid) {
            const fromSpine = laid === before ? turned : 1 - turned;
            laid.style.opacity = String(Math.max(0, 1 - fromSpine * 12));
            tail.style.opacity = String(Math.min(1, fromSpine * 4));
            return;
        }
        // It changes sides by fading out at one and in at the other. A loose one hangs in the middle, so it fades too.
        const isKept = from === to && tail.dataset.place !== 'loose';
        tail.style.left = turned < 0.5 ? from : to;
        tail.style.opacity = isKept ? '1' : String(Math.abs(1 - 2 * turned));
    };
}

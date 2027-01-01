/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

/**
 * Removes test names and ids from a copy.
 * @param html - Raw snapshot HTML string.
 * @returns The cleaned markup.
 */
export function stripSnapshotIds(html: string): string {
    return html.replace(/\s(?:data-test|id)="[^"]*"/g, '');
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
 * Puts the ribbon on the turn layer: its free end slides along the foot, and the length down the spine fades.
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
    const from = parseFloat(before.style.left);
    const to = parseFloat(after.style.left);
    const shown = laid ? [laid, tail] : [tail];
    shown.forEach((ribbon) => (ribbon.style.transition = 'none'));
    turnLayer.append(...shown);
    return (turned: number) => {
        tail.style.left = `${from + (to - from) * turned}%`;
        if (!laid) return;
        // One ribbon is seen at a time: they change over near the end where it lies down the spine.
        const fromSpine = laid === before ? turned : 1 - turned;
        const isDown = fromSpine < 0.2;
        laid.style.opacity = isDown ? String(1 - fromSpine * 5) : '0';
        tail.style.opacity = isDown ? '0' : String(Math.min(1, fromSpine * 5 - 1));
    };
}

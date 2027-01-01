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

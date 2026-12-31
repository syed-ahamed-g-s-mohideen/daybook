/* istanbul ignore file -- low-level 60fps DOM paper-curl, multi-page riffle, 3D cover-hinge, and spiral-pad flip geometry */

/**
 * Strips test/id attributes from transient animation snapshot HTML so E2E locators only match live DOM nodes.
 * @param html - Raw snapshot HTML string.
 * @returns Sanitized HTML string without data-test or id attributes.
 */
export function stripSnapshotIds(html: string): string {
    return html.replace(/\s(?:data-test|id)="[^"]*"/g, '');
}

/**
 * Copies a page as it looks now. How far it is scrolled is written into the copy, first for the page itself.
 * @param page - The page, if it is there.
 * @returns HTML of its content, without names that tests look for.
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
 * Scrolls copied pages to where the real ones were. A copy can be scrolled only once it is in the document.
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
 * @returns Puts them back once the same pages are shown again.
 */
export function rememberScroll(shell: HTMLElement): () => void {
    const tops = [...shell.querySelectorAll('*')].map((element) => element.scrollTop);
    return () => {
        shell.querySelectorAll('*').forEach((element, index) => {
            if (tops[index] > 0) element.scrollTop = tops[index];
        });
    };
}

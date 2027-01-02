// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { rememberScroll, scrollCopies, stripSnapshotIds, takePage } from '../../../web/src/physics/pageCopies';

/**
 * Puts a page with a scrolled list into the document.
 * @returns The page and its list.
 */
function scrolledPage() {
    document.body.innerHTML =
        '<div id="page"><ul data-test="list"><li id="row">Entry</li></ul><p class="note">End</p></div>';
    const page = document.getElementById('page')!;
    const list = page.querySelector('ul')!;
    page.scrollTop = 40;
    list.scrollTop = 25;
    return { page, list };
}

afterEach(() => {
    document.body.innerHTML = '';
});

describe('copies of pages', () => {
    it('leaves out the names that tests look for', () => {
        expect(stripSnapshotIds('<div id="a" data-test="b" aria-label="c" data-scroll="1">x</div>')).toBe(
            '<div data-scroll="1">x</div>',
        );
    });

    it('writes into the copy how far the page and its parts are scrolled', () => {
        const { page } = scrolledPage();

        expect(takePage(page)).toBe('<!--scroll 40--><ul data-scroll="25"><li>Entry</li></ul><p class="note">End</p>');
    });

    it('leaves the page itself as it was, and copies nothing for no page', () => {
        const { page, list } = scrolledPage();

        takePage(page);

        expect(list.hasAttribute('data-scroll')).toBe(false);
        expect(takePage(null)).toBe('');
        expect(takePage(undefined)).toBe('');
    });

    it('scrolls a copy to where the page was', () => {
        const { page } = scrolledPage();
        const copy = document.createElement('div');
        copy.innerHTML = takePage(page);
        document.body.append(copy);

        scrollCopies(document.body);

        expect(copy.scrollTop).toBe(40);
        expect(copy.querySelector('ul')!.scrollTop).toBe(25);
    });

    it('puts the pages of a shell back where they were scrolled', () => {
        const { list } = scrolledPage();
        const restore = rememberScroll(document.body);
        list.scrollTop = 0;

        restore();

        expect(list.scrollTop).toBe(25);
    });
});

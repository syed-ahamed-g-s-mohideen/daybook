import { expect, type Page } from '@playwright/test';

export const verifyNoSidewaysScroll = async (page: Page) => {
    const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );

    expect(extra, 'pixels wider than the screen').toBeLessThanOrEqual(0);
};

// Text may scroll inside its own box, but may not stick out of its card/section.
export const verifyNothingOutsideCards = async (page: Page) => {
    const outside = await page.evaluate(() =>
        [
            ...document.querySelectorAll(
                'main section *, [data-test="sticky-note"] *, [data-test="bill-row"] *, [data-test="ledger-row"] *',
            ),
        ]
            .filter((element) => !element.closest('.overflow-x-auto') && !element.closest('.overflow-y-auto'))
            .filter((element) => {
                const box = element.closest('section, [data-test="sticky-note"]');
                if (!box) return false;
                const card = box.getBoundingClientRect();
                return element.getBoundingClientRect().right > card.right + 1;
            })
            .map((element) => element.textContent?.trim() ?? element.tagName),
    );

    expect(outside, 'elements wider than their card').toEqual([]);
};

// An amount moves to the next line as a whole, wherever it is shown; it is not broken in the middle.
export const verifyAmountsUnbroken = async (page: Page) => {
    const { broken, checked } = await page.evaluate(() => {
        const spansMultipleLines = (range: Range) => {
            const rects = [...range.getClientRects()].filter((rect) => rect.width > 0 && rect.height > 0);
            if (rects.length <= 1) return false;
            const firstTop = rects[0].top;
            return rects.some((rect) => Math.abs(rect.top - firstTop) > 2);
        };
        const texts = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT);
        const found: string[] = [];
        let count = 0;

        while (texts.nextNode()) {
            const text = texts.currentNode;

            for (const match of text.textContent!.matchAll(/-?₹[\d,]+(\.\d+)?/g)) {
                count += 1;
                const range = document.createRange();
                range.setStart(text, match.index);
                range.setEnd(text, match.index + match[0].length);
                if (spansMultipleLines(range)) found.push(match[0]);
            }
        }
        return { broken: found, checked: count };
    });

    expect(broken, 'amounts broken over two lines').toEqual([]);
    return checked;
};

// Short words and dates stay whole. Only a name too long for the screen may be broken.
export const verifyShortWordsUnbroken = async (page: Page) => {
    const broken = await page.evaluate(() => {
        const spansMultipleLines = (range: Range) => {
            const rects = [...range.getClientRects()].filter((rect) => rect.width > 0 && rect.height > 0);
            if (rects.length <= 1) return false;
            const firstTop = rects[0].top;
            return rects.some((rect) => Math.abs(rect.top - firstTop) > 2);
        };
        const texts = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT);
        const found: string[] = [];

        while (texts.nextNode()) {
            const text = texts.currentNode;

            for (const match of text.textContent!.matchAll(/\S+/g)) {
                const [word] = match;
                const mayBreakAtHyphen = word.includes('-') && !/^\d{4}-\d{2}-\d{2}$/.test(word);
                if (word.length > 12 || mayBreakAtHyphen) continue;

                const range = document.createRange();
                range.setStart(text, match.index);
                range.setEnd(text, match.index + word.length);
                if (spansMultipleLines(range)) found.push(word);
            }
        }
        return found;
    });

    expect(broken, 'words broken over two lines').toEqual([]);
};

// In non-wrapping rows, the action buttons stay level with the row text.
export const verifyRowButtonsBesideText = async (page: Page) => {
    const dropped = await page.evaluate(() => {
        const middle = (element: Element) => {
            const box = element.getBoundingClientRect();
            return box.top + box.height / 2;
        };

        const rowSelector = [
            'main [data-test="task-row"]',
            'main [data-test="today-event-row"]',
            'main [data-test="series-row"]',
            'main [data-test="agenda-row"]',
        ].join(', ');

        return [...document.querySelectorAll(rowSelector)]
            .filter((row) => {
                const text = row.querySelector('label, :scope > div:first-child, :scope > span');
                if (!text) return false;
                return [...row.querySelectorAll('button')].some(
                    (button) => Math.abs(middle(button) - middle(text)) > 16,
                );
            })
            .map((row) => row.textContent?.trim() ?? '');
    });

    expect(dropped, 'rows whose buttons moved to another line').toEqual([]);
};

// Figures in neighbouring columns of a table do not run into each other.
export const verifyColumnsApart = async (page: Page) => {
    const touching = await page.evaluate(() => {
        const edges = (cell: Element) => {
            const range = document.createRange();
            range.selectNodeContents(cell);
            return range.getBoundingClientRect();
        };

        return [...document.querySelectorAll('main td + td, main th + th')]
            .filter((cell) => edges(cell).left - edges(cell.previousElementSibling!).right < 4)
            .map((cell) => cell.textContent);
    });

    expect(touching, 'columns touching the one before').toEqual([]);
};

import { expect, type Page } from '@playwright/test';

/**
 * Measures with the writing lying flat, as it is laid out before the curve of the page moves it.
 * @param page - The page.
 * @param measure - What to measure.
 * @returns What was measured.
 */
const measureFlat = async <T>(page: Page, measure: () => Promise<T>): Promise<T> => {
    const flat = await page.addStyleTag({
        content: '[data-draped] { translate: none !important; rotate: none !important; }',
    });
    const measured = await measure();
    await flat.evaluate((style: Element) => style.remove());

    return measured;
};

/**
 * Checks that the page does not scroll sideways.
 * @param page - The page.
 */
export const verifyNoSidewaysScroll = async (page: Page) => {
    const tooWide = await page.evaluate(() =>
        [document.documentElement, ...document.querySelectorAll('#pc-left, #pc-right, #pad-live')]
            .filter((element) => element.scrollWidth > element.clientWidth)
            .map((element) => `${element.id || 'the window'} by ${element.scrollWidth - element.clientWidth} pixels`),
    );

    expect(tooWide, 'pages that scroll sideways').toEqual([]);
};

// Text may scroll inside its own box, but may not stick out of its card/section.
/**
 * Checks that no element reaches outside its card.
 * @param page - The page.
 */
export const verifyNothingOutsideCards = async (page: Page) => {
    const { outside, checked } = await measureFlat(page, () =>
        page.evaluate(() => {
            const cards = 'section, article, [data-test$="-row"]';
            const inCards = [...document.querySelectorAll('main section *')]
                // Ellipses and scrolling tables are wider by design.
                .filter((element) => !element.closest('.overflow-x-auto, .truncate, .sr-only'))
                .map((element) => ({ element, card: element.parentElement!.closest(cards)! }));

            return {
                outside: inCards
                    .filter(
                        ({ element, card }) =>
                            element.getBoundingClientRect().right > card.getBoundingClientRect().right + 1,
                    )
                    .map(({ element, card }) => `${element.outerHTML.slice(0, 160)} in ${card.outerHTML.slice(0, 80)}`),
                checked: inCards.length,
            };
        }),
    );

    expect(outside, 'elements wider than their card').toEqual([]);
    expect(checked, 'elements checked').toBeGreaterThan(0);
};

/**
 * Amounts wrap as a whole.
 * @param page - The page.
 * @returns How many amounts were looked at.
 */
export const verifyAmountsUnbroken = async (page: Page) => {
    const { broken, checked } = await page.evaluate(() => {
        /**
         * Tells whether a piece of text is drawn on more than one line.
         * @param range - The text.
         * @returns True when it is.
         */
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

/**
 * Only a name too long for the screen may break.
 * @param page - The page.
 * @returns How many words were looked at.
 */
export const verifyShortWordsUnbroken = async (page: Page) => {
    const broken = await page.evaluate(() => {
        /**
         * Tells whether a piece of text is drawn on more than one line.
         * @param range - The text.
         * @returns True when it is.
         */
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
/**
 * Checks that the buttons of each row stay beside its text.
 * @param page - The page.
 * @returns How many rows were looked at.
 */
export const verifyRowButtonsBesideText = async (page: Page) => {
    const { dropped, checked } = await page.evaluate(() => {
        /**
         * Finds the height at which an element is centred.
         * @param element - The element.
         * @returns Pixels from the top.
         */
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

        const rows = [...document.querySelectorAll(rowSelector)];
        /**
         * Tells whether a button of a row moved to another line.
         * @param row - The row.
         * @returns True when one did.
         */
        const isDropped = (row: Element) => {
            const text = row.querySelector('label, :scope > div:first-child, :scope > span')!;
            return [...row.querySelectorAll('button')].some((button) => Math.abs(middle(button) - middle(text)) > 4);
        };
        return {
            dropped: rows.filter(isDropped).map((row) => row.textContent.trim()),
            checked: rows.length,
        };
    });

    expect(dropped, 'rows whose buttons moved to another line').toEqual([]);
    return checked;
};

/**
 * Figures in neighbouring columns of a table do not run into each other.
 * @param page - The page.
 */
export const verifyColumnsApart = async (page: Page) => {
    const touching = await page.evaluate(() => {
        /**
         * Measures the content of a cell.
         * @param cell - The cell.
         * @returns Its box.
         */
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

/**
 * Checks that no card rules off the foot of a page: only a list that goes on over the leaf is ruled there.
 * @param page - Page that shows the open book.
 */
export const verifyNoClosingRule = async (page: Page) => {
    const closing = await page.evaluate(() =>
        ['#pc-left', '#pc-right'].flatMap((side) => {
            const written = [...document.querySelectorAll(`${side} *`)]
                .filter((part) => part.textContent.trim())
                .map((part) => ({ part, box: part.getBoundingClientRect() }));

            return [...document.querySelectorAll(`${side} .journal-card`)]
                .filter((card) => {
                    const { bottom, left, right } = card.getBoundingClientRect();
                    if (card.closest('.is-continued') || !parseFloat(getComputedStyle(card).borderBottomWidth))
                        return false;

                    return !written.some(
                        ({ part, box }) =>
                            box.height > 0 &&
                            !card.contains(part) &&
                            !part.contains(card) &&
                            box.top >= bottom - 2 &&
                            box.left < right &&
                            box.right > left,
                    );
                })
                .map((card) => `${side}: ${card.textContent.slice(0, 60)}`);
        }),
    );

    expect(closing, 'cards ruled off at the foot of a page').toEqual([]);
};

/**
 * Checks that each page of the open book shows all it holds: nothing on it scrolls or is cut off.
 * @param page - Page that shows the open book.
 */
export const verifyPagesFit = async (page: Page) => {
    // One visit to the page: first as the curve leaves it, then with the writing lying flat.
    const { cut, off, hidden, checked } = await page.evaluate(() => {
        const parts = [...document.querySelectorAll<HTMLElement>(':is(#pc-left, #pc-right) *')];
        // The tails of handwritten headings reach a little below their line, dots end a long name, and a long note
        // is cut to a few lines under a button that shows the rest.
        /**
         * Tells whether an element has to show all it holds.
         * @param part - The element.
         * @returns True when it does.
         */
        const isBox = (part: HTMLElement) =>
            part.clientHeight > 12 &&
            !part.closest('h2, h3, .truncate, .sr-only') &&
            getComputedStyle(part).webkitLineClamp === 'none';
        /**
         * Names an element that holds more than it shows.
         * @param part - The element.
         * @returns How much more, and what it is.
         */
        const describe = (part: HTMLElement) =>
            `${part.scrollHeight - part.clientHeight} px of ${part.outerHTML.slice(0, 160)}`;

        const curved = parts
            .filter((part) => part.scrollHeight > part.clientHeight + 3 && isBox(part))
            .filter((part) => getComputedStyle(part).overflowY !== 'visible')
            .map(describe);
        const pushed = parts
            .filter((part) => {
                if (!part.hasAttribute('data-draped')) return false;
                const box = part.getBoundingClientRect();
                const sheet = part.closest('#pc-left, #pc-right')!.getBoundingClientRect();

                return (
                    box.height > 0 &&
                    (box.bottom > sheet.bottom + 1 || box.left < sheet.left - 1 || box.right > sheet.right + 1)
                );
            })
            .map((part) => part.outerHTML.slice(0, 160));

        const flat = document.head.appendChild(document.createElement('style'));
        flat.textContent = '[data-draped] { translate: none !important; rotate: none !important; }';
        const sheets = [...document.querySelectorAll<HTMLElement>('#pc-left, #pc-right')];
        const boxes = [...sheets, ...parts].filter(isBox);
        const scrolled = boxes.filter((part) => part.scrollHeight > part.clientHeight + 6).map(describe);
        flat.remove();

        return { cut: curved, off: pushed, hidden: scrolled, checked: boxes.length };
    });

    expect(cut, 'writing that the curve cuts off').toEqual([]);
    expect(off, 'writing that the curve pushes off its page').toEqual([]);
    expect(hidden, 'parts of a page that scroll or are cut off').toEqual([]);
    expect(checked, 'elements checked').toBeGreaterThan(0);
};

/**
 * Checks that the open page of the notebook is well used: a list that goes on overleaf leaves no room for one more row,
 * and nothing was made much smaller to fit.
 * @param page - Page that shows the open notebook.
 */
export const verifyPadPageFull = async (page: Page) => {
    const { chapter, zoom, loose } = await page.evaluate(() => {
        const sheet = document.querySelector<HTMLElement>('#pad-live')!;
        const body = sheet.querySelector<HTMLElement>('.pad-body')!;
        const feet = [...sheet.querySelectorAll('.pad-foot')].map((foot) => foot.getBoundingClientRect().height);
        const end = sheet.getBoundingClientRect().bottom - Math.max(...feet);
        const written = [...body.querySelectorAll('*')]
            .filter((part) => !part.children.length && !part.closest('.pad-foot') && part.getClientRects().length)
            .map((part) => part.getBoundingClientRect().bottom);
        const free = end - Math.max(...written);
        // Checklists are cards of very different heights, and one that is next may well not fit.
        const lists = [...sheet.querySelectorAll('.is-continued')].filter(
            (list) => !list.querySelector('[data-test="checklist"]'),
        );
        const tallest = lists.flatMap((list) =>
            [...(list.querySelector('.page-rows, .auto-rows-fr') ?? list).children].map(
                (row) => row.getBoundingClientRect().height,
            ),
        );

        return {
            chapter: sheet.innerText.slice(0, 120),
            zoom: Number(body.style.zoom || 1),
            loose: lists.length ? Math.round(free - Math.max(...tallest)) : 0,
        };
    });

    // The margins of the card and a row that may take a second line.
    expect(loose, `room left under a list that goes on, beyond one more row, on: ${chapter}`).toBeLessThan(50);
    expect(zoom, `size of the writing on: ${chapter}`).toBeGreaterThanOrEqual(0.85);
};

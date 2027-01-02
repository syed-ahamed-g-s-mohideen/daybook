import { expect, test } from '@pw/fixtures/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';

for (const [width, height] of [
    [360, 560],
    [390, 664],
    [390, 764],
    [412, 915],
    [768, 954],
    [820, 1180],
]) {
    test(`probe ${width}x${height}`, async ({ page, api }) => {
        test.setTimeout(240_000);
        await api.loadSample();
        await page.setViewportSize({ width, height });
        await page.goto('./#/');
        const book = new BookShell(page);
        const number = page.getByTestId('page-number');
        await expect(number).toContainText('p. 1 of');
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1500);
        const total = Number(/of (\d+)/.exec(await number.innerText())![1]);
        const out = [`PROBE ${width}x${height} pages ${total}`];
        for (let at = 1; at <= total; at += 1) {
            await expect(number).toHaveText(`p. ${at} of ${total}`);
            out.push(
                await page.evaluate(() => {
                    const live = document.querySelector<HTMLElement>('#pad-live')!;
                    const body = live.querySelector<HTMLElement>('.pad-body')!;
                    const box = live.getBoundingClientRect();
                    const foot = [...live.querySelectorAll('.pad-foot')].pop()!.getBoundingClientRect().height;
                    const ends = [...body.querySelectorAll<HTMLElement>('*')]
                        .filter((el) => !el.closest('.pad-foot') && !el.children.length && el.getClientRects().length)
                        .map((el) => el.getBoundingClientRect().bottom);
                    const lists = [...live.querySelectorAll('.page-list')].map((list) => {
                        const rows = [...(list.querySelector('.page-rows') ?? list).children].map((r) =>
                            Math.round(r.getBoundingClientRect().height),
                        );
                        return `${list.getAttribute('data-test') ?? ''}${list.matches('.is-continued') ? '+' : '.'}[${rows.join(',')}]`;
                    });
                    const free = Math.round(box.bottom - foot - Math.max(...ends));
                    return `${location.hash} ${live.dataset.chapter}/${live.dataset.half ?? ''} h${Math.round(box.height)} fit${body.style.zoom || 1} free${free} ${lists.join(' ')}`;
                }),
            );
            if (at < total) await book.selectors.peelNext.click();
        }
        await page.goto('./#/money');
        for (let at = 0; at < 9; at += 1) {
            const found = await page.locator('[data-test="ledger-row"]').evaluateAll((rows) =>
                rows.map((row) => {
                    const [name, chip] = [row.querySelector('p')!, row.querySelector('span')!];
                    return `${name.textContent!.length + chip.textContent!.trim().length - 2}:${Math.round(row.getBoundingClientRect().height)}:${row.querySelector('.tabular-nums')!.textContent!.trim().length}`;
                }),
            );
            if (found.length) out.push(`#/ledger ${found.join(' ')}`);
            await book.selectors.peelNext.click();
            await page.waitForTimeout(200);
        }
        console.log(out.join('\n'));
    });
}

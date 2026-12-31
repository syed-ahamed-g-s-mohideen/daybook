import { chromium, type Page } from '@playwright/test';
const base = 'http://localhost:4390';
const browser = await chromium.launch();
for (let i = 0; i < 40; i++) { try { if ((await fetch(base)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 500)); }
const shoot = async (page: Page, name: string) => {
    const text = (await page.screenshot({ type: 'jpeg', quality: 50, animations: 'allow' })).toString('base64');
    for (let i = 0, n = 0; i < text.length; i += 3000, n++) console.log(`PIC ${name} ${String(n).padStart(3, '0')} ${text.slice(i, i + 3000)}`);
};
const open = async (name: string, width: number, height: number, path: string) => {
    const context = await browser.newContext({ viewport: { width, height } });
    await context.addCookies([{ name: 'workspace', value: `p-${name}-${Date.now()}`, url: base }]);
    const page = await context.newPage();
    page.on('pageerror', (e) => console.log('PAGEERROR', name, e.message));
    page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', name, m.text()));
    await context.request.post(`${base}/api/data/sample?date=2026-06-10`);
    await context.request.post(`${base}/api/checklists`, { data: { name: 'Release day', items: [{ id: 'a', text: 'Run the smoke tests', done: true }, { id: 'b', text: 'Tag the build', done: true }, { id: 'c', text: 'Tell the team', done: false }] } });
    await page.clock.install({ time: '2026-06-10T09:00:00Z' });
    await page.goto(`${base}/${path}`);
    await page.waitForTimeout(800);
    await page.clock.runFor(1500);
    await page.waitForTimeout(300);
    await page.clock.pauseAt('2026-06-10T09:10:00Z');
    return page;
};
const step = async (name: string, run: () => Promise<void>) => { try { await run(); } catch (e) { console.log('STEPFAILED', name, String(e).slice(0, 400)); } };
for (const [name, path] of [['month', '#/money/month'], ['recurring', '#/money/recurring'], ['accounts', '#/money/accounts']]) {
    await step(name, async () => {
        await shoot(await open(`pc-${name}`, 1440, 860, path), `pc-${name}`);
        await shoot(await open(`ph-${name}`, 390, 844, path), `phone-${name}`);
    });
}
await step('ledger', async () => {
    const page = await open('ledger', 390, 844, '#/money'); await shoot(page, 'phone-money');
    const big = await open('ledger2', 1440, 860, '#/money'); await shoot(big, 'pc-money');
    await big.locator('[data-test="money-new-bill"]').click(); await big.clock.runFor(500); await shoot(big, 'pc-form');
});
await browser.close();
process.exit(0);

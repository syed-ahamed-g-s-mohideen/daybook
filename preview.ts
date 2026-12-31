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
await step('pc', async () => {
    let page = await open('pc', 1440, 860, '#/checklists');
    await shoot(page, 'pc-checklists');
    await page.locator('[data-test="pc-tab-dashboard"]').click();
    await page.clock.runFor(170); await shoot(page, 'pc-turn');
    await page.clock.runFor(800); await shoot(page, 'pc-turned');
    await page.locator('[data-test="close-front-strip"]').click({ force: true });
    await page.clock.runFor(150); await shoot(page, 'pc-closing');
    page = await open('pcl', 1920, 1080, '#/'); await shoot(page, 'pc-large');
    page = await open('pcc', 1440, 900, ''); await shoot(page, 'pc-cover');
});
await step('pad', async () => {
    let page = await open('pad', 768, 1024, '#/');
    await page.locator('[data-test="peel-prev"]').click({ force: true });
    await page.clock.runFor(150); await shoot(page, 'pad-cover-closing');
    await page.clock.runFor(800); await shoot(page, 'pad-cover-closed');
    page = await open('pad2', 768, 1024, '#/schedule');
    await page.locator('[data-test="pad-flip-right"]').click();
    await page.clock.runFor(190); await shoot(page, 'pad-flip');
    page = await open('pad3', 390, 844, '#/money');
    await page.locator('[data-test="peel-next"]').click({ force: true });
    await page.clock.runFor(120); await shoot(page, 'phone-last-roll');
    await page.clock.runFor(800); await shoot(page, 'phone-back-cover');
    await page.locator('[data-test="peel-prev"]').click({ force: true });
    await page.clock.runFor(120); await shoot(page, 'phone-back-open');
    page = await open('pad4', 390, 844, '#/checklists'); await shoot(page, 'phone-checklists');
});
await browser.close();
process.exit(0);

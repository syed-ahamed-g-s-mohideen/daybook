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
await step('axe', async () => {
    const { default: Axe } = await import('@axe-core/playwright');
    const page = await open('axe', 1280, 720, '#/checklists');
    await page.clock.resume();
    const { violations } = await new Axe({ page }).withRules(['target-size']).analyze();
    for (const v of violations) for (const n of v.nodes) for (const a of [...n.any, ...n.all]) console.log('AXE', n.target.join(' '), JSON.stringify(a.data), a.relatedNodes.map((r) => `${r.target} ${r.html.slice(0, 200)}`).join(' || '));
    console.log('BOX', JSON.stringify(await page.locator('[data-test="checklist"] button, [data-test="checklist"] input').evaluateAll((l) => l.map((e) => { const b = e.getBoundingClientRect(); return [e.tagName, e.getAttribute('aria-label') ?? e.textContent, Math.round(b.x), Math.round(b.y), b.width, b.height]; }))));
});
await browser.close();
process.exit(0);

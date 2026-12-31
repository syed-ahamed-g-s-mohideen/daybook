import { chromium } from '@playwright/test';
const base = 'http://localhost:4390';
const tasks = [
    ['Send the release notes to the team', '2026-06-08', 'high', false],
    ['Review the open pull requests', '2026-06-10', 'high', false],
    ['Call the plumber', '2026-06-12', 'normal', false],
    ['Book the train to Chennai', '2026-06-15', 'normal', false],
    ['Write the test plan for the checkout page', '2026-06-18', 'high', false],
    ['Return the library books', '2026-06-20', 'low', false],
    ['Compare broadband plans', undefined, 'low', false],
    ['Sort the photos from the trip', undefined, 'low', false],
    ['Renew the bike insurance', '2026-06-05', 'high', true],
    ['Pay the electricity bill', '2026-06-07', 'normal', true],
    ['Water the plants', undefined, 'low', true],
];
const browser = await chromium.launch();
for (let i = 0; i < 40; i++) { try { if ((await fetch(base)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 500)); }
for (const [name, width, height, theme, path] of [
    ['pc-todo', 1440, 860, 'forest', '/tasks'], ['pc-today', 1440, 860, 'forest', '/'], ['phone-todo', 390, 844, 'forest', '/tasks'], ['pc-todo-midnight', 1440, 860, 'midnight', '/tasks'],
] as const) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
    await context.addCookies([{ name: 'workspace', value: `p-${name}`, url: base }]);
    const page = await context.newPage();
    await page.clock.setFixedTime('2026-06-10T09:00:00Z');
    await page.addInitScript((t) => localStorage.setItem('daybook:theme', t), theme);
    for (const [title, due, priority, done] of tasks) await context.request.post(`${base}/api/todos`, { data: { title, due, priority, done } });
    await page.goto(`${base}/#${path}`);
    await page.waitForTimeout(1200);
    const picture = await page.screenshot({ type: 'jpeg', quality: 62 });
    const text = picture.toString('base64');
    for (let i = 0, n = 0; i < text.length; i += 3000, n++) console.log(`PIC ${name} ${String(n).padStart(3, '0')} ${text.slice(i, i + 3000)}`);
}
await browser.close();
process.exit(0);

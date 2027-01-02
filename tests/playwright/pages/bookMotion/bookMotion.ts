import { type CDPSession, expect, type Locator, type Page } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import { NOW } from '@pw/utils/testData';
import selectors from './selectors';

const LATER = Date.parse(NOW) + 60_000;

/**
 * Milliseconds in which every turn of the book ends.
 */
const A_WHOLE_TURN = 1500;

/**
 * A drag from the middle of a handle, by the mouse or by a finger.
 */
type Pull = { handle: Locator; right: number; down: number; isTouch?: boolean; isFromFoot?: boolean };

/**
 * One thing done to the moving book.
 */
type Motion = { tap?: Locator; pull?: Pull; release?: boolean; wait?: number };

/**
 * Compares two pictures of the same size, shrunk so that only shade and place count: how the edges of letters
 * are smoothed changes with the layers that a turn adds.
 * @param page - A page to compare them in.
 * @param before - One picture.
 * @param after - The other.
 * @returns The share of the shrunken pixels that differ.
 */
function changedShare(page: Page, before: Buffer, after: Buffer): Promise<number> {
    return page.evaluate(
        async (pictures) => {
            const small = await Promise.all(
                pictures.map(async (data) => {
                    const picture = await createImageBitmap(await (await fetch(data)).blob());
                    const size = [Math.round(picture.width / 4), Math.round(picture.height / 4)] as const;
                    const context = new OffscreenCanvas(...size).getContext('2d')!;
                    context.imageSmoothingQuality = 'high';
                    context.drawImage(picture, 0, 0, ...size);
                    return context.getImageData(0, 0, ...size).data;
                }),
            );
            /**
             * Reads how light a pixel is.
             * @param pixels - The picture.
             * @param at - Where the pixel starts.
             * @returns 0 to 255.
             */
            const light = (pixels: Uint8ClampedArray, at: number) => (pixels[at] + pixels[at + 1] + pixels[at + 2]) / 3;
            let changed = 0;

            for (let at = 0; at < small[0].length; at += 4) {
                if (Math.abs(light(small[0], at) - light(small[1], at)) > 10) changed += 1;
            }
            return changed / (small[0].length / 4);
        },
        [before, after].map((picture) => `data:image/png;base64,${picture.toString('base64')}`),
    );
}

/**
 * Page object of the book in motion, with its clock stopped.
 */
export class BookMotion extends BookShell {
    readonly parts = selectors(this.page);
    private one?: CDPSession;
    private at = 0;
    private finger?: CDPSession; // Set while a finger is on the screen.

    /**
     * Opens an address and stops the clock.
     * @param path - Address of the page.
     * @param ready - Something that is there once the page is loaded.
     */
    async open(path: string, ready: Locator) {
        await this.page.clock.install({ time: NOW });
        await this.page.goto(path);
        if ((this.page.viewportSize()?.width ?? 1280) < 1024) {
            // A page of the notebook holds one half, so what tells that the book is loaded may be overleaf. The
            // notebook may also be shut.
            await expect(this.page.locator('#pad-live, [data-test^="closed-cover-"]').first()).toBeVisible();
            await expect(this.page.locator('[data-test="part-loading"]')).toHaveCount(0);
        } else {
            await ready.first().waitFor();
        }
        await this.page.clock.pauseAt(LATER);
    }

    /**
     * Taps, drags, releases or advances the clock.
     * @param motion - Steps in order; none runs all turns to the end.
     * @param motion.tap - Taps it with a finger, and lets the clock run until the turn has ended.
     * @param motion.pull - Drags `handle` by `right` and `down` pixels, with a finger when `isTouch`, from
     * just above its lower edge when `isFromFoot` and from its middle otherwise.
     * @param motion.release - Lets go and lets the clock run until the turn has ended.
     * @param motion.wait - Milliseconds that the clock runs on.
     * @example await book.move({ pull: { handle: book.selectors.peelNext, right: -200, down: 0 }, release: true });
     */
    async move({ tap, pull, release, wait }: Motion = {}) {
        if (tap) await this.tapUntilHeard(tap);
        if (pull) {
            const box = (await pull.handle.boundingBox())!;
            const [x, y] = [box.x + box.width / 2, box.y + (pull.isFromFoot ? box.height - 6 : box.height / 2)];

            if (pull.isTouch) this.finger = process.env.VARIANT === 'same' ? (this.one ??= await this.page.context().newCDPSession(this.page)) : await this.page.context().newCDPSession(this.page);
            await this.press('start', x, y);
            for (let step = 1; step <= 10; step += 1) {
                await this.press('move', x + (pull.right * step) / 10, y + (pull.down * step) / 10);
                await this.page.clock.runFor(200);
            }
        }
        if (release) await this.press('end');
        if (wait !== undefined || release || !pull) await this.page.clock.runFor(wait ?? A_WHOLE_TURN);
    }

    /**
     * Taps something and waits for its click. The browser sends the click only after the finger is up, and the clock must
     * not run before it: the turn would start on a clock that stands still, and never end.
     * @param target - What to tap.
     */
    private async tapUntilHeard(target: Locator) {
        const click = await this.page.evaluateHandle(() => ({
            heard: new Promise<void>((resolve) => {
                window.addEventListener('click', () => resolve(), { capture: true, once: true });
            }),
        }));

        const w = process.env.VARIANT;
        const lose = async () => {
            if (w === 'same') {
                const b = (await target.boundingBox())!;
                const touchPoints = [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }];
                this.one ??= await this.page.context().newCDPSession(this.page);
                await Promise.all([
                    this.one.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints }),
                    this.one.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }),
                ]);
            } else await target.tap();
        };
        await lose();
        for (let n = 0; ; n += 1) {
            const ok = await Promise.race([click.evaluate(({ heard }) => heard).then(() => true), new Promise((r) => setTimeout(() => r(false), 3000))]);
            if (ok) return;
            console.log('LOST', w, n);
            await lose();
        }
    }

    /**
     * Checks that the curl under the pointer is a strip of the page edge, clear of the tabs.
     */
    async checkFootCurl() {
        const { peelNext, padBottomTabs } = this.selectors;

        await peelNext.hover();
        await expect
            .poll(() =>
                peelNext.evaluate((foot: HTMLElement) => {
                    const curl = getComputedStyle(foot, '::before');
                    return { narrowerBy: foot.clientWidth - Number.parseFloat(curl.width), height: curl.height };
                }),
            )
            .toEqual({ narrowerBy: 0, height: '12px' });

        const foot = (await peelNext.boundingBox())!;
        const tabs = await padBottomTabs.all();

        expect(tabs.length).toBeGreaterThan(0);
        for (const tab of tabs) {
            expect((await tab.boundingBox())!.y).toBeGreaterThanOrEqual(foot.y + foot.height - 1);
        }
    }

    /**
     * Puts the mouse button or the finger down, moves it or lifts it.
     * @param stage - Which of the three.
     * @param x - Across; not needed to lift.
     * @param y - Down; not needed to lift.
     */
    private async press(stage: 'start' | 'move' | 'end', x = 0, y = 0) {
        if (this.finger) {
            const type = ({ start: 'touchStart', move: 'touchMove', end: 'touchEnd' } as const)[stage];

            if (stage === 'start') this.at = Date.now() / 1000 - 2.2;
            else this.at += 0.2;
            await this.finger.send('Input.dispatchTouchEvent', {
                type,
                ...(process.env.VARIANT === 'stamp' ? { timestamp: this.at } : {}),
                touchPoints: stage === 'end' ? [] : [{ x, y }],
            });
            if (stage === 'end') {
                if (process.env.VARIANT === 'detach') await this.finger.detach();
                if (process.env.VARIANT === 'slow') await new Promise((r) => setTimeout(r, 400));
                this.finger = undefined;
            }
            return;
        }
        if (stage === 'end') await this.page.mouse.up();
        else await this.page.mouse.move(x, y);
        if (stage === 'start') await this.page.mouse.down();
    }

    /**
     * Takes hold of the next page and checks that nothing else moves: both pages are shaded as at rest and
     * nearly every pixel of the other page is what it was.
     * @example await book.checkSteadyUnderHold();
     */
    async checkSteadyUnderHold() {
        const spread = (await this.parts.spread.boundingBox())!;
        const clip = { x: spread.x, y: spread.y, width: spread.width * 0.48, height: spread.height - 120 };

        await expect(this.parts.foldShading).toHaveCount(2);
        for (const shading of await this.parts.foldShading.all()) {
            expect((await shading.boundingBox())!.height).toBeCloseTo(spread.height, 0);
        }

        const rest = await this.page.screenshot({ clip });
        await this.move({ pull: { handle: this.selectors.peelNext, right: -14, down: 0 } });
        const held = await this.page.screenshot({ clip });

        expect(await changedShare(this.page, rest, held)).toBeLessThan(0.004);
        await this.move({ release: true });
    }

    /**
     * Checks what is in the air while the book of a computer turns.
     * @param expected - Only what is given is checked.
     * @param expected.leaves - How many leaves.
     * @param expected.tabs - Chapters whose tabs go over with them, in any order.
     * @example await book.checkTurn({ leaves: 1, tabs: [] });
     */
    async checkTurn({ leaves, tabs }: { leaves?: number; tabs?: string[] }) {
        const { turningLeaves } = this.parts;
        /**
         * Reads the chapter names on the tabs in the air, without their icons.
         * @returns The names, sorted.
         */
        const names = async () =>
            ((await turningLeaves.getAttribute('data-tabs')) ?? '')
                .split(',')
                .map((text) => text.replace(/[^A-Za-z]/g, ''))
                .filter(Boolean)
                .sort();

        if (leaves !== undefined) await expect(turningLeaves).toHaveAttribute('data-leaves', String(leaves));
        if (tabs !== undefined) await expect.poll(names).toEqual([...tabs].sort());
    }
}

import { type CDPSession, expect, type Locator } from '@playwright/test';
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
type Motion = { pull?: Pull; release?: boolean; wait?: number };

/**
 * Page object of the book in motion, with its clock stopped.
 */
export class BookMotion extends BookShell {
    readonly parts = selectors(this.page);
    private finger?: CDPSession; // Set while a finger is on the screen.

    /**
     * Opens an address and stops the clock.
     * @param path - Address of the page.
     * @param ready - Something that is there once the page is loaded.
     */
    async open(path: string, ready: Locator) {
        await this.page.clock.install({ time: NOW });
        await this.page.goto(path);
        await ready.first().waitFor();
        await this.page.clock.pauseAt(LATER);
    }

    /**
     * Drags, releases or advances the clock.
     * @param motion - Steps in order; none runs all turns to the end.
     * @param motion.pull - Drags `handle` by `right` and `down` pixels, with a finger when `isTouch`, from
     * just above its lower edge when `isFromFoot` and from its middle otherwise.
     * @param motion.release - Lets go and lets the clock run until the turn has ended.
     * @param motion.wait - Milliseconds that the clock runs on.
     * @example await book.move({ pull: { handle: book.selectors.peelNext, right: -200, down: 0 }, release: true });
     */
    async move({ pull, release, wait }: Motion = {}) {
        if (pull) {
            const box = (await pull.handle.boundingBox())!;
            const [x, y] = [box.x + box.width / 2, box.y + (pull.isFromFoot ? box.height - 6 : box.height / 2)];

            if (pull.isTouch) this.finger = await this.page.context().newCDPSession(this.page);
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

            await this.finger.send('Input.dispatchTouchEvent', {
                type,
                touchPoints: stage === 'end' ? [] : [{ x, y }],
            });
            if (stage === 'end') this.finger = undefined;
            return;
        }
        if (stage === 'end') await this.page.mouse.up();
        else await this.page.mouse.move(x, y);
        if (stage === 'start') await this.page.mouse.down();
    }

    /**
     * Checks what is in the air while the book of a computer turns.
     * @param expected - Only what is given is checked.
     * @param expected.leaves - How many leaves.
     * @param expected.tabs - Chapters whose tabs go over with them, in any order.
     * @example await book.checkTurn({ leaves: 1, tabs: [] });
     */
    async checkTurn({ leaves, tabs }: { leaves?: number; tabs?: string[] }) {
        const { leafTabs } = this.parts;
        /**
         * Reads the chapter names on the tabs in the air, without their icons.
         * @returns The names, sorted.
         */
        const names = async () =>
            (await leafTabs.allTextContents()).map((text) => text.replace(/[^A-Za-z]/g, '')).sort();

        if (leaves !== undefined) await expect(this.parts.leaves).toHaveCount(leaves);
        if (tabs !== undefined) await expect.poll(names).toEqual([...tabs].sort());
    }
}

import type { Locator } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import { NOW } from '@pw/utils/testData';
import selectors from './selectors';

const LATER = Date.parse(NOW) + 60_000;

/**
 * Milliseconds in which every turn of the book ends.
 */
const A_WHOLE_TURN = 1500;

/**
 * One thing done to the moving book.
 */
type Motion = { pull?: { handle: Locator; right: number; down: number }; release?: boolean; wait?: number };

/**
 * Page object of the book in motion, with its clock stopped.
 */
export class BookMotion extends BookShell {
    readonly parts = selectors(this.page);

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
     * @param motion.pull - Drags `handle` by `right` and `down` pixels.
     * @param motion.release - Lets go and lets the clock run until the turn has ended.
     * @param motion.wait - Milliseconds that the clock runs on.
     * @example await book.move({ pull: { handle: book.selectors.peelNext, right: -200, down: 0 }, release: true });
     */
    async move({ pull, release, wait }: Motion = {}) {
        if (pull) {
            const box = (await pull.handle.boundingBox())!;
            const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];

            await this.page.mouse.move(x, y);
            await this.page.mouse.down();
            for (let step = 1; step <= 10; step += 1) {
                await this.page.mouse.move(x + (pull.right * step) / 10, y + (pull.down * step) / 10);
                await this.page.clock.runFor(200);
            }
        }
        if (release) await this.page.mouse.up();
        if (wait !== undefined || release || !pull) await this.page.clock.runFor(wait ?? A_WHOLE_TURN);
    }
}

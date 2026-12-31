import type { Locator } from '@playwright/test';
import { BookShell } from '@pw/pages/bookShell/bookShell';
import { NOW } from '@pw/utils/testData';
import selectors from './selectors';

const LATER = Date.parse(NOW) + 60_000;

/** The book while it moves. Its clock stands still, so a turn can be looked at half way. */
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
     * Lets the clock run on.
     * @param ms - Milliseconds, by default enough for every turn to end.
     * @returns Resolves once that time has passed on the page.
     */
    run = (ms = 1500) => this.page.clock.runFor(ms);

    /**
     * Takes hold of something and pulls it slowly, without letting go.
     * @param handle - What to take hold of.
     * @param right - Pixels to the right, or to the left when negative.
     * @param down - Pixels down, or up when negative.
     */
    async pull(handle: Locator, right: number, down: number) {
        const box = (await handle.boundingBox())!;
        const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];

        await this.page.mouse.move(x, y);
        await this.page.mouse.down();
        for (let step = 1; step <= 10; step += 1) {
            await this.page.mouse.move(x + (right * step) / 10, y + (down * step) / 10);
            await this.run(200);
        }
    }

    async letGo() {
        await this.page.mouse.up();
        await this.run();
    }

    /**
     * Pulls something and lets go of it.
     * @param handle - What to take hold of.
     * @param right - Pixels to the right.
     * @param down - Pixels down.
     */
    async drag(handle: Locator, right: number, down: number) {
        await this.pull(handle, right, down);
        await this.letGo();
    }
}

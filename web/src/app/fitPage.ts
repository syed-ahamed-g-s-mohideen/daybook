import { useEffect, useLayoutEffect, type RefObject } from 'react';
import type { ViewportMode } from '../book/types';
import { detectViewportMode, padPageHeight } from './viewport';

// Below this the writing is too small to read, and what is still over is scrolled to.
const SMALLEST = 0.66;

// A browser with its keyboard up can report a width a few pixels off; a turned or resized window differs by more.
const SAME_WIDTH = 40;

/**
 * Shrinks what is written on a page of the pad that is too tall for it, so that no row is cut off. The shrink is
 * written on the page itself, and so goes with the copies that are made for turning. A page that fits does not
 * scroll; one that is over even at its smallest does, so that its last rows can be reached.
 * @param page - The page.
 */
export function fitPage(page: HTMLElement): void {
    const body = page.querySelector<HTMLElement>(':scope > .pad-body')!;
    page.style.overflowY = '';
    body.style.zoom = '';
    body.style.removeProperty('--fit');
    let fit = 1;
    // The page's own margins do not shrink, so one pass can leave a few pixels over.
    for (let pass = 0; pass < 5; pass++) {
        const over = page.scrollHeight - page.clientHeight;
        if (over <= 2) {
            page.style.overflowY = 'hidden';
            return;
        }
        if (fit === SMALLEST) return;
        const room = page.clientHeight - body.offsetTop;
        fit = Math.max(SMALLEST, Math.floor(((fit * room) / (room + over)) * 100) / 100);
        body.style.zoom = `${fit}`;
        body.style.setProperty('--fit', `${fit}`);
    }
}

/**
 * Keeps the book sized to the window, and what is on the page of the pad inside the page.
 * @param stageRef - Where the book is.
 * @param setMode - Takes the layout for the width.
 * @param setPadHeight - Takes the height of a page of the pad.
 */
export function useBookFit(
    stageRef: RefObject<HTMLElement | null>,
    setMode: (mode: ViewportMode) => void,
    setPadHeight: (height: number) => void,
): void {
    // After every change, and before anything copies the page to turn it.
    useLayoutEffect(() => {
        const page = stageRef.current?.querySelector<HTMLElement>('#pad-live');
        if (page) fitPage(page);
    });

    useEffect(() => {
        let width = window.innerWidth;
        /**
         * Follows the size of the window. A keyboard on the screen only takes height, and the book is left as it
         * is under the field being typed in.
         */
        const onResize = () => {
            setMode(detectViewportMode());
            const isTyping = !!document.activeElement?.matches('input, textarea');
            if (isTyping && Math.abs(window.innerWidth - width) < SAME_WIDTH) return;
            width = window.innerWidth;
            setPadHeight(padPageHeight());
        };
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, [setMode, setPadHeight]);
}

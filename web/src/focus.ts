import type { KeyboardEvent } from 'react';
import { flushSync } from 'react-dom';

const STEPS: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, Home: -Infinity, End: Infinity };

/**
 * Moves through a list by keyboard.
 * @param event - The key press.
 * @param isOpen - Whether the choices are shown.
 * @param onToggle - Opens or closes the list.
 */
export function moveInList(event: KeyboardEvent<HTMLElement>, isOpen: boolean, onToggle: () => void): void {
    const step = STEPS[event.key];
    if (step === undefined) return;
    event.preventDefault();

    const list = event.currentTarget;
    if (!isOpen) flushSync(onToggle);
    const choices = [...list.querySelectorAll<HTMLElement>('[data-choice]')];
    const now = choices.indexOf(document.activeElement as HTMLElement);
    const chosen = choices.findIndex((choice) => choice.ariaCurrent === 'true');
    const next = now < 0 ? chosen : now + step;
    choices[Math.max(0, Math.min(choices.length - 1, next))].focus();
}

/**
 * Keeps focus when its row goes away.
 * @returns Restores the focus.
 */
export function holdRowFocus(): () => void {
    const button = document.activeElement as HTMLElement;
    const row = button.closest('li, article, [data-test$="-row"]');
    const rows = row?.parentElement;
    const title = button.closest('section, #pc-left, #pc-right, #pad-live')?.querySelector<HTMLElement>('h2, h3');
    const fallback = title ?? document.querySelector<HTMLElement>('h1')!;
    const position = rows ? [...rows.children].indexOf(row!) : 0;

    return () => {
        if (document.activeElement !== document.body) return;
        const next = rows?.children[position] ?? rows?.lastElementChild;
        const target = next?.querySelector<HTMLElement>('[title="Delete"]');
        if (!target) fallback.tabIndex = -1; // Makes the title focusable.
        (target ?? fallback).focus();
    };
}

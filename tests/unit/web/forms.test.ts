// @vitest-environment jsdom
import type { FormEvent } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { changedFields, submitText } from '../../../web/src/forms';

/**
 * Makes a form with one typed text field, and the event that submitting it raises.
 * @param typed - What is in the field.
 * @returns The field, and the event.
 */
function typedForm(typed: string) {
    const form = document.createElement('form');
    form.innerHTML = '<input name="text">';
    const field = form.querySelector('input')!;
    field.value = typed;
    document.body.append(form);
    const preventDefault = vi.fn();
    const event = { currentTarget: form, preventDefault } as unknown as FormEvent<HTMLFormElement>;
    return { field, event, preventDefault };
}

afterEach(() => {
    document.body.innerHTML = '';
});

describe('changedFields', () => {
    it('keeps only what differs, so that another change is not undone', () => {
        const before = { title: 'Water', priority: 'normal', due: '2026-06-15' };

        expect(changedFields(before, { title: 'Water', priority: 'high', due: '2026-06-15' })).toEqual({
            priority: 'high',
        });
    });

    it('sends null to clear a field, but not for one that was never set', () => {
        expect(changedFields({ due: '2026-06-15' }, { due: null, end: null })).toEqual({ due: null });
    });
});

describe('submitText', () => {
    it('sends the text and empties the form once it is saved', async () => {
        const { field, event, preventDefault } = typedForm('Milk');
        const save = vi.fn().mockResolvedValue(true);

        await submitText(event, save);

        expect(preventDefault).toHaveBeenCalledOnce();
        expect(save).toHaveBeenCalledExactlyOnceWith('Milk');
        expect(field.value).toBe('');
    });

    it('keeps what was typed when it is not saved', async () => {
        const { field, event } = typedForm('Milk');

        await submitText(event, () => Promise.resolve(false));

        expect(field.value).toBe('Milk');
    });
});

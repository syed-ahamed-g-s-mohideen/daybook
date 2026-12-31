import { describe, expect, it } from 'vitest';
import type { Account } from '../../../shared/schemas';
import { categoryLister } from '../../../web/src/modal/formContext';
import { BASE_ACCOUNT_ICONS, BASE_CATEGORY_ICONS, type WorkspaceMeta } from '../../../web/src/profiles';
import {
    displayLabel,
    iconForAccount,
    iconForCategory,
    STICKY_COLORS,
    TYPE_CATEGORIES,
} from '../../../web/src/utils/labels';

const meta: WorkspaceMeta = {
    noteColors: {},
    noteOrder: [],
    categoryIcons: { food: '🥗' },
    accountIcons: { own: '🪙' },
};

describe('labels and icons', () => {
    it('writes a key with a capital first letter', () => {
        expect(['food', 'x', ''].map(displayLabel)).toEqual(['Food', 'X', '']);
    });

    it('takes the icon that was chosen before the built-in one, whatever the case of the name', () => {
        expect(iconForCategory('Food', meta)).toBe('🥗');
        expect(iconForCategory('RENT', meta)).toBe(BASE_CATEGORY_ICONS.rent);
        expect(iconForCategory('pets', meta)).toBe('🏷️');
    });

    it('takes the icon of an account, or the one of its type', () => {
        expect(iconForAccount({ id: 'own', type: 'cash' } as Account, meta)).toBe('🪙');
        expect(iconForAccount({ id: 'other', type: 'cash' } as Account, meta)).toBe(BASE_ACCOUNT_ICONS.cash);
    });

    it('has a colour for every part of each sticky note', () => {
        for (const color of STICKY_COLORS) {
            expect(Object.values(color).every((value) => value !== '')).toBe(true);
        }
        expect(new Set(STICKY_COLORS.map(({ name }) => name)).size).toBe(STICKY_COLORS.length);
    });
});

describe('categoryLister', () => {
    it('lists the built-in categories of a type, then the added ones in small letters, each once', () => {
        const list = categoryLister(['Pets', 'FOOD', 'pets']);

        expect(list('expense')).toEqual([...TYPE_CATEGORIES.expense, 'pets']);
        expect(list('income')).toEqual([...TYPE_CATEGORIES.income, 'pets', 'food']);
    });
});

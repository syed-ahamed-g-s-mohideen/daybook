import { describe, expect, it } from 'vitest';
import { parseAmount } from '../../shared/money';

describe('parseAmount', () => {
    it('reads an amount as hundredths', () => {
        expect(parseAmount('1,250.5')).toBe(125050);
    });
});

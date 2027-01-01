import { describe, expect, it } from 'vitest';
import { releasePath } from '../../../web/src/physics/motion';

const page = { W: 400, H: 600 };

describe('releasePath', () => {
    // Test Description: the pad rolls over its top edge, and a short drag puts the page back.
    it('rolls a page of the pad on or back by how far it went', () => {
        expect(releasePath(page, [200, 100], true).endPt).toEqual([200, -612]);
        expect(releasePath(page, [200, 500], true).endPt).toEqual([200, 600]);
        expect(releasePath(page, [200, 100], false).endPt).toEqual([200, 600]);
        expect(releasePath(page, [200, -500], false).endPt).toEqual([200, -612]);
    });
});

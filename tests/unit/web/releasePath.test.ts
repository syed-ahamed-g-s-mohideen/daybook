import { describe, expect, it } from 'vitest';
import { releasePath } from '../../../web/src/physics/motion';

const page = { W: 400, H: 600, cx: 200, cy: 600 };

describe('releasePath', () => {
    // Test Description: on a computer a page dragged past 15% of its width, or flicked, turns over.
    it('finishes a sideways turn that went far enough or was flicked', () => {
        expect(releasePath(page, [300, 500], true, true, 0).commit).toBe(true);
        expect(releasePath(page, [380, 500], true, true, 0).commit).toBe(false);
        expect(releasePath(page, [380, 500], true, true, -0.3).commit).toBe(true);
        expect(releasePath(page, [100, 500], true, false, 0).endPt).toEqual([400, 600]);
    });

    // Test Description: the pad rolls over its top edge, and a short drag puts the page back.
    it('rolls a page of the pad on or back by how far it went', () => {
        expect(releasePath(page, [200, 100], false, true, 0).endPt).toEqual([200, -612]);
        expect(releasePath(page, [200, 500], false, true, 0).endPt).toEqual([200, 600]);
        expect(releasePath(page, [200, 100], false, false, 0).endPt).toEqual([200, 600]);
        expect(releasePath(page, [200, -500], false, false, 0).endPt).toEqual([200, -612]);
    });
});

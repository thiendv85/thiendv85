import { describe, it, expect } from 'vitest';
import { computeSnapshotHash } from '../supabase/snapshotHash';
import type { InventoryItem } from '../../types/inventory';

const item = (code: string, pp: number, bb = 5): InventoryItem =>
    ({ ItemCode: code, QuantityInventory_NB: 10, QuantityInventory_BB: bb, UnitCost_PP: pp }) as InventoryItem;

describe('computeSnapshotHash', () => {
    it('is stable for identical data', () => {
        expect(computeSnapshotHash([item('A', 100), item('B', 200)])).toBe(
            computeSnapshotHash([item('A', 100), item('B', 200)]),
        );
    });

    it('changes when a cost in the middle changes (first/last unchanged)', () => {
        const base = [item('A', 100), item('M', 500), item('Z', 300)];
        const fixed = [item('A', 100), item('M', 0), item('Z', 300)];
        expect(computeSnapshotHash(fixed)).not.toBe(computeSnapshotHash(base));
    });

    it('changes when a quantity changes', () => {
        expect(computeSnapshotHash([item('A', 100, 5)])).not.toBe(computeSnapshotHash([item('A', 100, 6)]));
    });
});

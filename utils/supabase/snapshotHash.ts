import type { InventoryItem } from '../../types/inventory';

/**
 * Fingerprint of the full snapshot content (codes, quantities, costs). Two uploads
 * dedupe only when every row is identical — a re-upload with corrected numbers
 * must never be skipped.
 */
export function computeSnapshotHash(data: InventoryItem[]): string {
    let h1 = 5381;
    let h2 = 52711;
    const mix = (str: string) => {
        for (let i = 0; i < str.length; i++) {
            const c = str.charCodeAt(i);
            h1 = (Math.imul(h1, 33) ^ c) >>> 0;
            h2 = (Math.imul(h2, 31) + c) >>> 0;
        }
    };
    for (const it of data) {
        mix(
            `${it.ItemCode}|${it.QuantityInventory_NB ?? 0}|${it.QuantityInventory_BB ?? 0}|${it.QuantityDC_NB ?? 0}|` +
                `${it.QuantityDC_BB ?? 0}|${it.TotalPO ?? 0}|${it.Backorder ?? 0}|${it.DealerInventory ?? 0}|` +
                `${it.UnitCost_PP ?? 0}|${it.UnitCost_FOB ?? 0}\n`,
        );
    }
    return `v2-${data.length}-${h1.toString(36)}${h2.toString(36)}`;
}

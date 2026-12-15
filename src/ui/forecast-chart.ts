/** Every topic is drawn on one scale, so bars compare across subjects. The largest range today ends at 11. */
export const AXIS = 12;
export const TICKS = [0, 4, 8, 12] as const;

/** Where a count sits on the scale, as a CSS percentage. */
export const place = (n: number, axis: number = AXIS): string => `${String((100 * Math.min(Math.max(n, 0), axis)) / axis)}%`;
export const countText = (mean: number): string => (mean < 0.5 ? 'ไม่ถึง 1 ข้อ' : `ราว ${String(Math.round(mean))} ข้อ`);
export const rangeText = (low: number, high: number): string => (low === high ? `${String(low)} ข้อ` : `${String(low)} ถึง ${String(high)} ข้อ`);

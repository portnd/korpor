/** Chances are rounded on purpose: the model is not precise enough to print single percents. */
export function chanceText(p: number): string {
  if (p < 0.05) return 'น้อยกว่า 5%';
  if (p > 0.95) return 'มากกว่า 95%';
  return `ราว ${String(Math.round(p * 20) * 5)}%`;
}
export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  const two = (n: number): string => String(n).padStart(2, '0');
  return h > 0 ? `${String(h)}:${two(m)}:${two(s % 60)}` : `${String(m)}:${two(s % 60)}`;
}
export const minutesText = (seconds: number): string => (seconds < 60 ? `${String(Math.round(seconds))} วินาที` : `${String(Math.round(seconds / 60))} นาที`);
export const LETTERS = ['ก', 'ข', 'ค', 'ง'] as const;
export const thaiDate = (iso: string): string =>
  new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Bangkok' }).format(new Date(iso));

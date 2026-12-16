import type { Figure } from '../item.ts';

export const SHAPE_TH: Record<Figure['shape'], string> = { triangle: 'สามเหลี่ยม', square: 'สี่เหลี่ยม', pentagon: 'ห้าเหลี่ยม', circle: 'วงกลม', arrow: 'ลูกศร', ell: 'ตัวแอล' };
/** Where an arrow points, where the corner of an L lies and which side of a half-filled shape is dark, for each turn of 45 degrees. */
const POINTS = ['ขึ้น', 'เฉียงขึ้นขวา', 'ขวา', 'เฉียงลงขวา', 'ลง', 'เฉียงลงซ้าย', 'ซ้าย', 'เฉียงขึ้นซ้าย'] as const;
const CORNER = ['ล่างซ้าย', 'ซ้าย', 'บนซ้าย', 'บน', 'บนขวา', 'ขวา', 'ล่างขวา', 'ล่าง'] as const;
const DARK = ['ซ้าย', 'บนซ้าย', 'บน', 'บนขวา', 'ขวา', 'ล่างขวา', 'ล่าง', 'ล่างซ้าย'] as const;

export const around = (turn: number): number => ((turn % 360) + 360) % 360;
const sided = (g: Figure): boolean => g.fill === 'half' && g.shape !== 'arrow' && g.shape !== 'ell';
/** Which way a picture lies, in one or two words. */
export const wayOf = (g: Figure): string => (g.shape === 'arrow' ? POINTS : g.shape === 'ell' ? CORNER : DARK)[around(g.turn) / 45] ?? '';
const WAY = { arrow: 'ชี้', ell: 'มุมหักอยู่', other: 'ด้านทึบอยู่' } as const;
export const way = (g: Figure): string => `${g.shape === 'arrow' ? WAY.arrow : g.shape === 'ell' ? WAY.ell : WAY.other}${wayOf(g)}`;
export const filling = (g: Figure): string => (g.fill === 'empty' ? 'โปร่ง' : g.fill === 'solid' ? 'ทึบ' : sided(g) ? `ทึบครึ่ง${wayOf(g)}` : 'ทึบครึ่ง');
const halfOf = (g: Figure): 'sided' | 'plain' | null => (g.fill !== 'half' ? null : sided(g) ? 'sided' : 'plain');
/** An arrow is only "ทึบครึ่ง", so where one stands among half-filled circles or squares, they are called the same: one filling, one name. */
export function oneHalfName(figures: readonly Figure[]): (text: string) => string {
  const kinds = new Set(figures.map(halfOf));
  return kinds.has('sided') && kinds.has('plain') ? (text) => text.replaceAll('ทึบครึ่งซ้าย', 'ทึบครึ่ง') : (text) => text;
}
/** The picture in words: what is seen, not how far it was turned. */
export const tellFigure = (g: Figure): string => `${SHAPE_TH[g.shape]}${filling(g)}${g.shape === 'arrow' || g.shape === 'ell' ? ` ${way(g)}` : ''} ${String(g.count)} รูป`;
/** Pictures of one question in words. `beside` are the others it shows, such as its choices. */
export function tellFigures(figures: readonly Figure[], beside: readonly Figure[] = []): string[] {
  const name = oneHalfName([...figures, ...beside]);
  return figures.map((g) => name(tellFigure(g)));
}

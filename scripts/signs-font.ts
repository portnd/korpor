import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Draws ≮ ≯ ≰ ≱, which IBM Plex Sans Thai lacks. Without them browsers print the stroke beside the sign instead of through it.
 * Run `npx tsx scripts/signs-font.ts` after changing a shape.
 */
type Point = readonly [number, number];
const EM = 1000, ADVANCE = 600, LEFT = 70, RIGHT = 530, ASCENT = 1025, DESCENT = 275;
export const SIGNS = { 0x226e: 'less', 0x226f: 'greater', 0x2270: 'less-equal', 0x2271: 'greater-equal' } as const;
type Sign = (typeof SIGNS)[keyof typeof SIGNS];

function chevron(sign: Sign, top: number, bottom: number, pen: number): Point[] {
  const middle = (top + bottom) / 2, slope = (top - middle) / (RIGHT - LEFT), half = (pen * Math.hypot(1, slope)) / 2;
  const points: Point[] = [[LEFT, top + half], [RIGHT, middle + half], [RIGHT, middle - half], [LEFT, bottom - half], [LEFT, bottom + half], [RIGHT - half / slope, middle], [LEFT, top - half]];
  // Mirroring turns the outline round, so it is reversed to keep every outline running the same way.
  return sign.startsWith('less') ? points.map(([x, y]): Point => [ADVANCE - x, y]).reverse() : points;
}

const outline = (sign: Sign, pen: number): Point[][] => {
  const equal = sign.endsWith('equal'), lean = 135, reach = equal ? 80 : 130, [top, bottom] = equal ? [600, 250] : [530, 130];
  const low = (equal ? 60 : bottom) - reach - pen / 2, high = top + reach + pen / 2, wide = pen * 0.5;
  return [
    chevron(sign, top, bottom, pen),
    ...(equal ? [[[LEFT, 60 + pen / 2], [RIGHT, 60 + pen / 2], [RIGHT, 60 - pen / 2], [LEFT, 60 - pen / 2]] satisfies Point[]] : []),
    [[300 + lean - wide, high], [300 + lean + wide, high], [300 - lean + wide, low], [300 - lean - wide, low]],
  ];
};

const u16 = (...n: number[]): Buffer => { const b = Buffer.alloc(n.length * 2); n.forEach((v, i) => b.writeUInt16BE(v & 0xffff, i * 2)); return b; };
const u32 = (...n: number[]): Buffer => { const b = Buffer.alloc(n.length * 4); n.forEach((v, i) => b.writeUInt32BE(v >>> 0, i * 4)); return b; };
const pad = (b: Buffer): Buffer => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]);
const sum = (b: Buffer): number => { let t = 0; for (let i = 0; i < b.length; i += 4) t = (t + b.readUInt32BE(i)) >>> 0; return t; };

function glyph(contours: Point[][]): Buffer {
  const points = contours.flat().map(([x, y]): Point => [Math.round(x), Math.round(y)]), xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  let end = -1;
  const ends = contours.map((c) => (end += c.length)), step = (axis: 0 | 1): number[] => points.map((p, i) => p[axis] - (points[i - 1]?.[axis] ?? 0));
  // Flag 1 is a point on the outline; 0x40 on the first says the outlines overlap.
  return pad(Buffer.concat([u16(contours.length, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), ...ends, 0), Buffer.from(points.map((_, i) => (i === 0 ? 0x41 : 1))), u16(...step(0), ...step(1))]));
}

/** A complete TrueType file with the four signs. */
export function signsFont(weight: 400 | 700): Buffer {
  const pen = weight === 400 ? 72 : 100, codes = Object.keys(SIGNS).map(Number), style = weight === 400 ? 'Regular' : 'Bold';
  const glyphs = [Buffer.alloc(0), ...codes.map((c) => glyph(outline(SIGNS[c as keyof typeof SIGNS], pen)))], count = glyphs.length;
  const offsets = glyphs.reduce<number[]>((list, g) => [...list, (list.at(-1) ?? 0) + g.length], [0]);
  const first = codes[0] ?? 0, last = codes.at(-1) ?? 0;
  const map = u16(4, 32, 0, 4, 4, 1, 0, last, 0xffff, 0, first, 0xffff, 1 - first, 1, 0, 0);
  const names = [[1, 'Korpor Signs'], [2, style], [4, `Korpor Signs ${style}`], [6, `KorporSigns-${style}`]].map(([id, text]) => ({ id: Number(id), text: Buffer.from(String(text), 'utf16le').swap16() }));
  let at = 0;
  const records = names.map(({ id, text }) => { const r = u16(3, 1, 0x409, id, text.length, at); at += text.length; return r; });
  const tables: Record<string, Buffer> = {
    'OS/2': Buffer.concat([u16(4, ADVANCE, weight, 5, 0, 650, 600, 0, 75, 650, 600, 0, 350, 50, 300, 0), Buffer.alloc(10), u32(0, 1 << 6, 0, 0), Buffer.from('KRPR'), u16(weight === 400 ? 0x40 : 0x20, first, last, ASCENT, -DESCENT, 0, ASCENT, DESCENT), u32(1, 0), u16(516, 698, 0, 32, 1)]),
    cmap: Buffer.concat([u16(0, 1, 3, 1), u32(12), map]),
    glyf: Buffer.concat(glyphs),
    head: Buffer.concat([u32(0x10000, 0x10000, 0, 0x5f0f3cf5), u16(3, EM), Buffer.alloc(16), u16(0, -DESCENT, ADVANCE, ASCENT, weight === 400 ? 0 : 1, 8, 2, 1, 0)]),
    hhea: Buffer.concat([u32(0x10000), u16(ASCENT, -DESCENT, 0, ADVANCE, 0, 0, ADVANCE, 1, 0, 0, 0, 0, 0, 0, 0, count)]),
    hmtx: u16(...glyphs.flatMap((g) => [ADVANCE, g.length === 0 ? 0 : g.readInt16BE(2)])),
    loca: u32(...offsets),
    maxp: Buffer.concat([u32(0x10000), u16(count, 32, 4, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0)]),
    name: Buffer.concat([u16(0, names.length, 6 + 12 * names.length), ...records, ...names.map((n) => n.text)]),
    post: Buffer.concat([u32(0x30000, 0), u16(-100, 50), u32(0, 0, 0, 0, 0)]),
  };
  const tags = Object.keys(tables).sort(), power = 2 ** Math.floor(Math.log2(tags.length));
  let offset = 12 + 16 * tags.length;
  const bodies = tags.map((t) => pad(tables[t] ?? Buffer.alloc(0)));
  const directory = tags.map((t, i) => { const body = bodies[i] ?? Buffer.alloc(0), row = Buffer.concat([Buffer.from(t), u32(sum(body), offset, (tables[t] ?? body).length)]); offset += body.length; return row; });
  const font = Buffer.concat([u32(0x10000), u16(tags.length, power * 16, Math.log2(power), (tags.length - power) * 16), ...directory, ...bodies]);
  const head = 12 + 16 * tags.length + tags.slice(0, tags.indexOf('head')).reduce((n, _, i) => n + (bodies[i]?.length ?? 0), 0);
  font.writeUInt32BE((0xb1b0afba - sum(font)) >>> 0, head + 8);
  return font;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) for (const w of [400, 700] as const) writeFileSync(new URL(`../src/app/fonts/signs-${String(w)}.ttf`, import.meta.url), signsFont(w));

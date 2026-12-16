import { bothOf, directionName, knownText, numberText, rightNames, turnOf, type Direction, type Shape, type ShapeOf } from '@/content/shape';

/**
 * Where everything in a drawing goes, in pixels at the size it has on a phone. Pure, so tests can check that lengths
 * keep one scale and that no label touches a line. Down is positive, as in SVG.
 */
export type Point = readonly [number, number];
export type Look = 'base' | 'strong' | 'corner' | 'empty' | 'water' | 'top' | 'side';
interface Area { points: readonly Point[]; look: Look }
interface Round { at: Point; r: number; look: Look; half?: boolean; dashed?: boolean }
export interface Line { from: Point; to: Point; look: 'side' | 'thin' | 'dash' | 'measure' | 'walk'; /** Ends in an arrow. */ arrow?: boolean; /** The true length it stands for. */ far?: number; /** Part left open for a label, as shares of the line. */ gap?: readonly [number, number] }
export interface Label { text: string; /** Middle of the words. */ at: Point; wide: number; high: number; strong?: boolean }
export interface Drawing { width: number; height: number; /** Pixels for one unit of length. */ scale: number; areas: readonly Area[]; rounds: readonly Round[]; lines: readonly Line[]; dots: readonly Point[]; labels: readonly Label[]; /** Printed under the drawing. */ caption: readonly string[] }
type Parts = Partial<Omit<Drawing, 'width' | 'height' | 'caption'>> & { scale: number };

/** Letter size of every label. Never under 14 on a phone, where the widest drawing still fits at full size. */
export const LETTER = 15;
const HIGH = 20, GAP = 6;
/** The widest a drawing may be: the room inside an example card on a 360 pixel phone. */
export const WIDEST = 290;

/** Thai vowels and tone marks above or below a letter take no width. */
export const widthOf = (text: string): number => (text.replace(/[\p{M} .,]/gu, '').length * 0.62 + text.replace(/[^ .,]/g, '').length * 0.3) * LETTER;
const label = (text: string, at: Point, strong?: boolean): Label => ({ text, at, wide: widthOf(text), high: HIGH, ...(strong === true && { strong }) });
const mid = ([a, b]: Point, [c, d]: Point): Point => [(a + c) / 2, (b + d) / 2];
/** A label next to the middle of a line, on the side away from `inside`, just clear of it at any slope. */
function beside(text: string, from: Point, to: Point, inside: Point, gap = GAP): Label {
  const [x, y] = mid(from, to), [dx, dy] = [to[0] - from[0], to[1] - from[1]], long = Math.hypot(dx, dy), side = Math.sign((x - inside[0]) * dy - (y - inside[1]) * dx) || 1;
  const [nx, ny] = [(side * dy) / long, (-side * dx) / long], away = (Math.abs(nx) * widthOf(text) + Math.abs(ny) * HIGH) / 2 + gap;
  return label(text, [x + nx * away, y + ny * away]);
}
/** A label on the line itself, at `share` of its length, with the line left open under it. */
function onLine(text: string, line: Line, share = 0.5): { line: Line; label: Label } {
  const { from, to } = line, [dx, dy] = [to[0] - from[0], to[1] - from[1]], half = Math.min((widthOf(text) / 2 + 4) / Math.max(Math.abs(dx), 1e-9), (HIGH / 2 + 2) / Math.max(Math.abs(dy), 1e-9));
  return { line: { ...line, gap: [share - half, share + half] }, label: label(text, [from[0] + dx * share, from[1] + dy * share]) };
}
const closed = (points: readonly Point[], look: Line['look'], far?: readonly number[]): Line[] => points.map((from, i) => ({ from, to: points[(i + 1) % points.length] ?? from, look, ...(far?.[i] !== undefined && { far: far[i] }) }));
const box = (x: number, y: number, long: number, wide: number): [Point, Point, Point, Point] => [[x, y], [x + long, y], [x + long, y + wide], [x, y + wide]];
const fit = (long: number, high: number, most: number, tall: number): number => Math.min(most / long, tall / high);
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
/** Lines that cut a rectangle into squares. */
const grid = (x: number, y: number, cols: number, rows: number, s: number): Line[] => [...range(cols - 1).map((i): Line => ({ from: [x + (i + 1) * s, y], to: [x + (i + 1) * s, y + rows * s], look: 'thin' })), ...range(rows - 1).map((i): Line => ({ from: [x, y + (i + 1) * s], to: [x + cols * s, y + (i + 1) * s], look: 'thin' }))];
/** The small square that says two lines meet at a right angle. `a` and `b` lie along them. */
function corner(at: Point, a: Point, b: Point, size = 11): Line[] {
  const step = (to: Point): Point => { const l = Math.hypot(to[0] - at[0], to[1] - at[1]); return [((to[0] - at[0]) / l) * size, ((to[1] - at[1]) / l) * size]; }, [p, q] = [step(a), step(b)], far: Point = [at[0] + p[0] + q[0], at[1] + p[1] + q[1]];
  return [{ from: [at[0] + p[0], at[1] + p[1]], to: far, look: 'thin' }, { from: far, to: [at[0] + q[0], at[1] + q[1]], look: 'thin' }];
}
/** A row of measured stretches, as on a builder's plan: a line with a mark at each end and the words beside it. */
function measure(start: Point, stretches: readonly { far: number; text: string }[], s: number, where: 'above' | 'below' | 'left' | 'right'): { lines: Line[]; labels: Label[] } {
  const across = where === 'above' || where === 'below', lines: Line[] = [], labels: Label[] = [];
  let [x, y] = start;
  const tick = (): Line => ({ from: across ? [x, y - 4] : [x - 4, y], to: across ? [x, y + 4] : [x + 4, y], look: 'measure' });
  for (const { far, text } of stretches) {
    const from: Point = [x, y]; lines.push(tick());
    if (across) x += far * s; else y += far * s;
    lines.push({ from, to: [x, y], look: 'measure', far }, tick());
    const [mx, my] = mid(from, [x, y]), w = widthOf(text) / 2 + GAP + 1, h = HIGH / 2 + GAP - 1;
    if (text !== '') labels.push(label(text, where === 'above' ? [mx, my - h] : where === 'below' ? [mx, my + h] : where === 'left' ? [mx - w, my] : [mx + w, my]));
  }
  return { lines, labels };
}

const shown = (name: string, n: number, hidden: boolean, bare = false): string => (bare ? name : `${name} ${hidden ? '?' : numberText(n)}`);
const hides = (hide: readonly string[] | undefined, key: string): boolean => hide?.includes(key) ?? false;

function rect(s: ShapeOf<'rect'>): Parts {
  const times = s.unit === 'เท่า' ? ' เท่า' : '', scale = fit(s.long, s.wide, s.walk ? 150 : 190, 140), [L, W] = [s.long * scale, s.wide * scale], at = box(0, 0, L, W), [a, b, c, d] = at, middle: Point = [L / 2, W / 2];
  const wide = shown(s.upright ? 'สูง' : 'กว้าง', s.wide, hides(s.hide, 'wide')) + times, long = shown('ยาว', s.long, hides(s.hide, 'long')) + times, gap = s.walk ? 11 : GAP;
  return {
    scale,
    areas: [{ points: at, look: s.fill === 'all' ? 'strong' : 'base' }, ...(s.fill === 'half' ? [{ points: [a, b, c], look: 'strong' as const }] : []), ...(s.fill === 'one' ? [{ points: box(0, 0, scale, scale), look: 'strong' as const }] : [])],
    lines: [...(s.grid ? grid(0, 0, s.long, s.wide, scale) : []), ...closed(at, s.walk ? 'walk' : 'side', [s.long, s.wide, s.long, s.wide]).map((l) => (s.walk ? { ...l, arrow: true } : l)), ...(s.fill === 'half' ? [{ from: a, to: c, look: 'dash' as const }] : [])],
    dots: s.walk ? [a] : [],
    // Someone who walks all the way round meets every side, so each carries its number.
    labels: [beside(wide, b, c, middle, gap), beside(long, c, d, middle, gap), ...(s.walk && s.hide === undefined ? [beside(numberText(s.long), a, b, middle, gap), beside(numberText(s.wide), d, a, middle, gap)] : [])],
  };
}
function two(s: ShapeOf<'two'>): Parts {
  const { first, second } = s, scale = fit(Math.max(first.long, second.long), first.wide + second.wide, 190, 190), down = first.wide * scale + HIGH + 22;
  const one = (r: typeof first, name: string, y: number): Pick<Required<Parts>, 'areas' | 'lines' | 'labels'> => {
    const at = box(0, y, r.long * scale, r.wide * scale), middle: Point = [(r.long * scale) / 2, y + (r.wide * scale) / 2], [, b, c, d] = at;
    return { areas: [{ points: at, look: 'base' }], lines: closed(at, 'side', [r.long, r.wide, r.long, r.wide]), labels: [label(name, middle, true), beside(`กว้าง ${numberText(r.wide)}`, b, c, middle), beside(`ยาว ${numberText(r.long)}`, c, d, middle)] };
  };
  const [a, b] = [one(first, `${s.call}แรก`, 0), one(second, `${s.call}ที่สอง`, down)];
  return { scale, areas: [...a.areas, ...b.areas], lines: [...a.lines, ...b.lines], labels: [...a.labels, ...b.labels] };
}
/** Squares on the three sides, cut into cells to be counted: the one on the slanting side leans with it. */
function squares({ base, high, slant }: ShapeOf<'right'>): Parts {
  const scale = fit(base + 2 * high, high + 2 * base, 240, 250), at = (x: number, y: number): Point => [x * scale, -y * scale], count = (n: number): string => `${numberText(n)} × ${numberText(n)} = ${numberText(n * n)}`;
  const tilted = (u: number, v: number): Point => at((base * (slant - u)) / slant + (high * v) / slant, (high * u) / slant + (base * v) / slant), leaning: Point[] = [tilted(0, 0), tilted(slant, 0), tilted(slant, slant), tilted(0, slant)];
  return {
    scale,
    areas: [{ points: box(0, 0, base * scale, base * scale), look: 'base' }, { points: box(-high * scale, -high * scale, high * scale, high * scale), look: 'base' }, { points: leaning, look: 'base' }, { points: [at(0, 0), at(base, 0), at(0, high)], look: 'strong' }],
    lines: [
      ...grid(0, 0, base, base, scale), ...grid(-high * scale, -high * scale, high, high, scale), ...range(slant - 1).flatMap((i): Line[] => [{ from: tilted(i + 1, 0), to: tilted(i + 1, slant), look: 'thin' }, { from: tilted(0, i + 1), to: tilted(slant, i + 1), look: 'thin' }]),
      ...closed(box(0, 0, base * scale, base * scale), 'side'), ...closed(box(-high * scale, -high * scale, high * scale, high * scale), 'side'), ...closed(leaning, 'side', [slant, slant, slant, slant]),
    ],
    labels: [label(count(high), [(-high * scale) / 2, HIGH / 2 + GAP], true), label(count(base), [base * scale + widthOf(count(base)) / 2 + GAP, (base * scale) / 2], true), label(count(slant), [tilted(slant, slant / 2)[0] - widthOf(count(slant)) / 2 - 16, tilted(slant, slant / 2)[1] - HIGH / 2], true)],
  };
}
function right(s: ShapeOf<'right'>): Parts {
  if (s.squares) return squares(s);
  const scale = fit(s.base, s.high, 160, 150), [B, H] = [s.base * scale, s.high * scale], low: Point = [0, 0], foot: Point = [B, 0], top: Point = [B, -H], name = rightNames(s), inside: Point = [(2 * B) / 3, -H / 3];
  const text = (key: 'base' | 'high' | 'slant', n: number): string => (s.scene === undefined && s.bare !== true && key !== 'slant' ? (hides(s.hide, key) ? '?' : numberText(n)) : shown(name[key], n, hides(s.hide, key), s.bare)), slant: Line = { from: low, to: top, look: 'side', far: s.slant };
  const base = beside(text('base', s.base), low, foot, inside), high = beside(text('high', s.high), top, foot, inside), across = onLine(text('slant', s.slant), { ...slant, look: 'walk' });
  if (s.scene === 'field') return { scale, areas: [{ points: box(0, -H, B, H), look: 'base' }], lines: [...closed(box(0, -H, B, H), 'side', [s.base, s.high, s.base, s.high]), across.line, ...corner(foot, low, top)], labels: [base, high, across.label] };
  // The ground and the wall run on past the corner, so they read as ground and wall.
  const stands = s.scene === 'ladder' || s.scene === 'pole', beyond: Line[] = stands ? [{ from: [-14, 0], to: low, look: 'side' }, ...(s.scene === 'ladder' ? [{ from: top, to: [B, -H - 16], look: 'side' } as const] : [{ from: foot, to: [B + 14, 0], look: 'side' } as const])] : [];
  return { scale, areas: [{ points: [low, foot, top], look: 'base' }], lines: [{ from: low, to: foot, look: 'side', far: s.base }, { from: foot, to: top, look: 'side', far: s.high }, stands ? { ...slant, look: 'walk' } : slant, ...beyond, ...corner(foot, low, top)], labels: [base, high, beside(text('slant', s.slant), low, top, inside)] };
}
const STEP: Record<Direction, Point> = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };
function route(s: ShapeOf<'route'>): Parts {
  const raw = s.legs.reduce<Point[]>((at, l) => { const [x, y] = at[at.length - 1] ?? [0, 0], [dx, dy] = STEP[l.to]; return [...at, [x + dx * l.far, y + dy * l.far]]; }, [[0, 0]]);
  const [xs, ys] = [raw.map((p) => p[0]), raw.map((p) => p[1])], scale = fit(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 150, 150), at = raw.map(([x, y]): Point => [x * scale, y * scale]), start = at[0] ?? [0, 0], end = at[at.length - 1] ?? start, turn = at[1] ?? start;
  const away = (text: string, from: Point, to: Direction, sign: 1 | -1): Label => { const [dx, dy] = STEP[to]; return label(text, [from[0] + sign * dx * (widthOf(text) / 2 + 9), from[1] + sign * dy * (HIGH / 2 + 7)], true); };
  // After a last leg up or down the straight line may leave the end on that side, so the word stands beside it.
  const aside = (text: string): Label => label(text, [end[0] + Math.sign(end[0] - start[0]) * (widthOf(text) / 2 + 9), end[1] + STEP[last][1] * 9], true);
  const [first, last] = [s.legs[0]?.to ?? 'north', s.legs[s.legs.length - 1]?.to ?? 'north'], middle: Point = mid(start, end);
  return {
    scale, dots: [start, end],
    lines: [...s.legs.map((l, i): Line => ({ from: at[i] ?? start, to: at[i + 1] ?? end, look: 'walk', arrow: true, far: l.far })), { from: start, to: end, look: 'dash', far: s.straight }, ...at.slice(1, -1).flatMap((p, i) => corner(p, at[i] ?? start, at[i + 2] ?? end))],
    labels: [away('เริ่ม', start, first, -1), STEP[last][1] === 0 ? away('จบ', end, last, 1) : aside('จบ'), ...s.legs.map((l, i) => beside(`${directionName(l.to)} ${numberText(l.far)}`, at[i] ?? start, at[i + 1] ?? end, i === 0 ? middle : mid(start, at[i] ?? end), 9)), beside(shown('ทางตรง', s.straight, hides(s.hide, 'straight')), start, end, turn)],
  };
}
function triangle(s: ShapeOf<'triangle'>): Parts {
  const scale = fit(s.base, s.high, s.slant === undefined ? 190 : 130, 140), [B, H] = [s.base * scale, s.high * scale], left: Point = [0, 0], end: Point = [B, 0], top: Point = [s.foot * scale, -H], foot: Point = [s.foot * scale, 0], inside: Point = [B / 2, -H / 3];
  const high = shown('สูง', s.high, hides(s.hide, 'high')), half = widthOf(high) / 2 + 5, height: Line = { from: top, to: foot, look: 'dash', far: s.high };
  // The words stand on the height itself where the triangle is wide enough, lower down in a narrow one, and outside it otherwise.
  const share = [0.55, 0.62, 0.7, 0.78].find((t) => { const roof = t - HIGH / 2 / H; return Math.min(top[0] * roof, (B - top[0]) * roof) >= half && (1 - t) * H > HIGH / 2 + 12; }), on = share === undefined ? undefined : onLine(high, height, share);
  const base = shown('ฐาน', s.base, hides(s.hide, 'base')), slant = s.slant === undefined ? [] : [beside(`เอียง ${numberText(s.slant)}`, left, top, inside), beside(`เอียง ${numberText(s.slant)}`, top, end, inside)];
  const apart = on === undefined ? measure([Math.max(B, ...slant.map((l) => l.at[0] + l.wide / 2)) + 14, -H], [{ far: s.high, text: high }], scale, 'right') : undefined, parts = s.split ? measure([0, 14], [{ far: s.foot, text: numberText(s.foot) }, { far: s.base - s.foot, text: numberText(s.base - s.foot) }], scale, 'below') : undefined;
  return {
    scale,
    areas: [...(s.box ? [{ points: box(0, -H, B, H), look: 'empty' as const }] : []), { points: [left, end, top], look: 'strong' }],
    lines: [...(s.box ? closed(box(0, -H, B, H), 'thin') : []), ...closed([left, end, top], 'side', [s.base]), on?.line ?? height, ...(s.foot > 0 && s.foot < s.base ? corner(foot, end, top) : []), ...(apart?.lines ?? []), ...(parts?.lines ?? [])],
    labels: [parts === undefined ? beside(base, left, end, inside) : label(base, [B / 2, 14 + 2 * HIGH + 8]), ...(on === undefined ? apart?.labels ?? [] : [on.label]), ...slant, ...(parts?.labels ?? [])],
  };
}
function parallelogram(s: ShapeOf<'parallelogram'>): Parts {
  const lean = Math.sqrt(s.slant ** 2 - s.high ** 2), scale = fit(s.base + lean, s.high, 200, 110), [B, H, D] = [s.base * scale, s.high * scale, lean * scale], points: Point[] = [[0, 0], [B, 0], [B + D, -H], [D, -H]], foot: Point = [D, 0], top: Point = [D, -H], middle: Point = [(B + D) / 2, -H / 2];
  const high = shown('สูง', s.high, false, s.bare), ends: Label[] = s.moved ? [label('ตัด', [D / 2, HIGH / 2 + GAP], true), label('ต่อ', [B + D / 2, HIGH / 2 + GAP], true)] : [];
  return {
    scale,
    areas: s.moved ? [{ points: [[0, 0], foot, top], look: 'empty' }, { points: [foot, [B, 0], [B + D, -H], top], look: 'base' }, { points: [[B, 0], [B + D, 0], [B + D, -H]], look: 'strong' }] : [{ points, look: 'base' }],
    lines: [...closed(points, 'side', [s.base, s.slant, s.base, s.slant]).map((l, i): Line => (s.moved && i === 3 ? { ...l, look: 'dash' } : l)), { from: top, to: foot, look: s.moved ? 'side' : 'dash', far: s.high }, ...corner(foot, [B, 0], top), ...(s.moved ? [{ from: [B, 0], to: [B + D, 0], look: 'side' } as const, { from: [B + D, 0], to: [B + D, -H], look: 'side' } as const] : [])],
    labels: [label(shown('ฐาน', s.base, false, s.bare), [s.moved ? (B + D) / 2 : B / 2, HIGH / 2 + GAP]), label(high, [D + widthOf(high) / 2 + GAP, -H / 2]), beside(shown('เอียง', s.slant, false, s.bare), [0, 0], top, middle), ...ends],
  };
}
function trapezium(s: ShapeOf<'trapezium'>): Parts {
  const widest = Math.max(s.top, s.bottom), scale = fit(widest, s.high, 180, 120), [T, B, H] = [s.top * scale, s.bottom * scale, s.high * scale], [tx, bx] = [(widest * scale - T) / 2, (widest * scale - B) / 2], at: [Point, Point, Point, Point] = [[bx, 0], [bx + B, 0], [tx + T, -H], [tx, -H]], [a, b, c, d] = at, middle: Point = [(widest * scale) / 2, -H / 2], out = measure([widest * scale + 14, -H], [{ far: s.high, text: `สูง ${numberText(s.high)}` }], scale, 'right');
  return { scale, areas: [{ points: [a, b, c], look: 'strong' }, { points: [a, c, d], look: 'base' }], lines: [...closed(at, 'side', [s.bottom]), { from: a, to: c, look: 'dash' }, { from: c, to: d, look: 'side', far: s.top }, ...out.lines], labels: [beside(`ล่าง ${numberText(s.bottom)}`, a, b, middle), beside(`บน ${numberText(s.top)}`, c, d, middle), ...out.labels] };
}
function circle(s: ShapeOf<'circle'>): Parts {
  const R = s.square ? 78 : 92, scale = R / s.radius, centre: Point = [0, 0], edge: Point = [R, 0], radius = shown('รัศมี', s.radius, hides(s.hide, 'radius'), s.bare), across = shown(s.half ? 'ด้านตรง' : 'เส้นผ่านศูนย์กลาง', s.radius * 2, hides(s.hide, 'diameter'), s.bare), above = HIGH / 2 + GAP;
  if (s.half) return { scale, rounds: [{ at: centre, r: R, look: 'base', half: true }], lines: [{ from: [-R, 0], to: edge, look: 'side', far: 2 * s.radius }, ...(s.show === 'diameter' ? [] : [{ from: centre, to: [0, -R], look: 'walk', far: s.radius } as const])], dots: [centre], labels: [...(s.show === 'radius' ? [] : [label(across, [0, above])]), ...(s.show === 'diameter' ? [] : [label(radius, [widthOf(radius) / 2 + GAP, -R / 2])])] };
  if (s.square) return { scale, areas: [{ points: box(-R, -R, 2 * R, 2 * R), look: 'empty' }], rounds: [{ at: centre, r: R, look: 'strong' }], lines: [...closed(box(-R, -R, 2 * R, 2 * R), 'side', range(4).map(() => 2 * s.radius)), { from: [0, -R], to: [0, R], look: 'thin' }, { from: [-R, 0], to: centre, look: 'thin' }, { from: centre, to: edge, look: 'walk', far: s.radius }], dots: [centre], labels: [label(radius, [R / 2, -above]), ...[-R / 2, R / 2].map((x) => label(numberText(s.radius), [x, -R - above])), ...[-R / 2, R / 2].map((y) => label(numberText(s.radius), [-R - widthOf(numberText(s.radius)) / 2 - GAP, y]))] };
  if (s.show === 'radius') return { scale, rounds: [{ at: centre, r: R, look: 'base' }], lines: [{ from: centre, to: edge, look: 'walk', far: s.radius }], dots: [centre], labels: [label(radius, [R / 2, -above])] };
  const tip: Point = [R * Math.cos(1), R * Math.sin(1)];
  return { scale, rounds: [{ at: centre, r: R, look: 'base' }], lines: [{ from: [-R, 0], to: edge, look: s.show === 'both' ? 'side' : 'walk', far: 2 * s.radius }, ...(s.show === 'both' ? [{ from: centre, to: tip, look: 'walk', far: s.radius } as const] : [])], dots: [centre], labels: [label(across, [0, -above - 4]), ...(s.show === 'both' ? [beside(radius, centre, tip, edge)] : [])] };
}
function wheel(s: ShapeOf<'wheel'>): Parts {
  const turn = turnOf(s), scale = 250 / (turn + 2 * s.radius), [R, T] = [s.radius * scale, turn * scale], name = s.show === 'radius' ? `รัศมี ${numberText(s.radius)}` : `เส้นผ่านศูนย์กลาง ${numberText(s.radius * 2)}`, spoke: Line = { from: [0, -2 * R], to: [0, s.show === 'radius' ? -R : 0], look: 'walk', far: s.show === 'radius' ? s.radius : s.radius * 2 };
  const ticks = s.ticks ? measure([0, 14], [...['เส้นที่ 1', '2', '3'].map((text) => ({ far: 2 * s.radius, text })), { far: turn - 6 * s.radius, text: '' }], scale, 'below') : undefined, low = ticks === undefined ? 0 : 36;
  return {
    scale, dots: [[0, 0], [T, 0]],
    rounds: [{ at: [0, -R], r: R, look: 'base' }, { at: [T, -R], r: R, look: 'empty', dashed: true }],
    lines: [{ from: [0, 0], to: [T, 0], look: 'walk', arrow: true, far: turn }, spoke, ...(ticks?.lines ?? [])],
    labels: [label(name, [widthOf(name) / 2 - R, -2 * R - HIGH / 2 - GAP]), label(shown('หนึ่งรอบ', turn, hides(s.hide, 'turn')), [T / 2, low + HIGH / 2 + GAP + 2], true), ...(ticks?.labels ?? [])],
  };
}
function ring(s: ShapeOf<'ring'>): Parts {
  const { inner, outer } = bothOf(s), b = s.band, scale = fit(outer.long, outer.wide, s.both ? 138 : 173, 150), [L, W, at] = [outer.long * scale, outer.wide * scale, b * scale], hole = box(at, at, inner.long * scale, inner.wide * scale), around = box(0, 0, L, W), inside = s.path === 'outside' || s.both === true, outside = s.path === 'inside' || s.both === true;
  const row = (middle: number, name: string): { far: number; text: string }[] => [{ far: b, text: numberText(b) }, { far: middle, text: inside ? `${name} ${numberText(middle)}` : '' }, { far: b, text: numberText(b) }];
  const plans = [measure([0, -12], row(inner.long, 'ยาว'), scale, 'above'), measure([-12, 0], row(inner.wide, 'กว้าง'), scale, 'left'), ...(outside ? [measure([0, W + 12], [{ far: outer.long, text: `ยาว ${numberText(outer.long)}` }], scale, 'below'), measure([L + 12, 0], [{ far: outer.wide, text: `กว้าง ${numberText(outer.wide)}` }], scale, 'right')] : [])];
  return {
    scale,
    areas: [{ points: around, look: 'strong' }, ...(s.corners ? [[0, 0], [L - at, 0], [L - at, W - at], [0, W - at]].map(([x = 0, y = 0]) => ({ points: box(x, y, at, at), look: 'corner' as const })) : []), { points: hole, look: 'empty' }],
    lines: [...(s.grid ? grid(0, 0, outer.long, outer.wide, scale) : []), ...(s.corners ? [at, W - at].map((y): Line => ({ from: [0, y], to: [L, y], look: 'thin' })) : []), ...(s.corners ? [at, L - at].map((x): Line => ({ from: [x, 0], to: [x, W], look: 'thin' })) : []), ...closed(around, 'side', [outer.long, outer.wide, outer.long, outer.wide]), ...closed(hole, 'side', [inner.long, inner.wide, inner.long, inner.wide]), ...plans.flatMap((p) => p.lines)],
    labels: plans.flatMap((p) => p.labels),
  };
}
function rings(s: ShapeOf<'rings'>): Parts {
  const R = 92, scale = R / s.outer, r = s.inner * scale, path = s.outer - s.inner, low = R + 12, guide = (x: number, to: number): Line => ({ from: [x, 0], to: [x, to], look: 'dash' });
  const near = measure([0, low], [{ far: s.inner, text: `รัศมี ${numberText(s.inner)}` }, ...(s.band ? [{ far: path, text: numberText(path) }] : [])], scale, 'below'), whole = measure([0, low + 36], [{ far: s.outer, text: shown('รัศมี', s.outer, hides(s.hide, 'outer')) }], scale, 'below');
  return { scale, rounds: [{ at: [0, 0], r: R, look: 'strong' }, { at: [0, 0], r, look: 'empty' }], lines: [guide(0, low), guide(r, low), guide(R, low), { from: [0, 0], to: [R, 0], look: 'walk', far: s.outer }, ...near.lines, ...whole.lines], dots: [[0, 0]], labels: [...near.labels, ...whole.labels] };
}
function cut(s: ShapeOf<'cut'>): Parts {
  const scale = fit(s.long, s.wide, s.place === 'inside' ? 210 : 170, 150), [L, W, l, w] = [s.long, s.wide, s.cut.long, s.cut.wide].map((n) => n * scale) as [number, number, number, number], middle: Point = [L / 2, W / 2], name = s.upright ? 'สูง' : 'กว้าง', n = s.count ?? 1;
  const around = box(0, 0, L, W), [a, b, , d] = around, size = `${numberText(s.cut.wide)} × ${numberText(s.cut.long)}`;
  if (s.place === 'inside') {
    const space = (L - n * l) / (n + 1), holes = range(n).map((i) => box(space + i * (space + l), (W - w) / 2, l, w));
    return { scale, areas: [{ points: around, look: 'strong' }, ...holes.map((points) => ({ points, look: 'empty' as const }))], lines: [...closed(around, 'side', [s.long, s.wide, s.long, s.wide]), ...holes.flatMap((h) => closed(h, 'side', [s.cut.long, s.cut.wide, s.cut.long, s.cut.wide]))], labels: [beside(`${name} ${numberText(s.wide)}`, b, around[2], middle), beside(`ยาว ${numberText(s.long)}`, around[2], d, middle), ...holes.map((h) => label(size, mid(h[0], h[2])))] };
  }
  const [x, y] = [L - l, W - w], gone = box(x, y, l, w), points: Point[] = [a, b, [L, y], [x, y], [x, W], d], ell = closed(points, 'side', [s.long, s.wide - s.cut.wide, s.cut.long, s.cut.wide, s.long - s.cut.long, s.wide]);
  return {
    scale, areas: [{ points, look: 'strong' }, { points: gone, look: 'empty' }],
    lines: [...(s.grid ? grid(0, 0, s.long, s.wide, scale) : []), ...ell, { from: [L, y], to: [L, W], look: 'dash' }, { from: [x, W], to: [L, W], look: 'dash' }],
    labels: [beside(`ยาว ${numberText(s.long)}`, a, b, middle), beside(`${name} ${numberText(s.wide)}`, a, d, middle), beside(numberText(s.cut.wide), [L, y], [L, W], middle), beside(numberText(s.cut.long), [x, W], [L, W], middle)],
  };
}
/** Drawn slantwise: the front keeps its scale, the width runs back at half of it. */
function crate(s: ShapeOf<'box'>): Parts {
  const high = s.high ?? (s.water ?? 1) * 1.35, [cos, sin] = [0.42, 0.3], scale = fit(s.long + s.wide * cos, high + s.wide * sin, s.high === undefined || s.water === undefined ? 170 : 158, 150), [L, H, dx, dy] = [s.long * scale, high * scale, s.wide * cos * scale, -s.wide * sin * scale];
  const at = (x: number, y: number, z: number): Point => [x * scale + z * cos * scale, -y * scale - z * sin * scale], front = (y: number): Point[] => [at(0, 0, 0), at(s.long, 0, 0), at(s.long, y, 0), at(0, y, 0)], side = (y: number): Point[] => [at(s.long, 0, 0), at(s.long, 0, s.wide), at(s.long, y, s.wide), at(s.long, y, 0)], top = (y: number): Point[] => [at(0, y, 0), at(s.long, y, 0), at(s.long, y, s.wide), at(0, y, s.wide)];
  const c = s.cell, cuts = (n: number): number[] => (c === undefined ? [] : range(Math.round(n / c) - 1).map((i) => (i + 1) * c)), thin = (from: Point, to: Point): Line => ({ from, to, look: 'thin' });
  const cells = [...cuts(s.long).flatMap((x) => [thin(at(x, 0, 0), at(x, high, 0)), thin(at(x, high, 0), at(x, high, s.wide))]), ...cuts(high).flatMap((y) => [thin(at(0, y, 0), at(s.long, y, 0)), thin(at(s.long, y, 0), at(s.long, y, s.wide))]), ...cuts(s.wide).flatMap((z) => [thin(at(s.long, 0, z), at(s.long, high, z)), thin(at(0, high, z), at(s.long, high, z))])];
  const deep = s.high === undefined ? undefined : measure([-12, -H], [{ far: s.high, text: `${s.deep ? 'ลึก' : 'สูง'} ${numberText(s.high)}` }], scale, 'left'), level = s.water === undefined ? undefined : measure([L + dx + 12, dy - s.water * scale], [{ far: s.water, text: shown('น้ำสูง', s.water, hides(s.hide, 'water')) }], scale, 'right');
  // An open tank shows the water through its sides, so its top is not filled.
  const water: Area[] = s.water === undefined ? [] : [{ points: top(s.water), look: 'water' }, { points: front(s.water), look: 'water' }, { points: side(s.water), look: 'water' }];
  return {
    scale,
    areas: [{ points: front(high), look: 'base' }, { points: side(high), look: 'side' }, { points: top(high), look: s.water === undefined ? 'top' : 'empty' }, ...water, ...(s.layer ? [{ points: front(c ?? 1), look: 'strong' as const }, { points: side(c ?? 1), look: 'strong' as const }] : [])],
    lines: [...cells, ...closed(front(high), 'side', [s.long, high, s.long, high]), ...closed(side(high), 'side'), ...closed(top(high), 'side'), ...(s.water === undefined ? [] : closed(top(s.water), 'thin')), ...(deep?.lines ?? []), ...(level?.lines ?? [])],
    labels: [label(`ยาว ${numberText(s.long)}`, [L / 2, HIGH / 2 + GAP]), beside(`กว้าง ${numberText(s.wide)}`, at(s.long, 0, 0), at(s.long, 0, s.wide), at(0, high, 0)), ...(deep?.labels ?? []), ...(level?.labels ?? [])],
  };
}

function partsOf(s: Shape): Parts {
  switch (s.kind) {
    case 'rect': return rect(s);
    case 'two': return two(s);
    case 'right': return right(s);
    case 'route': return route(s);
    case 'triangle': return triangle(s);
    case 'parallelogram': return parallelogram(s);
    case 'trapezium': return trapezium(s);
    case 'circle': return circle(s);
    case 'wheel': return wheel(s);
    case 'ring': return ring(s);
    case 'rings': return rings(s);
    case 'cut': return cut(s);
    case 'box': return crate(s);
  }
}

/** The whole drawing, moved so that its top left corner is at zero with room for the thickness of its lines. */
export function shapeGeometry(s: Shape): Drawing {
  const { scale, areas = [], rounds = [], lines = [], dots = [], labels = [] } = partsOf(s), pad = 4;
  const ends: Point[] = [...areas.flatMap((a) => a.points), ...lines.flatMap((l) => [l.from, l.to]), ...dots, ...rounds.flatMap(({ at: [x, y], r, half }): Point[] => [[x - r, y - r], [x + r, half ? y : y + r]]), ...labels.flatMap(({ at: [x, y], wide, high }): Point[] => [[x - wide / 2, y - high / 2], [x + wide / 2, y + high / 2]])];
  const [xs, ys] = [ends.map((p) => p[0]), ends.map((p) => p[1])], [left, top] = [Math.min(...xs) - pad, Math.min(...ys) - pad], to = ([x, y]: Point): Point => [x - left, y - top];
  const known = knownText(s), units = s.unit === undefined || s.unit === 'เท่า' || ('bare' in s && s.bare) ? null : `ความยาวในรูปเป็น${s.unit}`;
  return {
    width: Math.ceil(Math.max(...xs) + pad - left), height: Math.ceil(Math.max(...ys) + pad - top), scale,
    areas: areas.map((a) => ({ ...a, points: a.points.map(to) })), rounds: rounds.map((r) => ({ ...r, at: to(r.at) })), lines: lines.map((l) => ({ ...l, from: to(l.from), to: to(l.to) })), dots: dots.map(to), labels: labels.map((l) => ({ ...l, at: to(l.at) })),
    caption: [known, units].filter((c) => c !== null),
  };
}

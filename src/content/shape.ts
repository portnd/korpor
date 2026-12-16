import { z } from 'zod';

/**
 * A drawing of the figure a geometry question is about. The author gives lengths only: scale, labels and the spoken
 * description are made from them, so a drawing can never say something its numbers do not.
 */
const far = z.number().positive().max(2000);
const unit = z.enum(['เมตร', 'เซนติเมตร', 'กิโลเมตร', 'เท่า']).optional();
const on = z.literal(true).optional();
/** Lengths the learner has to find: drawn and spoken as not known. */
const hide = <const T extends readonly [string, ...string[]]>(names: T) => z.array(z.enum(names)).min(1).max(2).optional();
const PI = { '22/7': 22 / 7, '3.14': 3.14 } as const;
const pi = z.enum(['22/7', '3.14']);
const sides = z.strictObject({ wide: far, long: far });
const DIRECTIONS = { north: 'เหนือ', east: 'ตะวันออก', south: 'ใต้', west: 'ตะวันตก' } as const;
export type Direction = keyof typeof DIRECTIONS;

const same = (a: number, b: number): boolean => Math.abs(a - b) < 1e-6 * Math.max(1, a, b);
const whole = (...all: readonly number[]): boolean => all.every((n) => Number.isInteger(n));
const tidy = (n: number): number => Number(n.toFixed(4));
const isUpDown = (d: Direction): boolean => d === 'north' || d === 'south';

export const shapeSchema = z.discriminatedUnion('kind', [
  /** A room, a field, a wall. `walk` goes round the edge, `knows` is what the question gives in place of a side. */
  z.strictObject({ kind: z.literal('rect'), unit, ...sides.shape, /** A wall: its short side is a height. */ upright: on, grid: on, fill: z.enum(['all', 'half', 'one']).optional(), walk: on, knows: z.enum(['area', 'edge']).optional(), hide: hide(['wide', 'long']) })
    .refine((s) => s.grid === undefined || (whole(s.wide, s.long) && Math.max(s.wide, s.long) <= 12 && s.hide === undefined), 'a grid needs whole sides up to 12, all of them shown')
    .refine((s) => s.fill !== 'one' || s.grid === true, 'one square is filled only in a grid')
    .refine((s) => s.knows === undefined || s.hide?.length === 1, 'a known area or edge stands in place of one side'),
  /** Two rectangles at one scale. */
  z.strictObject({ kind: z.literal('two'), unit, /** What they are, such as "ห้อง". */ call: z.string().regex(/^[ก-๙]{2,12}$/), first: sides, second: sides }),
  z.strictObject({ kind: z.literal('right'), unit, base: far, high: far, slant: far, scene: z.enum(['ladder', 'pole', 'ramp', 'field']).optional(), /** The squares on the three sides. */ squares: on, /** Names only, no numbers. */ bare: on, hide: hide(['base', 'high', 'slant']) })
    .refine((s) => same(s.base ** 2 + s.high ** 2, s.slant ** 2), 'base² + high² must be slant²')
    .refine((s) => s.squares === undefined || (whole(s.base, s.high, s.slant) && s.slant <= 5 && s.hide === undefined), 'squares are counted, so the sides are small, whole and shown'),
  /** A walk with turns, and the straight way back to the start. */
  z.strictObject({ kind: z.literal('route'), unit, legs: z.array(z.strictObject({ to: z.enum(['north', 'east', 'south', 'west']), far })).min(2).max(3), straight: far, hide: hide(['straight']) })
    .refine((s) => s.legs.every((l, i) => i === 0 || isUpDown(l.to) !== isUpDown(s.legs[i - 1]?.to ?? l.to)), 'every turn is a right angle')
    .refine((s) => { const { x, y } = endOf(s.legs); return x !== 0 && y !== 0 && same(x ** 2 + y ** 2, s.straight ** 2); }, 'the straight way must fit the legs'),
  /** `foot` is how far along the base the height stands. */
  z.strictObject({ kind: z.literal('triangle'), unit, base: far, high: far, foot: z.number().min(0), /** Both slanting sides, when the question gives them. */ slant: far.optional(), box: on, /** Prints the two parts of the base. */ split: on, knows: z.literal('area').optional(), hide: hide(['base', 'high']) })
    .refine((s) => s.foot <= s.base, 'the height must stand on the base')
    .refine((s) => s.slant === undefined || (same(s.foot * 2, s.base) && same(s.foot ** 2 + s.high ** 2, s.slant ** 2)), 'two equal slanting sides must fit the base and the height')
    .refine((s) => s.split === undefined || (s.foot > 0 && s.foot < s.base && s.hide === undefined), 'a split base has two parts, both shown')
    .refine((s) => s.knows === undefined || s.hide?.length === 1, 'a known area stands in place of one side'),
  z.strictObject({ kind: z.literal('parallelogram'), unit, base: far, high: far, slant: far, /** Cuts one end off and puts it on the other. */ moved: on, bare: on })
    .refine((s) => s.slant > s.high, 'the slanting side is longer than the height'),
  /** Two triangles along the slanting cut. */
  z.strictObject({ kind: z.literal('trapezium'), unit, top: far, bottom: far, high: far })
    .refine((s) => s.top !== s.bottom, 'top and bottom must differ'),
  z.strictObject({ kind: z.literal('circle'), unit, radius: far, show: z.enum(['radius', 'diameter', 'both']), half: on, /** The square around it, cut in four. */ square: on, bare: on, knows: z.enum(['area', 'edge']).optional(), pi: pi.optional(), hide: hide(['radius', 'diameter']) })
    .refine((s) => (s.knows === undefined) === (s.pi === undefined) && (s.knows === undefined || s.hide !== undefined), 'a known area or edge needs its π and a length to find')
    .refine((s) => (s.hide ?? []).every((h) => s.show === 'both' || s.show === h), 'only a drawn length can be hidden')
    .refine((s) => s.half === undefined || (s.square === undefined && s.knows === undefined), 'half a circle stands alone'),
  /** One turn of a wheel along the ground. */
  z.strictObject({ kind: z.literal('wheel'), unit, radius: far, show: z.enum(['radius', 'diameter']), pi, /** Lays the diameter along the ground: three times and a bit. */ ticks: on, hide: hide(['turn']) }),
  /** A path of one width around a rectangle, or inside it. The sides are those the question gives. */
  z.strictObject({ kind: z.literal('ring'), unit, ...sides.shape, band: far, path: z.enum(['outside', 'inside']), /** Prints the other rectangle too. */ both: on, grid: on, /** Marks the four corners. */ corners: on })
    .refine((s) => s.path === 'outside' || 2 * s.band < Math.min(s.wide, s.long), 'a path inside must leave a middle')
    .refine((s) => s.grid === undefined || whole(s.wide, s.long, s.band), 'a grid needs whole sides'),
  z.strictObject({ kind: z.literal('rings'), unit, inner: far, outer: far, /** Prints how wide the path is. */ band: on, hide: hide(['outer']) })
    .refine((s) => s.outer > s.inner, 'the outer circle is larger'),
  /** A rectangle with a piece missing: one corner, or holes inside. */
  z.strictObject({ kind: z.literal('cut'), unit, ...sides.shape, cut: sides, place: z.enum(['corner', 'inside']), count: z.number().int().min(1).max(2).optional(), upright: on, grid: on })
    .refine((s) => s.cut.wide < s.wide && s.cut.long * (s.count ?? 1) < s.long, 'the piece must be smaller than the whole')
    .refine((s) => s.count === undefined || s.place === 'inside', 'only holes are counted')
    .refine((s) => s.grid === undefined || (s.place === 'corner' && whole(s.wide, s.long, s.cut.wide, s.cut.long)), 'a grid needs whole sides and a missing corner'),
  /** A crate, a tank, a pond. A tank whose own height is not given has only `water`. */
  z.strictObject({ kind: z.literal('box'), unit, ...sides.shape, high: far.optional(), /** A pond: its height is a depth. */ deep: on, water: far.optional(), /** Side of the small boxes it is cut into. */ cell: far.optional(), /** Fills the bottom layer. */ layer: on, hide: hide(['water']) })
    .refine((s) => s.high !== undefined || s.water !== undefined, 'a box needs a height or a water level')
    .refine((s) => s.water === undefined || s.high === undefined || s.water <= s.high, 'water cannot stand above the box')
    .refine((s) => s.cell === undefined || (s.high !== undefined && whole(...[s.wide, s.long, s.high].map((n) => tidy(n / (s.cell ?? 1)))) && Math.max(s.wide, s.long, s.high) <= 12 * s.cell), 'small boxes must fill it exactly, 12 to a side at most')
    .refine((s) => s.layer === undefined || s.cell !== undefined, 'a layer is made of small boxes')
    .refine((s) => s.hide === undefined || s.water !== undefined, 'only a water level can be hidden'),
]);
export type Shape = z.infer<typeof shapeSchema>;
export type ShapeOf<K extends Shape['kind']> = Extract<Shape, { kind: K }>;

/** Where a walk ends, seen from its start: east and north count up. */
export function endOf(legs: readonly { to: Direction; far: number }[]): { x: number; y: number } {
  const along = (plus: Direction, minus: Direction): number => legs.reduce((sum, l) => sum + (l.to === plus ? l.far : l.to === minus ? -l.far : 0), 0);
  return { x: along('east', 'west'), y: along('north', 'south') };
}
export const directionName = (d: Direction): string => DIRECTIONS[d];
/** One turn of a wheel, worked out with the π the question gives. */
export const turnOf = (s: ShapeOf<'wheel'>): number => tidy(2 * PI[s.pi] * s.radius);
/** The rectangle inside a path and the one around it. */
export function bothOf({ wide, long, band, path }: ShapeOf<'ring'>): { inner: z.infer<typeof sides>; outer: z.infer<typeof sides> } {
  const given = { wide, long }, by = path === 'outside' ? 2 * band : -2 * band, other = { wide: tidy(wide + by), long: tidy(long + by) };
  return path === 'outside' ? { inner: given, outer: other } : { inner: other, outer: given };
}
export const numberText = (n: number): string => n.toLocaleString('en-US', { maximumFractionDigits: 4 });

/** What the names of the sides are in each scene of a right-angled triangle. */
export function rightNames({ scene, base, high }: ShapeOf<'right'>): { base: string; high: string; slant: string } {
  if (scene === 'ladder') return { base: 'พื้น', high: 'กำแพง', slant: 'บันได' };
  if (scene === 'pole') return { base: 'พื้น', high: 'เสา', slant: 'ลวด' };
  if (scene === 'ramp') return { base: 'พื้นราบ', high: 'สูง', slant: 'ทางลาด' };
  if (scene === 'field') return { base: base < high ? 'กว้าง' : 'ยาว', high: base < high ? 'ยาว' : 'กว้าง', slant: 'เส้นทแยง' };
  return { base: 'ติดมุมฉาก', high: 'ติดมุมฉาก', slant: 'ด้านเอียง' };
}

/** What the question gives in place of a length, printed under the drawing. */
export function knownText(s: Shape): string | null {
  if (!('knows' in s) || s.knows === undefined) return null;
  const u = s.unit ?? '', area = (n: number): string => `พื้นที่ ${numberText(tidy(n))} ตาราง${u}`, edge = (n: number): string => `ความยาวรอบ ${numberText(tidy(n))} ${u}`;
  if (s.kind === 'triangle') return area((s.base * s.high) / 2);
  if (s.kind === 'rect') return s.knows === 'area' ? area(s.wide * s.long) : edge(2 * (s.wide + s.long));
  const p = PI[s.pi ?? '22/7'];
  return s.knows === 'area' ? area(p * s.radius ** 2) : edge(2 * p * s.radius);
}

/** The drawing in words, for a learner who hears it. A length to be found is said to be unknown, never given away. */
export function tellShape(s: Shape): string {
  const u = s.unit === undefined ? '' : ` ${s.unit}`, hidden: readonly string[] = ('hide' in s ? s.hide : undefined) ?? [], bare = 'bare' in s && s.bare === true;
  const say = (name: string, n: number, key = ''): string => (bare ? name : hidden.includes(key) ? `${name}ยังไม่รู้` : `${name} ${numberText(n)}${u}`);
  const parts = ((): (string | false | undefined)[] => {
    switch (s.kind) {
      case 'rect': return ['สี่เหลี่ยมผืนผ้า', say(s.upright ? 'สูง' : 'กว้าง', s.wide, 'wide'), say('ยาว', s.long, 'long'), s.grid && `แบ่งเป็นช่อง ${numberText(s.wide)} แถว แถวละ ${numberText(s.long)} ช่อง`, s.fill === 'all' && 'ระบายสีเต็มข้างใน', s.fill === 'half' && 'ตัดทแยงจากมุมถึงมุม ระบายสีไว้ครึ่งหนึ่ง', s.fill === 'one' && 'ระบายสีไว้หนึ่งช่อง', s.walk && 'มีลูกศรเดินตามขอบครบหนึ่งรอบ'];
      case 'two': return [`${s.call}แรก`, say('กว้าง', s.first.wide), say('ยาว', s.first.long), `${s.call}ที่สอง`, say('กว้าง', s.second.wide), say('ยาว', s.second.long), 'วาดด้วยมาตราส่วนเดียวกัน'];
      case 'right': { const name = rightNames(s); return [s.scene === 'field' ? 'สี่เหลี่ยมผืนผ้ามีเส้นทแยงมุม' : 'สามเหลี่ยมมุมฉาก', say(s.scene === undefined ? 'ด้านที่ติดมุมฉาก' : name.base, s.base, 'base'), say(s.scene === undefined ? 'อีกด้านที่ติดมุมฉาก' : name.high, s.high, 'high'), say(s.scene === 'field' ? 'เส้นทแยงมุม' : name.slant, s.slant, 'slant'), s.squares && `บนแต่ละด้านมีจัตุรัสแบ่งเป็นช่อง ${[s.base, s.high, s.slant].map((n) => `${numberText(n * n)} ช่อง`).join(' ')}`]; }
      case 'route': return ['แผนที่ทางเดิน เริ่มที่จุดเริ่ม', ...s.legs.map((l) => say(`ไปทาง${l.to === 'north' || l.to === 'south' ? 'ทิศ' : ''}${directionName(l.to)}`, l.far)), say('เส้นตรงจากจุดเริ่มถึงจุดจบ', s.straight, 'straight')];
      case 'triangle': return ['สามเหลี่ยม', say('ฐาน', s.base, 'base'), say('สูง', s.high, 'high'), s.slant !== undefined && say('ด้านเอียงสองด้านยาวด้านละ', s.slant), s.split && `เส้นความสูงแบ่งฐานเป็น ${numberText(s.foot)} กับ ${numberText(tidy(s.base - s.foot))}`, s.box && 'มีสี่เหลี่ยมครอบพอดี'];
      case 'parallelogram': return ['สี่เหลี่ยมด้านขนาน', say('ฐาน', s.base), say('สูง', s.high), say('ด้านเอียง', s.slant), s.moved && 'ปลายแหลมข้างซ้ายถูกตัดไปต่อข้างขวา กลายเป็นสี่เหลี่ยมผืนผ้า'];
      case 'trapezium': return ['สี่เหลี่ยมคางหมู', say('ด้านบน', s.top), say('ด้านล่าง', s.bottom), say('สูง', s.high), 'เส้นทแยงแบ่งเป็นสามเหลี่ยมสองชิ้น'];
      case 'circle': return [s.half ? 'ครึ่งวงกลม' : 'วงกลม', s.show !== 'diameter' && say('รัศมี', s.radius, 'radius'), s.show !== 'radius' && say(s.half ? 'ด้านตรง' : 'เส้นผ่านศูนย์กลาง', s.radius * 2, 'diameter'), s.square && 'มีจัตุรัสครอบพอดี แบ่งเป็นสี่ช่อง แต่ละช่องกว้างยาวเท่ารัศมี'];
      case 'wheel': return ['วงกลมกลิ้งไปบนพื้นหนึ่งรอบ', s.show === 'radius' ? say('รัศมี', s.radius) : say('เส้นผ่านศูนย์กลาง', s.radius * 2), say('หนึ่งรอบไปได้', turnOf(s), 'turn'), s.ticks && 'ยาวเท่าเส้นผ่านศูนย์กลาง 3 เส้นต่อกัน กับอีกนิดหนึ่ง'];
      case 'ring': { const { inner, outer } = bothOf(s), pair = (name: string, r: typeof inner): string => `${name} ${say('กว้าง', r.wide)} ${say('ยาว', r.long)}`; return ['สี่เหลี่ยมผืนผ้าสองรูปซ้อนกัน', (s.both || s.path === 'outside') && pair('รูปใน', inner), (s.both || s.path === 'inside') && pair('รูปนอก', outer), say('ทางเดินระหว่างสองรูปกว้าง', s.band), s.corners && 'มุมทั้งสี่ของทางเดินระบายสีต่างออกไป']; }
      case 'rings': return ['วงกลมสองวงซ้อนกัน จุดกลางเดียวกัน', say('รัศมีวงใน', s.inner), say('รัศมีวงนอก', s.outer, 'outer'), s.band && say('ทางเดินระหว่างสองวงกว้าง', tidy(s.outer - s.inner))];
      case 'cut': return ['สี่เหลี่ยมผืนผ้า', say(s.upright ? 'สูง' : 'กว้าง', s.wide), say('ยาว', s.long), s.place === 'corner' ? 'มุมหนึ่งขาดไป' : `มีช่องว่างข้างใน${(s.count ?? 1) > 1 ? ` ${numberText(s.count ?? 1)} ช่อง ช่องละ` : ''}`, say(s.upright ? 'สูง' : 'กว้าง', s.cut.wide), say('ยาว', s.cut.long)];
      case 'box': return ['กล่องทรงสี่เหลี่ยม', say('กว้าง', s.wide), say('ยาว', s.long), s.high !== undefined && say(s.deep ? 'ลึก' : 'สูง', s.high), s.water !== undefined && say('น้ำสูง', s.water, 'water'), s.cell !== undefined && `แบ่งเป็นกล่องเล็กด้านละ ${numberText(s.cell)}${u}`, s.layer && 'ระบายสีชั้นล่างสุดไว้'];
    }
  })();
  return [...parts, knownText(s)].filter((p): p is string => typeof p === 'string').join(' ');
}

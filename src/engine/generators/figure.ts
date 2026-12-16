import type { Draft, Figure, Level, Template } from '../item.ts';
import type { Rng } from '../rng.ts';

type Attribute = 'shape' | 'count' | 'fill' | 'turn';
const SHAPES: Figure['shape'][] = ['triangle', 'square', 'pentagon', 'circle'];
const FILLS: Figure['fill'][] = ['empty', 'half', 'solid'];
const SHAPE_TH: Record<Figure['shape'], string> = { triangle: 'สามเหลี่ยม', square: 'สี่เหลี่ยม', pentagon: 'ห้าเหลี่ยม', circle: 'วงกลม', arrow: 'ลูกศร', ell: 'รูปตัวแอล' };
const FILL_TH: Record<Figure['fill'], string> = { empty: 'โปร่ง', half: 'ทึบครึ่ง', solid: 'ทึบ' };
export const describeFigure = (g: Figure): string =>
  `${SHAPE_TH[g.shape]}${FILL_TH[g.fill]} ${String(g.count)} รูป${g.shape === 'arrow' || g.shape === 'ell' ? ` หมุน ${String(g.turn)}°` : ''}`;

interface Rule { attribute: Attribute; text: string; at: (i: number) => Partial<Figure> }
const cycle = <T>(list: readonly T[], i: number): T => list[((i % list.length) + list.length) % list.length] as T;

function ruleFor(attribute: Attribute, rng: Rng): Rule {
  if (attribute === 'turn') {
    const step = rng.pick([45, 90, -90, -45]), start = rng.int(0, 7) * 45;
    return { attribute, text: `หมุน${step > 0 ? 'ตามเข็ม' : 'ทวนเข็ม'} ${String(Math.abs(step))}° ทุกครั้ง`, at: (i) => ({ turn: (((start + step * i) % 360) + 360) % 360 }) };
  }
  if (attribute === 'count') {
    const up = rng.chance(0.6);
    return rng.chance(0.5)
      ? { attribute, text: `จำนวน${up ? 'เพิ่ม' : 'ลด'}ทีละ 1`, at: (i) => ({ count: up ? i + 1 : 6 - i }) }
      : { attribute, text: 'จำนวนวนซ้ำ 1, 2, 3', at: (i) => ({ count: cycle([1, 2, 3], i) }) };
  }
  if (attribute === 'fill') {
    const order = rng.shuffle(FILLS);
    return { attribute, text: `การระบายวนซ้ำ ${order.map((x) => FILL_TH[x]).join(', ')}`, at: (i) => ({ fill: cycle(order, i) }) };
  }
  const order = rng.shuffle(SHAPES).slice(0, rng.int(2, 3));
  return { attribute, text: `รูปทรงวนซ้ำ ${order.map((x) => SHAPE_TH[x]).join(', ')}`, at: (i) => ({ shape: cycle(order, i) }) };
}

function draw(rng: Rng, level: Level): Draft | null {
  const turning = rng.chance(0.5);
  const pool: Attribute[] = turning ? ['turn', 'count', 'fill'] : ['shape', 'count', 'fill'];
  const n = level === 1 ? 1 : level <= 3 ? 2 : 3;
  const active = level === 1 ? [rng.pick(pool)] : rng.shuffle(pool).slice(0, n);
  const rules = active.map((a) => ruleFor(a, rng));
  const base: Figure = { shape: turning ? rng.pick(['arrow', 'ell'] as const) : rng.pick(SHAPES), count: rng.int(1, 2), fill: rng.pick(FILLS), turn: 0 };
  const at = (i: number): Figure => rules.reduce<Figure>((g, r) => ({ ...g, ...r.at(i) }), base);
  // Five figures show every cycle of three at least once and then begin to repeat it.
  const shown = [0, 1, 2, 3, 4].map(at), answer = at(5);
  const variants: Figure[] = [];
  for (const r of rng.shuffle(rules)) for (const i of [4, 3, 6, 2]) variants.push({ ...answer, ...r.at(i) });
  variants.push(shown[4] as Figure, { ...answer, count: answer.count === 1 ? 2 : answer.count - 1 }, { ...answer, fill: cycle(FILLS, FILLS.indexOf(answer.fill) + 1) });
  const figures: Record<string, Figure> = { [describeFigure(answer)]: answer };
  for (const v of variants) if (Object.keys(figures).length < 4 && v.count >= 1 && v.count <= 6) figures[describeFigure(v)] ??= v;
  const [correct, ...wrong] = Object.keys(figures);
  if (correct === undefined || wrong.length !== 3) return null;
  return {
    pattern: `figure.${[...active].sort().join('-')}`,
    stem: 'รูปถัดไปคือข้อใด', correct, wrong, figures,
    stimulus: { id: '', title: 'ดูลำดับรูปจากซ้ายไปขวา', figures: shown },
    steps: ['แยกดูทีละอย่าง: รูปทรง จำนวน การระบาย ทิศทาง', ...rules.map((r) => r.text), `รูปถัดไปจึงเป็น${describeFigure(answer)}`],
    trap: 'ดูทีละคุณสมบัติแล้วตัดตัวเลือก เร็วกว่าดูภาพรวมทั้งรูป',
  };
}

export const figureTemplates: Template[] = [{ id: 'figure', skill: 'figure', levels: [1, 2, 3, 4], draw, retired: true }];

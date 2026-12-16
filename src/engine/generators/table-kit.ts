import { formatNumber, type Draft, type Table } from '../item.ts';
import type { Rng } from '../rng.ts';
import { close, get, spaced, type Slip } from './problem.ts';
import { SCENES, type Place, type Scene } from './table-scenes.ts';

/** A number as printed, with a true minus sign. */
export const f = (v: number): string => formatNumber(v).replace('-', '−');
/** At most `places` decimals, and said to be rounded when it is. */
export const near = (v: number, places = 1): string => {
  const r = Math.round(v * 10 ** places) / 10 ** places;
  return close(r, v) ? f(r) : `ประมาณ ${f(r)}`;
};
/** An amount in a step: whole units, for nobody counts half a person or half a car. */
export const amount = (v: number): string => near(v, 0);
export const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);
export const plus = (list: readonly number[]): string => list.map(f).join(' + ');
export const span = (size: number): number[] => Array.from({ length: size }, (_, i) => i);

/** Data of one scene with the words to speak of it: which row, which column, what number. */
export class Sheet {
  readonly scene: Scene;
  readonly place: Place;
  readonly rows: readonly string[];
  readonly years: readonly number[];
  readonly data: readonly (readonly number[])[];
  constructor(scene: Scene, place: Place, rows: readonly string[], years: readonly number[], data: readonly (readonly number[])[]) {
    this.scene = scene; this.place = place; this.rows = rows; this.years = years; this.data = data;
  }
  get last(): number { return this.years.length - 1; }
  get rs(): number[] { return span(this.rows.length); }
  get cs(): number[] { return span(this.years.length); }
  v(r: number, c: number): number { return get(get(this.data, r), c); }
  col(c: number): number[] { return this.data.map((row) => get(row, c)); }
  row(r: number): readonly number[] { return get(this.data, r); }
  /** The rows that add up to the whole, each counted once. */
  get mains(): number[] { return this.rs; }
  /** What those rows are called together. */
  get every(): string { return 'ทุกแถว'; }
  parts(c: number): number[] { return this.mains.map((r) => this.v(r, c)); }
  total(c: number): number { return sum(this.parts(c)); }
  /** The sum of one column, as a step. */
  sumUp(c: number): string { return `รวม${this.every}ของช่อง${this.y(c)}: ${plus(this.parts(c))} = ${f(this.total(c))}`; }
  y(c: number): string { return `ปี ${String(get(this.years, c))}`; }
  name(r: number): string { return get(this.rows, r); }
  /** "แผนกทันตกรรม" */
  short(r: number): string { return `${this.scene.tag}${this.name(r)}`; }
  /** "จำนวนผู้ป่วยนอกแผนกทันตกรรม" */
  of(r: number): string { return `${this.scene.what}${this.short(r)}`; }
  /** "จำนวนผู้ป่วยนอกแผนกทันตกรรมกับจักษุรวมกัน" */
  both(a: number, b: number): string { return `${this.of(a)}กับ${this.name(b)}รวมกัน`; }
  line(r: number): string { return `แถว${this.name(r)}`; }
  /** Where the finger goes: "แถวข้าวหอมมะลิ ช่องปี 2566". */
  cell(r: number, c: number): string { return `${this.line(r)} ช่อง${this.y(c)}`; }
  /** "4,512 (แถวข้าวหอมมะลิ ช่องปี 2566)" */
  read(r: number, c: number): string { return `${f(this.v(r, c))} (${this.cell(r, c)})`; }
  table(): Table {
    return {
      caption: `${this.scene.title}${this.place.where} แยกตาม${this.scene.head} (ตัวเลขสมมติ)`, unit: this.scene.unit,
      head: [this.scene.head, ...this.years.map(String)], rows: this.rows.map((r, i) => [r, ...this.row(i).map(f)]),
    };
  }
  units(v: number): string { return `${f(v)} ${this.scene.unit}`; }
}
export const TITLE = 'ใช้ตารางนี้ตอบคำถาม';

/** One row over the years. `lean` from -1 to 1 says which way it goes; no year moves it by more than `move`, as a share. */
export function trend(rng: Rng, start: number, cols: number, move: number, lean: number): number[] {
  let v = start;
  return span(cols).map((i) => {
    if (i > 0) v *= 1 + move * Math.max(-1, Math.min(1, lean + (rng.next() - 0.5) * 0.7));
    return Math.round(v);
  });
}

export interface SheetSize { place: 0 | 1 | 2; rows: number; cols: number }
export function makeSheet(rng: Rng, { place, rows, cols }: SheetSize): Sheet {
  const { scene, at } = rng.pick(SCENES.flatMap((x) => { const p = x.places[place]; return p === null ? [] : [{ scene: x, at: p }]; })), own = at.rows ?? scene.rows;
  const must = own.filter(([name]) => name === at.must), chosen = rng.shuffle([...must, ...rng.shuffle(own.filter(([name]) => name !== at.must)).slice(0, rows - must.length)]), first = rng.int(2569 - cols - 4, 2569 - cols);
  // The rows mostly go the same way, and keep the order of size a reader knows: each stands within a tenth of its usual size.
  const wind = -0.1 + rng.next() * 0.4, size = 0.8 + rng.next() * 0.5;
  const grow = (): number[][] => chosen.map(([, weight]) => trend(rng, at.base * size * weight * (0.91 + rng.next() * 0.18), cols, at.move, wind - 0.75 + rng.next() * 1.4));
  const top = chosen.findIndex(([name]) => name === at.must);
  let data = grow();
  while (top >= 0 && data.some((row) => row.some((v, c) => v > get(get(data, top), c)))) data = grow();
  return new Sheet({ ...scene, rows: own }, at, chosen.map(([name]) => name), span(cols).map((i) => first + i), data);
}

/** How a number in the table is read: as it stands, or shortened the way people do by hand. */
export type Look = (v: number) => number;
const shorten = (how: (v: number) => number): Look => (v) => { const p = 10 ** (Math.floor(Math.log10(Math.abs(v) || 1)) - 2); return p <= 1 ? v : how(v / p) * p; };
/** 123,456 as 123,000. */
export const keep3 = shorten(Math.round);
/** 123,987 as 123,000. */
export const drop3 = shorten(Math.trunc);
/** The answer worked out in full and in three shortened ways; the third drops the same places from every number, as many as leave the largest three digits. */
export function readings(calc: (look: Look) => number): [number, number, number, number] {
  let top = 1;
  const exact = calc((v) => { top = Math.max(top, Math.abs(v)); return v; });
  const p = Math.max(1, 10 ** (Math.floor(Math.log10(top)) - 2));
  return [exact, calc(keep3), calc(drop3), calc((v) => Math.round(v / p) * p)];
}

export interface Ask {
  pattern: string;
  /** Takes "ประมาณ" when the key is rounded, else nothing. */
  stem: (about: string) => string;
  /** Works the answer out from table cells, each read through `look`. */
  calc: (look: Look) => number;
  /** The same answer by a second route. */
  again: number;
  /** The answer by routes that rounded cells make slightly different. They must lead to the key as well. */
  also?: readonly number[];
  show: (v: number) => string;
  /** Choices are printed as multiples of this. */
  step: number;
  /** The results of named mistakes, most tempting first. */
  slips: readonly Slip[];
  /** May depend on the four choices as numbers, and on whether the question says "ประมาณ". */
  steps: string[] | ((choices: readonly number[], about: boolean) => string[]);
  trap: string | ((about: boolean) => string);
  /** Least distance between two choices, as a share of the key and as a plain number. */
  rel?: number;
  low?: number;
  /** A wrong choice may be this many times the key, or this small a part of it. Seven when left out. */
  wide?: number;
  /** No choice goes above this. */
  max?: number;
  /** Results may be below zero. */
  signed?: boolean;
  /** Numbers cut to their first two digits must still land nearest the key. */
  coarse?: boolean;
}

/** How near the key every shortened reading must come, as a share of the way to the closest wrong choice. */
export const NEAR = 0.35;
/** 2,576,590 as 2,600,000. */
const keep2: Look = (v) => { const p = 10 ** (Math.floor(Math.log10(Math.abs(v) || 1)) - 1); return p <= 1 ? v : Math.round(v / p) * p; };
const onGrid = (v: number, step: number): number => Number((Math.round(v / step) * step).toFixed(3));
/** Keeps three leading digits: 198,414 is printed as 198,000. */
export const threeDigits = (v: number): number => Math.max(1, 10 ** (Math.floor(Math.log10(Math.abs(v) || 1)) - 2));

/** "ได้ประมาณ 24.3", joined the way Thai is written. */
export const tidy = (text: string): string => spaced(text).replace(/([ก-๙]) (?=ประมาณ \d)/g, '$1');

/**
 * Turns an ask into a question, or refuses it: when the second route disagrees, when shortening the numbers to three
 * digits would not lead to the key, or when fewer than three mistakes land far enough away.
 * The place of the key among the sorted choices is drawn evenly from the places the mistakes allow.
 */
export function settle(rng: Rng, a: Ask): Draft | null {
  const found = [...readings(a.calc), ...(a.also ?? [])], exact = get(found, 0);
  if (!Number.isFinite(exact) || !close(exact, a.again) || (a.signed !== true && exact <= 0)) return null;
  const key = onGrid(exact, a.step), about = close(key, exact) ? '' : 'ประมาณ', size = Math.abs(key);
  // A value halfway between two printed ones would look rounded the wrong way.
  if (key === 0 || Math.abs(exact - key) > 0.44 * a.step) return null;
  const wide = a.wide ?? 7, apart = Math.max(size * (a.rel ?? 0.08), a.low ?? 0), off = Math.max(...found.map((v) => Math.abs(v - key))), rough = a.coarse === true ? Math.abs(a.calc(keep2) - key) : 0;
  const kept: Slip[] = [];
  for (const s of a.slips) {
    const value = onGrid(s.value, a.step), share = Math.abs(value) / size;
    if (!Number.isFinite(value) || (a.signed === true ? value === 0 : value <= 0) || share > wide || share < 1 / wide || value > (a.max ?? Infinity)) continue;
    if (Math.abs(value - key) >= Math.max(apart, off / NEAR, rough / 0.45) && kept.every((k) => Math.abs(k.value - value) >= apart)) kept.push({ ...s, value });
  }
  const below = kept.filter((s) => s.value < key), above = kept.filter((s) => s.value > key);
  const open = [0, 1, 2, 3].filter((k) => below.length >= k && above.length >= 3 - k);
  if (open.length === 0) return null;
  const rank = rng.pick(open), wrong = [...below.slice(0, rank), ...above.slice(0, 3 - rank)];
  const steps = typeof a.steps === 'function' ? a.steps([key, ...wrong.map((s) => s.value)], about !== '') : a.steps;
  return {
    pattern: a.pattern, stem: spaced(a.stem(about)), correct: a.show(key), wrong: wrong.map((s) => a.show(s.value)),
    steps: steps.map((x, i) => tidy(about !== '' && i === steps.length - 1 && !x.endsWith(a.show(key)) ? `${x} ตอบ ${a.show(key)}` : x)), trap: tidy(typeof a.trap === 'function' ? a.trap(about !== '') : a.trap), why: wrong.map((s) => tidy(s.why)),
  };
}

export type Kind = (() => Ask | null)[];
/** Settles the kind of question first, then which cells it is about, so a kind with few places is asked as often as the others. */
export function firstOf(rng: Rng, kinds: readonly Kind[]): Draft | null {
  for (const kind of rng.shuffle(kinds)) for (const make of rng.shuffle(kind).slice(0, 6)) {
    const ask = make(), draft = ask === null ? null : settle(rng, ask);
    if (draft !== null) return draft;
  }
  return null;
}
export const pairs = (size: number): [number, number][] => span(size).flatMap((a) => span(size).slice(a + 1).map((b): [number, number] => [a, b]));
/** A percent as a choice: whole numbers, or one decimal in every choice alike. */
export const percentAt = (step: number) => (v: number): string => `${step < 1 ? v.toFixed(1) : f(v)}%`;
export const percent = percentAt(1);

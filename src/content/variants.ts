import type { Item } from '../engine/item.ts';
import type { Rng } from '../engine/rng.ts';
import type { Seen } from '../engine/select.ts';
import type { SkillId } from '../engine/taxonomy.ts';
import { library } from './library.ts';
import { itemTaught, type Taught } from './taught.ts';

/** A choice that speaks of the others keeps its place. */
const NAMES_OTHERS = /ทุกข้อ|ทั้งหมดข้างต้น|ไม่มีข้อ|all of the above|none of the above/i;

/** The same question with its choices in a new order, so that a key cannot be remembered by its place. Generated questions are mixed, or kept in the exam's fixed order, when they are made. */
export function shuffleChoices(item: Item, rng: Rng): Item {
  if (item.ref.startsWith('gen:') || item.choices.some((c) => NAMES_OTHERS.test(c))) return item;
  const order = rng.shuffle(item.choices.map((_, i) => i)), by = <T>(list: readonly T[]): T[] => order.map((i) => list[i] as T);
  return { ...item, choices: by(item.choices), answer: order.indexOf(item.answer), ...(item.why === undefined ? {} : { why: by(item.why) }) };
}

/** In these topics each question holds a word of its own, so another question says nothing about whether this one was kept. */
const ONE_WORD_EACH: ReadonlySet<SkillId> = new Set<SkillId>(['en-vocabulary', 'usage']);

/**
 * Another question on the same thing, the one met longest ago or never: the same fact for law, the same rule for language.
 * A review that repeats the question tests memory of the answer, not of what it taught. The question itself comes back only when there is no other.
 */
export function variantOf(item: Item, taught: Taught, seen: Seen, rng: Rng): Item {
  if (ONE_WORD_EACH.has(item.skill) || item.stimulus !== undefined) return item;
  const { byRef, facts } = library(), own = facts.get(item.ref);
  const same = rng.shuffle([...byRef.values()].filter((i) => i.ref !== item.ref && i.skill === item.skill && i.pattern === item.pattern && i.stimulus === undefined && itemTaught(i, taught)
    && (own === undefined || facts.get(i.ref)?.some((f) => own.includes(f)) === true)));
  const ago = (i: Item): number => seen.get(i.ref) ?? Infinity;
  const best = same.reduce<Item | undefined>((a, b) => (a === undefined || ago(b) > ago(a) ? b : a), undefined);
  return best === undefined || ago(best) < ago(item) ? item : best;
}

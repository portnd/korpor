import type { Item } from '../engine/item.ts';
import { pickItems, type Seen } from '../engine/select.ts';
import type { Rng } from '../engine/rng.ts';
import type { SkillId } from '../engine/taxonomy.ts';
import { drawRound, type UnitProgress } from '../engine/units.ts';
import { COMPLETE_TOPICS } from './complete.ts';
import { drawsOf, library, printedIn, unitFor, unitsOf, type LoadedUnit } from './library.ts';

/** What a learner has been taught: topics whose summary page they read, and units they have taken to the test. */
export interface Taught { pages: ReadonlySet<SkillId>; units: ReadonlySet<string> }

/** Where units teach the whole topic, its page is only a recap: opening it does not stand in for the units. */
export const taughtBy = (pagesRead: readonly SkillId[], progress: ReadonlyMap<string, UnitProgress>): Taught => ({
  pages: new Set(pagesRead.filter((k) => !COMPLETE_TOPICS.includes(k))),
  units: new Set([...progress].filter(([, p]) => p.stage > 0 || p.tries > 0).map(([id]) => id)),
});
const taken = (skill: SkillId, t: Taught): LoadedUnit[] => unitsOf(skill).filter((u) => t.units.has(u.unit.id));
export const isTaught = (skill: SkillId, t: Taught): boolean => t.pages.has(skill) || taken(skill, t).length > 0;

/** Whether one question asks something already taught. */
export function itemTaught(item: Pick<Item, 'ref' | 'skill' | 'pattern' | 'level' | 'unit'>, t: Taught): boolean {
  const unit = unitFor(item, unitsOf(item.skill));
  return t.pages.has(item.skill) || (unit !== undefined && t.units.has(unit.id));
}

/** Written questions whose method was taught; null when the topic is generated and never runs out. */
function written(skill: SkillId, t: Taught): Item[][] | null {
  const groups = library().catalog.get(skill);
  if (groups === undefined) return null;
  if (t.pages.has(skill)) return groups.map((g) => [...g]);
  return groups.map((g) => g.filter((i) => itemTaught(i, t))).filter((g) => g.length > 0);
}

/** How many questions not met yet a practice can draw from what was taught. */
export const taughtSupply = (skill: SkillId, t: Taught, seen: Seen): number =>
  !isTaught(skill, t) ? 0 : written(skill, t)?.flat().filter((i) => !seen.has(i.ref)).length ?? Infinity;

export interface TaughtRequest { skill: SkillId; count: number; difficulty: number; taught: Taught; seen: Seen; rng: Rng }
/** Practice questions on one topic that ask only what was taught. */
export function drawTaught({ skill, count, difficulty, taught, seen, rng }: TaughtRequest): Item[] {
  if (!isTaught(skill, taught)) return [];
  const own = written(skill, taught);
  if (own !== null) return pickItems({ skill, count, difficulty, seen, rng, catalog: new Map([[skill, own]]) });
  if (taught.pages.has(skill)) return pickItems({ skill, count, difficulty, seen, rng, catalog: library().catalog });
  const gates = taken(skill, taught).map(({ unit }) => ({ draws: drawsOf(unit), printed: printedIn(unit) })).filter((g) => g.draws.length > 0), out: Item[] = [];
  // The newest unit gets any questions left over after an even split.
  for (const [i, gate] of gates.entries()) {
    const share = Math.ceil((count - out.length) / (gates.length - i));
    out.push(...drawRound({ skill, count: share, ...gate, seen, rng }));
  }
  return rng.shuffle(out);
}

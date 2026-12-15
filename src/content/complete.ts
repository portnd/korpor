import type { SkillId } from '../engine/taxonomy.ts';

/** Topics whose units teach everything in `docs/CURRICULUM.md`. The content check holds them to it; elsewhere the screens say more units are coming. */
export const COMPLETE_TOPICS: readonly SkillId[] = ['symbolic', 'reading', 'en-reading', 'en-vocabulary', 'good-gov'];

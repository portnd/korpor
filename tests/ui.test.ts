import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LessonTable } from '@/ui/LessonTable';
import { nextMatch } from '@/ui/next-match';

describe('nextMatch', () => {
  const blank = (x: number | null): boolean => x === null;
  it('finds the next one after the current place', () => { expect(nextMatch([null, 1, null, null], 0, blank)).toBe(2); });
  it('goes round to the start', () => { expect(nextMatch([null, 1, 2, 3], 2, blank)).toBe(0); });
  it('returns the current place when it is the only one', () => { expect(nextMatch([1, null, 3], 1, blank)).toBe(1); });
  it('returns nothing when none match', () => { expect(nextMatch([1, 2], 0, blank)).toBeUndefined(); expect(nextMatch([], 0, blank)).toBeUndefined(); });
});

describe('LessonTable', () => {
  const html = (head: string[], rows: string[][]): string => renderToStaticMarkup(createElement(LessonTable, { head, rows }));
  it('keeps a short table as a table on a phone', () => { expect(html(['ก', 'ข'], [['1', '2']])).not.toContain('cards'); });
  it('turns a table of sentences into cards that carry the column names', () => {
    const out = html(['ส่วน', 'มีหน่วยใดบ้าง'], [['ส่วนกลาง', 'สำนักนายกรัฐมนตรี กระทรวง ทบวง กรม']]);
    expect(out).toContain('cards');
    expect(out).toContain('data-head="มีหน่วยใดบ้าง"');
  });
});

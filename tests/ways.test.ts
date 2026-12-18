import { describe, expect, it } from 'vitest';
import { everything, library, unitsOf } from '@/content/library';
import type { PlanStep } from '@/engine/daily';
import { NEW_UNIT, opensAt } from '@/engine/units';
import { backLabel, safeFrom, waysOn, withFrom, type Ended } from '@/ui/ways';

const unit = library().units[0]?.unit.id ?? '', next = library().units[1]?.unit.id ?? '', hidden = unitsOf('figure', everything())[0]?.unit.id ?? 'x';
const review: PlanStep = { kind: 'review', minutes: 4, count: 5 };
const ended = (over: Partial<Ended>): Ended => ({ planned: true, plan: null, more: false, unit: null, again: false, ...over });
const about = (over: Partial<NonNullable<Ended['unit']>>): NonNullable<Ended['unit']> => ({ id: unit, set: 'test', passed: true, rest: false, next, ...over });
const order = (e: Ended): string[] => waysOn(e).map((w) => w.to);

describe('the way back', () => {
  it('accepts only pages of ours', () => {
    for (const ok of ['/home', '/learn', '/lesson/series', `/unit/${unit}`]) expect(safeFrom(ok)).toBe(ok);
    for (const bad of [undefined, null, ['/home'], '', 'home', '//evil.example', 'https://evil.example', '/lesson/nope', '/lesson/figure', '/lesson/usage', '/unit/nope', `/unit/${hidden}`, '/session/x', '/lesson/series/x', '/home?x=1', '/lesson/constructor'])
      expect(safeFrom(bad), String(bad)).toBeNull();
  });
  it('travels with the address', () => {
    expect(withFrom('/session/1', null)).toBe('/session/1');
    expect(new URL(withFrom('/session/1', '/lesson/series'), 'http://x').searchParams.get('from')).toBe('/lesson/series');
  });
  it('names the place it leads to', () => {
    expect(backLabel('/home')).toBe('กลับหน้าวันนี้');
    expect(backLabel('/lesson/series')).toBe('กลับไปเรื่องอนุกรม');
    expect(new Set(['/home', '/learn', '/lesson/series', `/unit/${unit}`].map(backLabel)).size).toBe(4);
  });
});

describe('what comes next', () => {
  it('keeps someone on the plan on the plan', () => {
    expect(order(ended({ plan: review, again: true }))).toEqual(['plan', 'again']);
    expect(order(ended({ plan: review, unit: about({}) }))).toEqual(['plan', 'next-unit', 'drill']);
  });
  it('keeps someone exploring a topic in that topic', () => {
    expect(order(ended({ planned: false, plan: review, unit: about({}) }))).toEqual(['next-unit', 'plan', 'drill']);
    expect(order(ended({ planned: false, plan: review, again: true }))).toEqual(['again', 'plan']);
  });
  it('offers the same unit once', () => {
    expect(order(ended({ plan: { kind: 'unit', minutes: 12, unit: next, why: 'learn' }, unit: about({}) }))).toEqual(['plan', 'drill']);
  });
  it('sends a failed test to another example, and two failures to something else', () => {
    expect(order(ended({ plan: review, unit: about({ passed: false }) }))).toEqual(['another-example', 'drill']);
    expect(order(ended({ plan: review, unit: about({ passed: false, rest: true }) }))).toEqual(['plan']);
  });
  it('leads from practice to the test until the unit is passed', () => {
    expect(order(ended({ plan: review, unit: about({ set: 'drill', passed: false }) }))[0]).toBe('test');
    expect(order(ended({ plan: review, unit: about({ set: 'drill' }) }))[0]).toBe('plan');
  });
  it('offers more when the plan is done, and never pushes a three-hour mock', () => {
    expect(order(ended({ more: true }))).toEqual(['more']);
    expect(order(ended({ plan: { kind: 'mock', minutes: 180 } }))).toEqual([]);
  });
});

describe('opening a unit again', () => {
  const p = (over: object) => ({ ...NEW_UNIT, ...over });
  it('opens on the page the learner left', () => { expect([0, 3, 16].map((step) => opensAt(p({ step }), 16))).toEqual([0, 3, 16]); });
  it('opens a failed test on another example, unless the lesson is being read again', () => {
    expect(opensAt(p({ step: 16, tries: 1 }), 16)).toBe('again');
    expect(opensAt(p({ step: 4, tries: 1 }), 16)).toBe(4);
  });
  it('opens a passed unit on its status', () => { expect(opensAt(p({ step: 4, stage: 1 }), 16)).toBe(16); });
});

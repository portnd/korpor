import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { library } from '@/content/library';
import { MIN_LEVEL } from '@/engine/item';
import { predictSet } from '@/engine/predict';
import { createRng } from '@/engine/rng';
import { SKILL_IDS } from '@/engine/taxonomy';
import { questionKey } from '@/engine/generate';
import { predicted, PREDICT_COUNT } from '@/server/study';
import { levelLabel, solutionOf, WrongChoices } from '@/ui/PredictList';
import { setOf } from '@/ui/ways';

const { catalog } = library();

describe('predicted questions', () => {
  it('gives every topic a full set of hard, different questions, hardest first', () => {
    for (const skill of SKILL_IDS) {
      const set = predictSet({ skill, count: PREDICT_COUNT, rng: createRng(1), catalog });
      expect(set.length, skill).toBe(PREDICT_COUNT);
      expect(Math.min(...set.map((i) => i.level)), skill).toBeGreaterThanOrEqual(MIN_LEVEL);
      expect(new Set(set.map(questionKey)).size, skill).toBe(set.length);
      expect(set.map((i) => i.level), skill).toEqual([...set.map((i) => i.level)].sort((a, b) => b - a));
      for (const i of set) { expect(i.steps.length, i.ref).toBeGreaterThan(0); expect(i.answer).toBeGreaterThanOrEqual(0); }
    }
  });
  it('takes the top levels a topic has', () => {
    const top = (skill: (typeof SKILL_IDS)[number]): number => Math.max(...predictSet({ skill, count: PREDICT_COUNT, rng: createRng(2), catalog }).map((i) => i.level));
    expect(top('symbolic')).toBe(5);
    expect(top('series')).toBe(5);
    for (const skill of ['admin-org', 'en-grammar', 'analogy'] as const) expect(top(skill), skill).toBeGreaterThanOrEqual(4);
  });
  it('gives the same set for the same number, and another for the next', () => {
    const refs = (set: number): string[] => predicted('table', set).map((q) => q.ref);
    expect(refs(3)).toEqual(refs(3));
    expect(refs(4)).not.toEqual(refs(3));
  });
  it('carries the worked solution and the way to the unit that teaches it', () => {
    for (const q of predicted('en-grammar', 1)) {
      expect(q.steps.length).toBeGreaterThan(0);
      expect(q.learn?.href).toMatch(/^\/(unit|lesson)\//);
    }
  });
});

describe('the predicted set on screen', () => {
  const [q] = predicted('admin-org', 1);
  if (q === undefined) throw new Error('no question');
  it('names the level without numbers', () => { expect([3, 4, 5].map(levelLabel)).toEqual(['ระดับข้อสอบจริง', 'ข้อยากของข้อสอบ', 'ยากกว่าข้อสอบจริง']); });
  it('explains the choice made, or only the way when none was', () => {
    const wrong = (q.answer + 1) % q.choices.length;
    expect(solutionOf(q, null)).toMatchObject({ correct: false, why: null, answer: q.answer });
    expect(solutionOf(q, q.answer)).toMatchObject({ correct: true, why: null });
    expect(solutionOf(q, wrong).why).toBe(q.why?.[wrong] ?? null);
  });
  it('says why every wrong choice is wrong', () => {
    const html = renderToStaticMarkup(createElement(WrongChoices, { q }));
    expect(html).toContain('ตัวเลือกที่เหลือผิดเพราะอะไร');
    expect((html.match(/<li/g) ?? []).length).toBe(q.choices.length - 1);
  });
  it('takes a set number from the address only when it is a small whole number', () => {
    expect(['2', '000123', '0', '-1', '1e9', 'x', undefined, ['2'], '9999999'].map(setOf)).toEqual([2, 123, 1, 1, 1, 1, 1, 1, 1]);
  });
});

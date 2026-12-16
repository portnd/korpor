import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SKILL_IDS, SKILLS } from '@/engine/taxonomy';
import { Confetti, Hero, Scene } from '@/ui/Scene';
import { IconTile, SkillTile } from '@/ui/SkillTile';
import { applyTheme, THEME_COOKIE, themeOf } from '@/ui/theme';
import { Verdict } from '@/ui/Verdict';

const css = readFileSync(new URL('../src/app/globals.css', import.meta.url), 'utf8');
type Mode = 0 | 1;
/** Every colour of one block of the stylesheet, as [light, dark]. */
function tokens(selector: string): Map<string, [string, string]> {
  const body = css.slice(css.indexOf(`${selector} {`)).split('}')[0] ?? '', out = new Map<string, [string, string]>();
  for (const m of body.matchAll(/--([a-z-]+): (?:light-dark\((#\w+), (#\w+)\)|(#\w+));/g)) out.set(m[1] ?? '', [m[2] ?? m[4] ?? '', m[3] ?? m[4] ?? '']);
  return out;
}
const light = (hex: string): number => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string): number => { const [hi = 0, lo = 0] = [light(a), light(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

describe('colours', () => {
  const base = tokens(':root'), subjects = { analytical: base, english: new Map([...base, ...tokens("[data-subject='english']")]), civics: new Map([...base, ...tokens("[data-subject='civics']")]) };
  const TEXT = [['ink', 'paper'], ['ink', 'sheet'], ['ink', 'tint'], ['ink', 'sky'], ['ink', 'marker'], ['soft', 'paper'], ['soft', 'sheet'], ['soft', 'tint'], ['soft', 'rule'], ['print', 'paper'], ['print', 'sheet'], ['print', 'tint'], ['print-ink', 'print'], ['good', 'sheet'], ['good', 'paper'], ['good', 'good-tint'], ['ink', 'good-tint'], ['print-ink', 'good'], ['wrong', 'sheet'], ['wrong', 'paper'], ['wrong', 'wrong-tint'], ['ink', 'wrong-tint'], ['print-ink', 'wrong'], ['pencil-ink', 'pencil']] as const;
  for (const [name, t] of Object.entries(subjects)) for (const mode of [0, 1] as Mode[])
    it(`${name} ${mode === 0 ? 'light' : 'dark'}: words are easy to read on every surface`, () => {
      const of = (k: string): string => { const v = t.get(k); if (v === undefined) throw new Error(`no colour ${k}`); return v[mode]; };
      expect(TEXT.map(([a, b]) => [a, b, contrast(of(a), of(b))] as const).filter(([, , c]) => c < 4.5)).toEqual([]);
      expect(contrast(of('edge'), of('sheet')), 'box to type in').toBeGreaterThanOrEqual(3);
    });
});

describe('theme choice', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  it('is light until the learner chooses, and ignores a value it does not know', () => {
    expect([themeOf(undefined), themeOf('neon'), themeOf('dark'), themeOf('auto')]).toEqual(['light', 'light', 'dark', 'auto']);
  });
  it('paints at once and is remembered', () => {
    const doc = { documentElement: { dataset: {} as Record<string, string> }, cookie: '' };
    vi.stubGlobal('document', doc);
    applyTheme('dark');
    expect(doc.documentElement.dataset['theme']).toBe('dark');
    expect(doc.cookie).toMatch(new RegExp(`^${THEME_COOKIE}=dark; path=/; max-age=\\d+; samesite=lax$`));
  });
});

describe('drawings', () => {
  const html = (n: Parameters<typeof renderToStaticMarkup>[0]): string => renderToStaticMarkup(n);
  it('fill in as many stops as were done', () => {
    const filled = (done: number): number => html(createElement(Scene, { done })).split('stroke="var(--pencil-edge)"').length - 1;
    expect([0, 3, 7].map(filled)).toEqual([0, 3, 7]);
  });
  it('stay out of the way of a screen reader', () => {
    for (const n of [createElement(Scene), createElement(Confetti), createElement(IconTile, { icon: 'done' }), createElement(SkillTile, { skill: 'series' })]) expect(html(n)).toMatch(/^<\w+[^>]* aria-hidden="true"/);
  });
  it('drops confetti only for a finish', () => {
    const size = (party: boolean): number => html(createElement(Hero, { party, children: 'x' })).split('class="fall').length - 1;
    expect(size(false)).toBe(0);
    expect(size(true)).toBeGreaterThan(5);
  });
  it('gives every topic a tile in the colour of its subject', () => {
    const tiles = SKILL_IDS.map((skill) => html(createElement(SkillTile, { skill })));
    SKILL_IDS.forEach((k, i) => { expect(tiles[i]).toContain(`data-subject="${SKILLS[k].subject}"`); expect(tiles[i]).toMatch(/>[^<]{1,7}<\/span>$/); });
    expect(new Set(tiles).size).toBe(SKILL_IDS.length);
  });
  it('tells right from wrong by a sign as well as a colour', () => {
    const [yes, no] = [true, false].map((right) => html(createElement(Verdict, { right, children: 'x' })));
    expect(yes).toContain('text-good'); expect(no).toContain('text-wrong');
    expect(/ d="([^"]+)"/.exec(yes ?? '')?.[1]).not.toBe(/ d="([^"]+)"/.exec(no ?? '')?.[1]);
  });
});

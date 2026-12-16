/** Reads numbers and sums out of printed text, with no help from the generators. */
const NUMBER = /\d{1,3}(?:,\d{3})+|\d+/;

/** 3 × (2 + 5)² − 2³ ÷ 4, with letters read from `names` and 2a meaning 2 × a. */
export function evaluate(text: string, names: Record<string, number> = {}): number {
  const tokens = text.match(new RegExp(`${NUMBER.source}|[a-z]|[()×÷+−²³]`, 'g')) ?? [];
  let i = 0;
  const atom = (): number => {
    const t = tokens[i++];
    let v: number;
    if (t === '(') { v = sum(); if (tokens[i++] !== ')') throw new Error(`bracket in ${text}`); }
    else if (t === '−') return -atom();
    else if (t !== undefined && /^\d/.test(t)) v = Number(t.replaceAll(',', ''));
    else if (t !== undefined && t in names) v = names[t] ?? NaN;
    else throw new Error(`cannot read ${text}`);
    while (tokens[i] === '²' || tokens[i] === '³') { v **= tokens[i] === '²' ? 2 : 3; i++; }
    return v;
  };
  const product = (): number => {
    let v = atom();
    for (;;) {
      const t = tokens[i];
      if (t === '×') { i++; v *= atom(); } else if (t === '÷') { i++; v /= atom(); } else if (t !== undefined && /^[a-z]$/.test(t)) v *= atom();
      else return v;
    }
  };
  const sum = (): number => {
    let v = product();
    for (;;) { const t = tokens[i]; if (t === '+') { i++; v += product(); } else if (t === '−') { i++; v -= product(); } else return v; }
  };
  const v = sum();
  if (i !== tokens.length) throw new Error(`left over in ${text}`);
  return v;
}

/** Every printed "this = that" made of numbers only, with both sides worked out. */
export function equations(text: string): { text: string; values: number[] }[] {
  const run = new RegExp(`(?:[a-z∗⊕◇△☆☐]\\s*)?(?:(?:${NUMBER.source})|[()×÷+−=²³]|\\s)+`, 'g');
  return (text.match(run) ?? []).filter((r) => r.includes('=')).flatMap((r) => {
    const own = /^[a-z∗⊕◇△☆☐]/.test(r) ? r.slice(r.indexOf('=') + 1) : r;
    const sides = own.split('=').map((s) => s.trim()).filter((s) => s !== '');
    if (sides.length < 2) return [];
    // A bracket opened in the words before belongs to the sentence, not to the sum.
    const trimmed = sides.map((s) => ((s.match(/\(/g) ?? []).length === (s.match(/\)/g) ?? []).length ? s : s.replace(/^\(|\)$/g, '')));
    return [{ text: r.trim(), values: trimmed.map((s) => evaluate(s)) }];
  });
}
/** −1,250 as a number; 9/15 as its value. */
export const valueOf = (choice: string): number => {
  const [top, bottom] = choice.split('/').map((p) => Number(p.replace('−', '-').replaceAll(',', '')));
  return (top ?? NaN) / (bottom ?? 1);
};

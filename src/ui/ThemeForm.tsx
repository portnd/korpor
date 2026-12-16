'use client';
import { useState, type ReactNode } from 'react';
import { applyTheme, THEMES, type Theme } from './theme';

const NAMES: Record<Theme, string> = { light: 'สว่าง', dark: 'มืด', auto: 'ตามเครื่อง' };

/** Kept on this device only, and applied at once. */
export function ThemeForm({ now }: { now: Theme }): ReactNode {
  const [theme, setTheme] = useState(now);
  return (
    <fieldset>
      <legend className="mb-2 font-display text-lg font-medium">สีหน้าจอ</legend>
      <div className="grid grid-cols-3 gap-2">
        {THEMES.map((t) => <label key={t} className="flex min-h-12 items-center justify-center rounded-xl border-2 border-rule bg-sheet px-3 text-center has-checked:border-pop has-checked:bg-tint has-checked:font-semibold has-checked:text-print has-focus-visible:outline-3 has-focus-visible:outline-print"><input type="radio" name="theme" className="sr-only" checked={theme === t} onChange={() => { setTheme(t); applyTheme(t); }} />{NAMES[t]}</label>)}
      </div>
    </fieldset>
  );
}

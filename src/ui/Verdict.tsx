import type { ReactNode } from 'react';

/** Right or wrong, told by a sign and words as well as a colour. */
export function Verdict({ right, children }: { right: boolean; children: ReactNode }): ReactNode {
  return (
    <p className={`flex items-center gap-2.5 font-display text-lg font-medium ${right ? 'text-good' : 'text-wrong'}`}>
      <svg viewBox="0 0 24 24" className="land size-8 shrink-0" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="currentColor" /><path d={right ? 'M7 12.5l3.4 3.4L17 9' : 'M8 8l8 8M16 8l-8 8'} fill="none" stroke="var(--sheet)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <span>{children}</span>
    </p>
  );
}

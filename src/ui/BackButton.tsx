'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';

/** The way back at the left end of the bottom bar: one screen back, or out to `to` from the first screen of a set. */
export function BackButton({ onBack, to, busy = false }: { onBack: (() => void) | null; to: string; busy?: boolean }): ReactNode {
  return onBack === null
    ? <Link href={to} className="btn btn-plain !px-3.5">ย้อนกลับ</Link>
    : <button type="button" className="btn btn-plain !px-3.5" disabled={busy} onClick={onBack}>ย้อนกลับ</button>;
}

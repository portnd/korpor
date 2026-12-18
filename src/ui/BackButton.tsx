'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';

/** The way back at the left end of the bottom bar: one screen back, or out to `to` from the first screen of a set. */
/** `label` says where it leads, `outLabel` where the way out from the first screen leads. */
export function BackButton({ onBack, to, busy = false, label = 'ย้อนกลับ', outLabel = label }: { onBack: (() => void) | null; to: string; busy?: boolean; label?: string; outLabel?: string }): ReactNode {
  return onBack === null
    ? <Link href={to} className="btn btn-plain !px-3.5">{outLabel}</Link>
    : <button type="button" className="btn btn-plain !px-3.5" disabled={busy} onClick={onBack}>{label}</button>;
}

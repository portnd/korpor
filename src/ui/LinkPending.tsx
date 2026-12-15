'use client';
import { useLinkStatus } from 'next/link';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** Goes inside a link: a bar across the top of the screen while the next page is on its way, so a press never looks ignored. */
export function LinkPending(): ReactNode {
  const { pending } = useLinkStatus();
  return pending ? createPortal(<div role="status" className="loading-bar"><span className="sr-only">กำลังเปิดหน้า</span></div>, document.body) : null;
}

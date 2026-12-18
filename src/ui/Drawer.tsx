'use client';
import type { ReactNode, RefObject } from 'react';

interface Props { ref: RefObject<HTMLDialogElement | null>; title: string; children: ReactNode; foot?: ReactNode }

/** A panel over the page. Closes with its button, the Escape key or a tap outside. */
export function Drawer({ ref, title, children, foot }: Props): ReactNode {
  return (
    <dialog ref={ref} aria-label={title} className="drawer" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-rule py-1.5 pl-5 pr-2">
        <h2 className="!text-lg">{title}</h2>
        <button type="button" className="btn btn-plain !min-h-11 !px-3.5 !text-base" onClick={() => { ref.current?.close(); }}>✕ ปิด</button>
      </div>
      <div className="grow overflow-y-auto overscroll-contain p-5">{children}</div>
      {foot !== undefined && <div className="shrink-0 border-t border-rule px-5 py-3">{foot}</div>}
    </dialog>
  );
}

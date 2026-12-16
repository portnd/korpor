import Link from 'next/link';
import type { ReactNode } from 'react';
import type { SubjectId } from '@/engine/taxonomy';
import { LinkPending } from './LinkPending';

const TABS = [['/home', 'วันนี้'], ['/learn', 'บทเรียน'], ['/forecast', 'แนวข้อสอบ'], ['/setup', 'ตั้งค่า']] as const;

export function Mark(): ReactNode {
  return (
    <span className="inline-flex items-center gap-2 font-display text-xl font-semibold">
      <svg viewBox="0 0 26 26" className="size-7" aria-hidden="true"><circle cx="7" cy="7" r="4.6" fill="none" stroke="var(--analytical)" strokeWidth="2.8" /><circle cx="19" cy="7" r="6" fill="var(--pencil)" /><circle cx="7" cy="19" r="6" fill="var(--english)" /><circle cx="19" cy="19" r="4.6" fill="none" stroke="var(--civics)" strokeWidth="2.8" /></svg>Korpor
    </span>
  );
}

const ICONS: Record<(typeof TABS)[number][0], string> = {
  '/home': 'M5 4.5h14v15H5zM8.5 9.5l1.6 1.6 3-3.1M8.5 15h7',
  '/learn': 'M12 6.5C10 5 7.5 4.5 4 4.7v13c3.5-.2 6 .3 8 1.8 2-1.5 4.5-2 8-1.8v-13c-3.5-.2-6 .3-8 1.8zM12 6.5v13',
  '/forecast': 'M4.5 19.5h15M7 16v-4M12 16V6M17 16V9.5',
  '/setup': 'M4 8h9M17 8h3M4 16h3M11 16h9M15 5.8v4.4M9 13.8v4.4',
};

/** `subject` colours the page for the subject it is about. */
export function Shell({ active, subject, children }: { active: (typeof TABS)[number][0]; subject?: SubjectId | undefined; children: ReactNode }): ReactNode {
  return (
    <div className="pb-28 sm:pb-12">
      <header className="top-0 z-10 border-b border-rule bg-sheet sm:sticky short:static">
        <div className="edge mx-auto flex max-w-6xl items-center justify-between py-1.5 sm:py-2.5 short:py-1">
          <Link href="/home" className="inline-flex min-h-11 items-center"><Mark /></Link>
          <nav aria-label="เมนูหลัก" className="dock sm:static sm:border-0 sm:p-0">
            <ul className="grid grid-cols-4 sm:flex sm:gap-1">
              {TABS.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} aria-current={active === href ? 'page' : undefined} className={`flex min-h-15 flex-col items-center justify-center gap-0.5 font-display text-[0.8rem] active:bg-tint sm:min-h-11 sm:rounded-full sm:px-5 sm:text-base ${active === href ? 'font-medium text-print sm:bg-tint' : 'text-soft hover:text-ink'}`}>
                    <svg viewBox="0 0 24 24" className={`h-7 w-12 rounded-full py-0.5 sm:hidden ${active === href ? 'bg-tint' : ''}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[href]} /></svg>
                    {label}<LinkPending />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>
      <main data-subject={subject} className="edge mx-auto max-w-6xl pt-4 sm:pt-7 short:pt-4">{children}</main>
    </div>
  );
}
export const Disclaimer = (): ReactNode => <p className="text-sm text-soft">Korpor เป็นบริการเอกชน ไม่ได้จัดทำหรือรับรองโดยสำนักงาน ก.พ. ข้อสอบในระบบเขียนขึ้นใหม่เพื่อการฝึก ไม่ใช่ข้อสอบจริง ตรวจวันสอบและเกณฑ์ล่าสุดที่ <a className="link" href="https://job3.ocsc.go.th" rel="noreferrer">job3.ocsc.go.th</a></p>;

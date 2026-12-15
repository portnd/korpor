import Link from 'next/link';
import type { ReactNode } from 'react';
import { LinkPending } from './LinkPending';

const TABS = [['/home', 'วันนี้'], ['/learn', 'บทเรียน'], ['/forecast', 'แนวข้อสอบ'], ['/setup', 'ตั้งค่า']] as const;

export function Mark(): ReactNode {
  return <span className="inline-flex items-center gap-2 text-lg font-bold"><span aria-hidden="true" className="grid grid-cols-2 gap-0.5">{[0, 1, 2, 3].map((i) => <i key={i} className={`size-2 rounded-full border border-print ${i === 1 ? 'border-pencil bg-pencil' : i === 2 ? 'bg-print' : ''}`} />)}</span>Korpor</span>;
}

const ICONS: Record<(typeof TABS)[number][0], string> = {
  '/home': 'M5 4.5h14v15H5zM8.5 9.5l1.6 1.6 3-3.1M8.5 15h7',
  '/learn': 'M12 6.5C10 5 7.5 4.5 4 4.7v13c3.5-.2 6 .3 8 1.8 2-1.5 4.5-2 8-1.8v-13c-3.5-.2-6 .3-8 1.8zM12 6.5v13',
  '/forecast': 'M4.5 19.5h15M7 16v-4M12 16V6M17 16V9.5',
  '/setup': 'M4 8h9M17 8h3M4 16h3M11 16h9M15 5.8v4.4M9 13.8v4.4',
};

export function Shell({ active, children }: { active: (typeof TABS)[number][0]; children: ReactNode }): ReactNode {
  return (
    <div className="pb-28 sm:pb-12">
      <header className="top-0 z-10 border-b border-rule bg-sheet sm:sticky short:static">
        <div className="edge mx-auto flex max-w-5xl items-center justify-between py-1.5 sm:py-2.5 short:py-1">
          <Link href="/home" className="inline-flex min-h-11 items-center"><Mark /></Link>
          <nav aria-label="เมนูหลัก" className="dock sm:static sm:border-0 sm:p-0">
            <ul className="grid grid-cols-4 sm:flex sm:gap-1">
              {TABS.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} aria-current={active === href ? 'page' : undefined} className={`flex min-h-15 flex-col items-center justify-center gap-0.5 text-[0.8rem] active:bg-tint sm:min-h-11 sm:rounded-lg sm:px-4 sm:text-base ${active === href ? 'font-semibold text-print sm:bg-tint' : 'text-soft hover:text-ink'}`}>
                    <svg viewBox="0 0 24 24" className={`h-7 w-12 rounded-full py-0.5 sm:hidden ${active === href ? 'bg-tint' : ''}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[href]} /></svg>
                    {label}<LinkPending />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>
      <main className="edge mx-auto max-w-5xl pt-5 sm:pt-9 short:pt-5">{children}</main>
    </div>
  );
}
export const Disclaimer = (): ReactNode => <p className="text-sm text-soft">Korpor เป็นบริการเอกชน ไม่ได้จัดทำหรือรับรองโดยสำนักงาน ก.พ. ข้อสอบในระบบเขียนขึ้นใหม่เพื่อการฝึก ไม่ใช่ข้อสอบจริง ตรวจวันสอบและเกณฑ์ล่าสุดที่ <a className="link" href="https://job3.ocsc.go.th" rel="noreferrer">job3.ocsc.go.th</a></p>;

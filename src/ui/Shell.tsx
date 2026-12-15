import Link from 'next/link';
import type { ReactNode } from 'react';

const TABS = [['/home', 'วันนี้'], ['/learn', 'บทเรียน'], ['/forecast', 'แนวข้อสอบ'], ['/setup', 'ตั้งค่า']] as const;

export function Mark(): ReactNode {
  return <span className="inline-flex items-center gap-2 text-lg font-bold"><span aria-hidden="true" className="grid grid-cols-2 gap-0.5">{[0, 1, 2, 3].map((i) => <i key={i} className={`size-2 rounded-full border border-print ${i === 1 ? 'border-pencil bg-pencil' : i === 2 ? 'bg-print' : ''}`} />)}</span>Korpor</span>;
}

export function Shell({ active, children }: { active: (typeof TABS)[number][0]; children: ReactNode }): ReactNode {
  return (
    <div className="pb-24 sm:pb-12">
      <header className="border-b border-rule bg-sheet">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/home"><Mark /></Link>
          <nav aria-label="เมนูหลัก" className="fixed inset-x-0 bottom-0 z-10 border-t border-rule bg-sheet pb-[env(safe-area-inset-bottom)] sm:static sm:border-0 sm:p-0">
            <ul className="grid grid-cols-4 sm:flex sm:gap-1">
              {TABS.map(([href, label]) => <li key={href}><Link href={href} aria-current={active === href ? 'page' : undefined} className={`grid min-h-14 place-items-center px-2 text-sm sm:min-h-11 sm:rounded-lg sm:px-4 sm:text-base ${active === href ? 'font-semibold text-print shadow-[inset_0_3px_0_var(--print)] sm:bg-tint sm:shadow-none' : 'text-soft hover:text-ink'}`}>{label}</Link></li>)}
            </ul>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 pt-6 sm:px-6 sm:pt-9">{children}</main>
    </div>
  );
}
export const Disclaimer = (): ReactNode => <p className="text-sm text-soft">Korpor เป็นบริการเอกชน ไม่ได้จัดทำหรือรับรองโดยสำนักงาน ก.พ. ข้อสอบในระบบเขียนขึ้นใหม่เพื่อการฝึก ไม่ใช่ข้อสอบจริง ตรวจวันสอบและเกณฑ์ล่าสุดที่ <a className="link" href="https://job3.ocsc.go.th" rel="noreferrer">job3.ocsc.go.th</a></p>;

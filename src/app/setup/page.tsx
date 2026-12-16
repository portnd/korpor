import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { ROUNDS } from '@/content/rounds';
import { requireUser } from '@/server/current-user';
import { db } from '@/server/db';
import { getProfile } from '@/server/study';
import { signOutAction } from '../actions';
import { DeleteForm, OutcomeForm } from '@/ui/AccountForms';
import { SetupForm } from '@/ui/SetupForm';
import { THEME_COOKIE, themeOf } from '@/ui/theme';
import { ThemeForm } from '@/ui/ThemeForm';
import { Disclaimer, Mark, Shell } from '@/ui/Shell';

export const metadata: Metadata = { title: 'เป้าหมายของคุณ' };

export default async function Page(): Promise<ReactNode> {
  const user = await requireUser(), profile = await getProfile(db(), user.id);
  const rounds = ROUNDS.filter((r) => new Date(r.date) > new Date() || r.id === profile?.round);
  if (profile === null)
    return <main className="mx-auto max-w-2xl px-4 py-8"><Mark /><h1 className="mb-1 mt-7">ตั้งเป้าหมายก่อน</h1><p className="mb-7 text-soft">แผนของคุณจะนับถอยหลังจากวันสอบ แก้ทีหลังได้</p><SetupForm rounds={rounds} initial={null} /></main>;
  return (
    <Shell active="/setup">
      <div className="mx-auto max-w-2xl space-y-10">
        <div><h1 className="mb-6">ตั้งค่า</h1><SetupForm rounds={rounds} initial={profile} /></div>
        <section className="border-t border-rule pt-6"><ThemeForm now={themeOf((await cookies()).get(THEME_COOKIE)?.value)} /></section>
        <section className="border-t border-rule pt-6"><h2 className="mb-1">สอบจริงมาแล้ว</h2><p className="mb-3 text-soft">ติ๊กวิชาที่ผ่าน เราใช้ผลจริงตรวจว่าโอกาสผ่านที่คำนวณไว้ตรงแค่ไหน</p><OutcomeForm /></section>
        <section className="space-y-4 border-t border-rule pt-6"><h2>บัญชี</h2><form action={signOutAction}><button className="btn btn-plain">ออกจากระบบ</button></form><DeleteForm /></section>
        <Disclaimer />
      </div>
    </Shell>
  );
}

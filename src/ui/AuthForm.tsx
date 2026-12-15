'use client';
import Link from 'next/link';
import { useActionState, type ReactNode } from 'react';
import { signInAction, signUpAction } from '@/app/actions';
import { Mark } from './Shell';

export function AuthForm({ mode }: { mode: 'in' | 'up' }): ReactNode {
  const up = mode === 'up';
  const [state, action, pending] = useActionState(up ? signUpAction : signInAction, { error: null });
  return (
    <main className="mx-auto max-w-sm px-4 py-8 sm:py-16 short:py-4">
      <Link href="/" className="inline-flex min-h-11 items-center"><Mark /></Link>
      <h1 className="mb-6 mt-5">{up ? 'สร้างบัญชี' : 'เข้าสู่ระบบ'}</h1>
      <form action={action} className="space-y-4">
        {up && <label className="block">ชื่อที่อยากให้เรียก<input className="field mt-1" name="name" autoComplete="nickname" required maxLength={60} /></label>}
        <label className="block">อีเมล<input className="field mt-1" name="email" type="email" autoComplete="email" required maxLength={254} /></label>
        <label className="block">รหัสผ่าน<input className="field mt-1" name="password" type="password" autoComplete={up ? 'new-password' : 'current-password'} required minLength={up ? 8 : 1} maxLength={200} aria-describedby={up ? 'pw' : undefined} /></label>
        {up && <p id="pw" className="!mt-1 text-sm text-soft">อย่างน้อย 8 ตัวอักษร</p>}
        {state.error !== null && <p role="alert" className="text-wrong">{state.error}</p>}
        <button className="btn btn-main w-full" disabled={pending}>{up ? 'สร้างบัญชี' : 'เข้าสู่ระบบ'}</button>
      </form>
      {up && <p className="mt-4 text-sm text-soft">เราเก็บชื่อ อีเมล และคำตอบที่คุณฝึก เพื่อจัดแผนเรียนให้คุณเท่านั้น ลบบัญชีพร้อมข้อมูลทั้งหมดได้เองในหน้าตั้งค่า</p>}
      <p className="mt-6">{up ? 'มีบัญชีแล้ว ' : 'ยังไม่มีบัญชี '}<Link className="link" href={up ? '/login' : '/signup'}>{up ? 'เข้าสู่ระบบ' : 'สร้างบัญชี'}</Link></p>
    </main>
  );
}

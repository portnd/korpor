import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { currentUser } from '@/server/current-user';
import { AuthForm } from '@/ui/AuthForm';

export const metadata: Metadata = { title: 'เข้าสู่ระบบ' };
export default async function Page(): Promise<ReactNode> {
  if ((await currentUser()) !== null) redirect('/home');
  return <AuthForm mode="in" />;
}

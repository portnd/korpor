'use client';
import type { ReactNode } from 'react';
import { Hero } from '@/ui/Scene';
export default function ErrorPage({ reset }: { reset: () => void }): ReactNode {
  return <main className="edge mx-auto max-w-3xl py-10 sm:py-20"><Hero done={2}><h1>หน้านี้เปิดไม่สำเร็จ</h1><p className="mb-6 mt-2">คำตอบที่ส่งไปแล้วยังอยู่ครบ ลองโหลดใหม่อีกครั้ง</p><button type="button" className="btn btn-main" onClick={reset}>ลองใหม่</button></Hero></main>;
}

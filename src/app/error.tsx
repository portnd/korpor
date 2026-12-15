'use client';
import type { ReactNode } from 'react';
export default function ErrorPage({ reset }: { reset: () => void }): ReactNode {
  return <main className="mx-auto max-w-md px-4 py-20"><h1>หน้านี้เปิดไม่สำเร็จ</h1><p className="mb-6 mt-2 text-soft">คำตอบที่ส่งไปแล้วยังอยู่ครบ ลองโหลดใหม่อีกครั้ง</p><button type="button" className="btn btn-main" onClick={reset}>ลองใหม่</button></main>;
}

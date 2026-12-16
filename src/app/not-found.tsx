import Link from 'next/link';
import type { ReactNode } from 'react';
import { Hero } from '@/ui/Scene';
export default function NotFound(): ReactNode {
  return <main className="edge mx-auto max-w-3xl py-10 sm:py-20"><Hero done={2}><h1>ไม่พบหน้านี้</h1><p className="mb-6 mt-2">ลิงก์อาจผิด หรือชุดข้อสอบนี้ไม่ใช่ของบัญชีคุณ</p><Link className="btn btn-main" href="/">กลับหน้าแรก</Link></Hero></main>;
}

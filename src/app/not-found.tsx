import Link from 'next/link';
import type { ReactNode } from 'react';
export default function NotFound(): ReactNode {
  return <main className="mx-auto max-w-md px-4 py-20"><h1>ไม่พบหน้านี้</h1><p className="mb-6 mt-2 text-soft">ลิงก์อาจผิด หรือชุดข้อสอบนี้ไม่ใช่ของบัญชีคุณ</p><Link className="btn btn-main" href="/">กลับหน้าแรก</Link></main>;
}

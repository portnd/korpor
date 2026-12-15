import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Sans_Thai, IBM_Plex_Sans_Thai_Looped } from 'next/font/google';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import './globals.css';

const ui = IBM_Plex_Sans_Thai({ subsets: ['thai', 'latin'], weight: ['400', '600', '700'], variable: '--font-ui', display: 'swap' });
/** Thai letters with loops, as printed in real exam papers: easier to read in long passages. */
const looped = IBM_Plex_Sans_Thai_Looped({ subsets: ['thai', 'latin'], weight: ['400', '600'], variable: '--font-looped', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'Korpor ฝึกสอบ ก.พ. ภาค ก', template: '%s | Korpor' },
  description: 'วัดระดับ เรียน และฝึกข้อสอบ ก.พ. ภาค ก ครบทั้งสามวิชา จัดแผนรายวันตามจุดที่คุณยังขาด',
};
export const viewport: Viewport = {
  width: 'device-width', initialScale: 1, viewportFit: 'cover',
  themeColor: [{ media: '(prefers-color-scheme: light)', color: '#ffffff' }, { media: '(prefers-color-scheme: dark)', color: '#18211e' }],
};

export default async function RootLayout({ children }: { children: ReactNode }): Promise<ReactNode> {
  // Every page carries a fresh CSP nonce, so none may be prerendered.
  await connection();
  return <html lang="th" className={`${ui.variable} ${looped.variable}`}><body>{children}</body></html>;
}

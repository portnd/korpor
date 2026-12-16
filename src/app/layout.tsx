import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Sans_Thai, IBM_Plex_Sans_Thai_Looped, Mitr } from 'next/font/google';
import localFont from 'next/font/local';
import { cookies } from 'next/headers';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { THEME_COOKIE, themeOf } from '@/ui/theme';
import './globals.css';

const ui = IBM_Plex_Sans_Thai({ subsets: ['thai', 'latin'], weight: ['400', '600', '700'], variable: '--font-ui', display: 'swap' });
/** Headings and buttons: round and cheerful, never used for long text. */
const display = Mitr({ subsets: ['thai', 'latin'], weight: ['400', '500', '600'], variable: '--font-mitr', display: 'swap' });
/** Thai letters with loops, as printed in real exam papers: easier to read in long passages. */
const looped = IBM_Plex_Sans_Thai_Looped({ subsets: ['thai', 'latin'], weight: ['400', '600'], variable: '--font-looped', display: 'swap' });
/** Only ≮ ≯ ≰ ≱, drawn in `scripts/signs-font.ts`: the Thai typeface lacks them and browsers then misplace the stroke. */
const signs = localFont({
  src: [{ path: './fonts/signs-400.ttf', weight: '400' }, { path: './fonts/signs-700.ttf', weight: '700' }],
  variable: '--font-signs', display: 'swap', preload: false, adjustFontFallback: false, declarations: [{ prop: 'unicode-range', value: 'U+226E-2271' }],
});
/** Only 0 to 9, from IBM Plex Sans Thai (SIL Open Font License): the heading typeface strikes its zero through, which reads as another sign in a number. */
const digits = localFont({ src: './fonts/digits-600.woff2', weight: '400 600', variable: '--font-digits', display: 'swap', adjustFontFallback: false, declarations: [{ prop: 'unicode-range', value: 'U+30-39' }] });

export const metadata: Metadata = {
  title: { default: 'Korpor ฝึกสอบ ก.พ. ภาค ก', template: '%s | Korpor' },
  description: 'วัดระดับ เรียน และฝึกข้อสอบ ก.พ. ภาค ก ครบทั้งสามวิชา จัดแผนรายวันตามจุดที่คุณยังขาด',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#cfe5ff' };

export default async function RootLayout({ children }: { children: ReactNode }): Promise<ReactNode> {
  // Every page carries a fresh CSP nonce, so none may be prerendered.
  await connection();
  const theme = themeOf((await cookies()).get(THEME_COOKIE)?.value);
  return <html lang="th" data-theme={theme} className={`${ui.variable} ${display.variable} ${digits.variable} ${looped.variable} ${signs.variable}`}><body>{children}</body></html>;
}

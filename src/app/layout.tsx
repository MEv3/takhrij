import type { Metadata, Viewport } from 'next';
import { Inter, Newsreader, Amiri, Cormorant_Garamond } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-inter' });
const newsreader = Newsreader({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-newsreader' });
const amiri = Amiri({ subsets: ['arabic'], weight: ['400', '700'], variable: '--font-amiri' });
const cormorant = Cormorant_Garamond({ subsets: ['latin'], weight: ['600'], variable: '--font-cormorant' });

export const metadata: Metadata = {
  title: 'Takhrij — Vérificateur de sources',
  description: 'Vérifiez instantanément les références de hadiths dans les recueils canoniques.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FAF9F6' },
    { media: '(prefers-color-scheme: dark)', color: '#121411' },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr" className={`${inter.variable} ${newsreader.variable} ${amiri.variable} ${cormorant.variable}`}>
      <body style={{ fontFamily: 'var(--font-inter), Inter, system-ui, sans-serif', overflowX: 'clip' }}>
        {children}
      </body>
    </html>
  );
}
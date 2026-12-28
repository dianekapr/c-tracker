import { Bagel_Fat_One, Nunito } from 'next/font/google';
import { cookies } from 'next/headers';
import ToastProvider from '@/components/ui/Toast';
import LanguageProvider from '@/components/ui/LanguageProvider';
import { requestLanguage } from '@/lib/i18n/server';
import { THEME_COOKIE, asTheme } from '@/lib/theme';
import './globals.css';

// A chubby face for titles and big figures, a rounded sans for everything else.
const display = Bagel_Fat_One({ subsets: ['latin'], weight: '400', variable: '--font-bagel' });
const body = Nunito({ subsets: ['latin'], variable: '--font-nunito' });

export const metadata = {
  title: 'Collection Archive',
  description: 'A personal archive for K-pop collectibles.',
};

export default async function RootLayout({ children }) {
  const lang = await requestLanguage();
  const theme = asTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <html lang={lang} data-theme={theme} className={`${display.variable} ${body.variable}`}>
      <body className="min-h-screen antialiased">
        <LanguageProvider lang={lang}>
          <ToastProvider>{children}</ToastProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}

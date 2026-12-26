import { Bagel_Fat_One, Shantell_Sans } from 'next/font/google';
import ToastProvider from '@/components/ui/Toast';
import './globals.css';

// A chubby face for headings and figures, a hand-drawn one for everything else.
const display = Bagel_Fat_One({ subsets: ['latin'], weight: '400', variable: '--font-bagel' });
const body = Shantell_Sans({ subsets: ['latin'], variable: '--font-shantell' });

export const metadata = {
  title: 'Collection Archive',
  description: 'A personal archive for K-pop collectibles.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body className="min-h-screen antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}

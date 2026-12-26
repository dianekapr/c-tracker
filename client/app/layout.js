import { Bagel_Fat_One, Nunito } from 'next/font/google';
import ToastProvider from '@/components/ui/Toast';
import './globals.css';

// A chubby face for titles and big figures, a rounded sans for everything else.
const display = Bagel_Fat_One({ subsets: ['latin'], weight: '400', variable: '--font-bagel' });
const body = Nunito({ subsets: ['latin'], variable: '--font-nunito' });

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

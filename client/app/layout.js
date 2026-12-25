import { DM_Sans, Fraunces, Space_Grotesk } from 'next/font/google';
import ToastProvider from '@/components/ui/Toast';
import './globals.css';

const display = Space_Grotesk({ subsets: ['latin'], variable: '--font-space-grotesk' });
const body = DM_Sans({ subsets: ['latin'], variable: '--font-dm-sans' });
const accent = Fraunces({ subsets: ['latin'], variable: '--font-fraunces' });

export const metadata = {
  title: 'Collection Archive',
  description: 'A personal archive for K-pop collectibles.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${accent.variable}`}>
      <body className="min-h-screen antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}

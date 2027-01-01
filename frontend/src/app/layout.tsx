import type { Metadata, Viewport } from 'next';
import { LocationGate } from '@/components/shared/location-gate';
import './globals.css';

export const metadata: Metadata = {
  title: 'UniConnect — Meet • Learn • Belong (UNIOSUN)',
  description:
    'Connect with UNIOSUN coursemates across every level, discover compatible matches, and access academic resources.',
  manifest: '/manifest.json',
  icons: {
    icon: '/images/uniconnect-logo.jpg',
    apple: '/images/uniconnect-logo.jpg',
  },
};

export const viewport: Viewport = {
  themeColor: '#6C5CE7',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="antialiased selection:bg-[#6C5CE7]/20 selection:text-[#171525]"
      >
        <LocationGate>{children}</LocationGate>
      </body>
    </html>
  );
}

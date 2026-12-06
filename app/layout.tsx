import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'The Hog Pen | Arkansas Softball',
  description: 'The Hog Pen: home base for Arkansas Softball dashboards.',
  applicationName: 'The Hog Pen',
  icons: { icon: '/assets/favicon.png', apple: '/assets/apple-touch-icon.png' },
  robots: { index: false, follow: false },
  // iPhone/iPad: open full screen from the home screen, with the content running up under the status bar.
  appleWebApp: { capable: true, title: 'Hog Pen', statusBarStyle: 'black-translucent' },
};

export const viewport: Viewport = {
  themeColor: '#9D2235',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Anton&family=Inter:wght@400;500;600&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}

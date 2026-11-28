import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Kenny AI — Personal AI Operating System',
  description: 'Local-first, secure, modular AI Personal Assistant.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-neutral-50 text-neutral-900 antialiased">{children}</body>
    </html>
  );
}

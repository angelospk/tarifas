import type { Viewport } from 'next';
import './receipt.css';

export const viewport: Viewport = { themeColor: '#f2b008' };

export default function ReceiptLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="el">
      <body>{children}</body>
    </html>
  );
}

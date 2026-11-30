import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Fiber Shop Suplementos — Controle Financeiro',
  description:
    'Sistema de controle financeiro, fluxo de caixa, registro de vendas mensais e apuração de comissões para a Fiber Shop Suplementos.',
  openGraph: {
    title: 'Fiber Shop Suplementos — Controle Financeiro',
    description:
      'Sistema de controle financeiro, fluxo de caixa, registro de vendas mensais e apuração de comissões para a Fiber Shop Suplementos.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Fiber Shop Suplementos — Controle Financeiro',
    description:
      'Sistema de controle financeiro, fluxo de caixa, registro de vendas mensais e apuração de comissões para a Fiber Shop Suplementos.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${plusJakarta.variable} ${jetbrainsMono.variable} dark`}>
      <body className="min-h-screen bg-[#0B0D10] text-[#F4F4F6] antialiased selection:bg-[#44D62C]/25 selection:text-white" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}

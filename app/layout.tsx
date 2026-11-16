import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'NexusRM — Relationship & Coalition Management',
  description: 'Self-hosted relationship and coalition management platform built on Neo4j.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-theme="dim">
      <body className="bg-base-300 text-base-content min-h-screen antialiased flex flex-col">
        {children}
      </body>
    </html>
  );
}

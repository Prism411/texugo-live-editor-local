import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Texugo Live Editor",
  description: "Local LaTeX editor with live PDF preview",
  icons: {
    icon: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}

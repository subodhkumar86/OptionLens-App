import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "OptionLens",
  description: "Options Strategy Builder & Analyzer",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="bg-gray-950 text-gray-100 min-h-screen antialiased">
        {children}
      </body>
    </html>
  );
}

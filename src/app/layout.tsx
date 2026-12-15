import type { Metadata } from "next";
import { Providers } from "./providers";
import { AppProviders } from "@/components/app-providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "ImgBed",
  description: "自托管图床与文件托管",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <link rel="preload" href="/fonts/MiSansVF.ttf" as="font" type="font/ttf" crossOrigin="anonymous" />
      </head>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <Providers>
          <AppProviders>{children}</AppProviders>
        </Providers>
      </body>
    </html>
  );
}

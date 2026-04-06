import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ConditionalSidebar } from "@/components/ConditionalSidebar";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "AutoVideo — AI 短影音自動化",
  description: "AI 驅動的短影音生成與多平台發布平台",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-TW" className="h-full">
      <body className={`${inter.variable} font-sans min-h-full antialiased`}>
        <div className="flex h-screen overflow-hidden">
          <ConditionalSidebar />
          <main className="flex-1 overflow-y-auto bg-[#f9fafb]">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}

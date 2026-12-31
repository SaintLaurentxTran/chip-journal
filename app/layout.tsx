import type { Metadata, Viewport } from "next";
import { Nunito, Quicksand } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/src/components/layout/Navbar";
import { PwaRegister } from "@/src/components/pwa/PwaRegister";

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin", "vietnamese"],
  weight: ["600", "700", "800"],
});

const quicksand = Quicksand({
  variable: "--font-quicksand",
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Chip Journal — Nhật Ký Nuôi Mèo Của Gia Đình",
  description:
    "Lưu giữ từng khoảnh khắc đáng yêu, hành trình khôn lớn và thư viện ảnh kỷ niệm của bé mèo.",
  appleWebApp: {
    capable: true,
    title: "Chip Journal",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#FFB5C2",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      className={`${nunito.variable} ${quicksand.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#FFFBF5] text-[#4A3B32] font-sans selection:bg-[#FFD1DC] selection:text-[#4A3B32]">
        <PwaRegister />
        <Navbar />
        <div className="flex-1 pb-24 md:pb-12">{children}</div>
      </body>
    </html>
  );
}

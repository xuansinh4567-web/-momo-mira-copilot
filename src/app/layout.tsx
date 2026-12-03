import type { Metadata } from "next";
import { Be_Vietnam_Pro, Geist_Mono } from "next/font/google";
import { RouteTransitionPortal } from "@/components/pitch/RouteTransitionPortal";
import "./globals.css";

const beVietnamPro = Be_Vietnam_Pro({
  variable: "--font-be-vietnam-pro",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Ví MoMo Giả Lập · Simulator",
  description:
    "Ứng dụng Ví điện tử MoMo giả lập chạy cục bộ với đầy đủ luồng nạp, rút, chuyển tiền, hóa đơn và QR.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${beVietnamPro.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#F5F6FA] text-slate-900">
        <RouteTransitionPortal>{children}</RouteTransitionPortal>
      </body>
    </html>
  );
}

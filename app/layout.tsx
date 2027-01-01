import type { Metadata } from "next";
import { IBM_Plex_Sans_Thai, Inter } from "next/font/google";
import { FeedbackProvider } from "./components/feedback";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  weight: ["400", "500", "600"],
  display: "swap",
});

const plexThai = IBM_Plex_Sans_Thai({
  subsets: ["thai"],
  variable: "--font-plex-thai",
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "ระบบบันทึกการฝึกอาชีพ | ศูนย์การเรียนปัญญาภิวัฒน์ขอนแก่น",
  description:
    "ระบบสำหรับบันทึกเวลาเข้า-ออกปฏิบัติงาน เงินสดที่นำเข้าปฏิบัติงาน และการแจ้งลาของผู้ฝึกอาชีพ",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="th" data-scroll-behavior="smooth" className={`${inter.variable} ${plexThai.variable}`}>
      <body><FeedbackProvider>{children}</FeedbackProvider></body>
    </html>
  );
}

import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "채팅방 분석기",
  description: "카카오톡 대화 CSV를 요약하고 방장용 액션 아이템을 뽑아줍니다.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="min-h-screen bg-gray-50 text-gray-900 antialiased">{children}</body>
    </html>
  );
}

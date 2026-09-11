import type { Metadata } from "next";
import { Nunito, Geist_Mono } from "next/font/google";
import { Providers } from "./providers";
import "./globals.css";
import "katex/dist/katex.min.css";

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "SocraticKid — Vũ trụ khám phá tri thức",
  description:
    "Không giống trang web làm bài tập — SocraticKid là người bạn đồng hành AI giúp em tự khám phá đáp án qua phương pháp Socratic.",
  keywords: ["AI gia sư", "học Toán", "Socratic", "EdTech", "học sinh"],
  openGraph: {
    title: "SocraticKid — Vũ trụ khám phá tri thức",
    description: "AI gia sư Socratic giúp em tự khám phá kiến thức.",
    type: "website",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="vi"
      className={`${nunito.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

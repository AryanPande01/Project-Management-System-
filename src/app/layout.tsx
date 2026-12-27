import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { Providers } from "@/providers";
import { Preloader } from "@/components/preloader";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});
const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "DevHub — Developer Project Operations Platform",
    template: "%s · DevHub",
  },
  description:
    "One command center for all your software projects. Connect GitHub, track development, monitor deployed services, manage issues, and use AI to understand your projects.",
  keywords: [
    "developer dashboard",
    "project operations",
    "github integration",
    "uptime monitoring",
    "incident management",
    "devops",
  ],
  authors: [{ name: "DevHub" }],
  openGraph: {
    title: "DevHub — Developer Project Operations Platform",
    description:
      "Connect GitHub, monitor deployed services, detect incidents, and use AI to understand your projects.",
    type: "website",
  },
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
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} ${mono.variable} font-sans antialiased`}>
        <Preloader />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

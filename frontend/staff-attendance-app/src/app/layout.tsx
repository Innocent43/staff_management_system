import type { Metadata } from "next";
import { DM_Sans, DM_Serif_Display, Manrope } from "next/font/google";

import "./globals.css";
import "leaflet/dist/leaflet.css";

import { AuthProvider } from "@/components/providers/auth-provider";
import { QueryProvider } from "@/components/providers/query-provider";
import { APP_NAME } from "@/lib/constants";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  display: "swap",
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

const dmSerif = DM_Serif_Display({
  variable: "--font-dm-serif",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${APP_NAME} — Workforce management, made clear`,
    template: `%s | ${APP_NAME}`,
  },
  description:
    "Manage employee attendance, people and workplaces with Staflo. See what's happening across your workforce from one clear workspace.",
  openGraph: {
    title: `${APP_NAME} — Workforce management, made clear`,
    description:
      "Manage employee attendance, people and workplaces with Staflo.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${manrope.variable} ${dmSerif.variable}`}
    >
      <body className="min-h-screen flex flex-col">
        <AuthProvider>
          <QueryProvider>{children}</QueryProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
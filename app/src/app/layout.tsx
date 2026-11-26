import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { LanguageProvider } from "@/components/LanguageProvider";
import { EmergencyButton, OfflineBanner, SiteHeader } from "@/components/SiteChrome";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "QueueMitra: hospital tokens without the queue",
    template: "%s | QueueMitra",
  },
  description:
    "Get an OPD token by voice or in 3 steps, in Bengali, Hindi or English, and watch your turn live. Sample City Hospital demo.",
  applicationName: "QueueMitra",
};

export const viewport: Viewport = {
  themeColor: "#0f766e",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${geistSans.variable} ${geistMono.variable} h-full`}>
      <body className="flex min-h-full flex-col pb-14 lg:pb-0">
        <LanguageProvider>
          <SiteHeader />
          <OfflineBanner />
          <div id="main" className="flex flex-1 flex-col">
            {children}
          </div>
          <EmergencyButton />
        </LanguageProvider>
      </body>
    </html>
  );
}

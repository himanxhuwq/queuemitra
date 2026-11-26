import type { Metadata, Viewport } from "next";
import { Anek_Bangla, Anek_Devanagari, Anek_Latin, Geist_Mono, Noto_Sans, Noto_Sans_Bengali } from "next/font/google";
import { LanguageProvider } from "@/components/LanguageProvider";
import { EmergencyButton, OfflineBanner, SiteHeader } from "@/components/SiteChrome";
import "./globals.css";

// Fonts per docs/DESIGN.md section 4: Anek (display, 3 scripts), Noto Sans (body), Geist Mono (agent log only).
const anekLatin = Anek_Latin({ subsets: ["latin"], axes: ["wdth"], variable: "--font-anek-latin" });
const anekBangla = Anek_Bangla({ subsets: ["bengali"], axes: ["wdth"], variable: "--font-anek-bangla", preload: false });
const anekDevanagari = Anek_Devanagari({
  subsets: ["devanagari"],
  axes: ["wdth"],
  variable: "--font-anek-devanagari",
  preload: false,
});
const notoSans = Noto_Sans({ subsets: ["latin", "devanagari"], variable: "--font-noto-sans" });
const notoBengali = Noto_Sans_Bengali({ subsets: ["bengali"], variable: "--font-noto-bengali", preload: false });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", preload: false });

const fontVars = [anekLatin, anekBangla, anekDevanagari, notoSans, notoBengali, geistMono].map((f) => f.variable).join(" ");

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
  themeColor: "#f2f5f3",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${fontVars} h-full`}>
      <body className="flex min-h-full flex-col pb-14 md:pb-0">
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

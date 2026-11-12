import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Geist, Geist_Mono } from "next/font/google";
import { SWRegister } from "@/components/SWRegister";
import { AuthUI } from "@/components/AuthUI";
import { THEME_SCRIPT } from "@/lib/theme-script";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "PaperScroll — CS research papers, explained in 60 seconds", template: "%s · PaperScroll" },
  description:
    "Swipe through the computer science papers behind ChatGPT, Kubernetes and Google. Hooks, 60-second stories, full plain-language summaries linked to the original paper.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "PaperScroll", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#09090f",
  colorScheme: "light dark",
  width: "device-width",
  initialScale: 1,
  // The feed is a full-screen swipe surface; pinch and double-tap zoom fight its gestures.
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full font-sans">
        {/* Sets data-theme before first paint so there is no flash of the wrong theme. */}
        <Script id="theme-init" strategy="beforeInteractive">
          {THEME_SCRIPT}
        </Script>
        {children}
        <AuthUI />
        <SWRegister />
      </body>
    </html>
  );
}

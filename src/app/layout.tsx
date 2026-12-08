import type { Metadata } from "next";
import localFont from "next/font/local";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import { ToastProvider } from "@/components/ToastContext";
import SmoothScroll from "@/components/ui/SmoothScroll";
import "./globals.css";

const delight = localFont({
  src: "../../public/fonts/delight-regular.otf",
  weight: "100 900",
  style: "normal",
  variable: "--font-delight",
  display: "swap",
});

const overusedGrotesk = localFont({
  src: [
    {
      path: "../../public/fonts/overused-grotesk-400.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../public/fonts/overused-grotesk-500.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "../../public/fonts/overused-grotesk-600.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "../../public/fonts/overused-grotesk-700.woff2",
      weight: "700",
      style: "normal",
    },
    {
      path: "../../public/fonts/overused-grotesk-800.woff2",
      weight: "800",
      style: "normal",
    },
    {
      path: "../../public/fonts/overused-grotesk-900.woff2",
      weight: "900",
      style: "normal",
    },
  ],
  variable: "--font-overused",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Mr & Miss ICON 2026 | Icons @ UNIBEN",
  description:
    "First edition pageant and award night by ICON.CO at the University of Benin, Benin City, Nigeria.",
  icons: {
    icon: "/images/icon-mark.webp",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${delight.variable} ${overusedGrotesk.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-white text-ink font-sans">
        <SmoothScroll>
          <ToastProvider>
            <Header />
            {children}
            <Footer />
          </ToastProvider>
        </SmoothScroll>
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import { PwaRegister } from "@/components/pwa-register";
import { ThemeSync } from "@/components/theme-sync";
import "./globals.css";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const metadata: Metadata = {
  title: "Хисоб",
  description: "Личный учёт финансов",
  appleWebApp: {
    capable: true,
    title: "Хисоб",
    statusBarStyle: "default",
  },
  icons: {
    icon: `${BASE}/icons/icon-192.png`,
    apple: `${BASE}/icons/icon-180.png`,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#16a34a",
};

// до первой отрисовки, чтобы тёмная тема не мигала белым
const THEME_SCRIPT = `try{var t=localStorage.getItem("hisob-ui:theme");if(t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <link rel="manifest" href={`${BASE}/manifest.webmanifest`} />
      </head>
      <body className="font-sans antialiased">
        {children}
        <ThemeSync />
        <PwaRegister />
      </body>
    </html>
  );
}
import type { Metadata, Viewport } from "next";
import { PwaRegister } from "@/components/pwa-register";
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

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <head>
        <link rel="manifest" href={`${BASE}/manifest.webmanifest`} />
      </head>
      <body className="font-sans antialiased">
        {children}
        <PwaRegister />
      </body>
</html>
  );
}
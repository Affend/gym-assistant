import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";

import { Providers } from "@/components/providers";
import "./globals.css";

const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: { default: "Gym Assistant", template: "%s · Gym Assistant" },
  description: "Asisten gym dengan AI Buddy dan sistem leveling: latihan, quest harian, dan rank.",
  applicationName: "Gym Assistant",
};

export const viewport: Viewport = {
  themeColor: "#0c0c0e",
  colorScheme: "dark",
  // Isi sampai tepi layar iPhone (poni & garis home); jarak amannya diatur lewat env(safe-area-inset-*).
  viewportFit: "cover",
  // Keyboard HP mengecilkan halaman (bukan menutupinya), jadi kolom chat Buddy tetap terlihat.
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`dark ${plexSans.variable} ${plexMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

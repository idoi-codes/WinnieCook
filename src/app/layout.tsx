import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { PrefsProvider } from "@/lib/prefs";
import "./globals.css";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://winnie-cook.vercel.app";

const DESCRIPTION =
  "Rencana makan mingguan, daftar belanja, dan resep hemat untuk kamu berdua. Atur porsi, alat dapur, bahan favorit, dan diet sesuai selera.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "WinnieCook · Meal Planner Hemat",
  description: DESCRIPTION,
  applicationName: "WinnieCook",
  icons: {
    icon: "/images/brand/winniecook-logo.png",
    apple: "/images/brand/winniecook-logo.png",
  },
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: "/",
    siteName: "WinnieCook",
    title: "WinnieCook · Meal Planner Hemat",
    description: DESCRIPTION,
    images: [
      {
        url: "/images/brand/winniecook-logo.png",
        width: 882,
        height: 900,
        alt: "Logo WinnieCook",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "WinnieCook · Meal Planner Hemat",
    description: DESCRIPTION,
    images: ["/images/brand/winniecook-logo.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#fbfaf7",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              '(function(){try{var p=JSON.parse(localStorage.getItem("winnie.prefs.v1")||"{}");var t=p.theme||"light";var d=t==="dark"||(t==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light";if(p.lang==="en"||p.lang==="id")r.lang=p.lang;}catch(e){}})();',
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-dvh antialiased">
        <PrefsProvider>{children}</PrefsProvider>
        <Analytics />
      </body>
    </html>
  );
}

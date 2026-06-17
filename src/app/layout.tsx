import type { Metadata, Viewport } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "@/app/globals.css";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap"
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap"
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXTAUTH_URL || "http://localhost:3000"),
  title: {
    default: "Patne Legal | International Counsel, Discreet Advocacy",
    template: "%s | Patne Legal"
  },
  description:
    "Patne Legal is a premium law firm for complex disputes, cross-border transactions, private client strategy, and AI-assisted matter preparation.",
  applicationName: "Patne Legal",
  alternates: {
    canonical: "/"
  },
  openGraph: {
    title: "Patne Legal",
    description: "International counsel, discreet advocacy, and AI-assisted legal intelligence.",
    url: "/",
    siteName: "Patne Legal",
    images: [
      {
        url: "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=1600&q=80",
        width: 1600,
        height: 1067,
        alt: "A refined legal library with law books and counsel materials"
      }
    ],
    locale: "en_US",
    type: "website"
  },
  twitter: {
    card: "summary_large_image",
    title: "Patne Legal",
    description: "International counsel, discreet advocacy, and AI-assisted legal intelligence."
  },
  robots: {
    index: true,
    follow: true
  }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "dark light",
  themeColor: "#05070d"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${playfair.variable}`}>
      <body>
        <SiteHeader />
        <main>{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}

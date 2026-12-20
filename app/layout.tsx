import type { Metadata } from "next";
import { Libre_Franklin } from "next/font/google";
import "./globals.css";

const franklin = Libre_Franklin({
  subsets: ["latin"],
  variable: "--font-franklin",
  display: "swap",
});

const siteUrl = "https://catalystdatascience.com";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Catalyst Data Science | Apps and data systems",
    template: "%s | Catalyst Data Science",
  },
  description:
    "Catalyst builds apps for web, iOS, and Android, and the data systems behind them. Portland, Maine.",
  keywords: [
    "product development",
    "ios app development",
    "android app development",
    "react native",
    "nextjs",
    "supabase",
    "data science",
    "data infrastructure",
    "snowflake",
    "microsoft fabric",
    "gcp",
    "portland maine",
  ],
  authors: [{ name: "Colin G. Wilson" }],
  creator: "Catalyst Data Science",
  publisher: "Catalyst Data Science",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  manifest: "/site.webmanifest",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName: "Catalyst Data Science",
    title: "Catalyst Data Science | Apps and data systems",
    description:
      "Catalyst builds apps for web, iOS, and Android, and the data systems behind them.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Catalyst Data Science | Apps and data systems",
    description:
      "Catalyst builds apps for web, iOS, and Android, and the data systems behind them.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={franklin.variable}>
      <body className="antialiased">{children}</body>
    </html>
  );
}

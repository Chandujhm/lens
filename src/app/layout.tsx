import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: {
    default: "Siri Glasses | A little more clarity",
    template: "%s | Siri Glasses",
  },
  description: "Discover considered eyewear, original frame shapes and a more personal way to find your next pair with Siri Glasses.",
  applicationName: "Siri Glasses",
  openGraph: {
    type: "website",
    siteName: "Siri Glasses",
    title: "Siri Glasses | A little more clarity",
    description: "A considered eyewear edit for your point of view.",
    images: ["/media/lifestyle/hero-sunglasses.jpg"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${plusJakarta.variable}`} data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}

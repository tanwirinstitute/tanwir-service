import type { Metadata, Viewport } from "next";
import { AdminDataProvider } from "@/lib/adminDataClient";
import "./globals.css";

const API_URL = (process.env.NEXT_PUBLIC_TANWIR_API_URL || "https://api.tanwir.institute").replace(/\/$/, "");

const OG_IMAGE_URL =
  "https://images.squarespace-cdn.com/content/66a00d45db79b1271d17284d/cad43153-54bc-437a-b1cf-d221fd59c690/tanwir-social.jpg?content-type=image%2Fjpeg";

export const metadata: Metadata = {
  title: "Tanwir Institute - Registration",
  description: "Tanwir Institute admin",
  openGraph: {
    title: "Tanwir Institute - Registration",
    description: "Tanwir Institute admin",
    images: [{ url: OG_IMAGE_URL }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        {/* Open the TLS connections the first data fetch and the
            cacheVersions listener need while the page is still loading. */}
        <link rel="preconnect" href={API_URL} crossOrigin="anonymous" />
        <link rel="preconnect" href="https://firestore.googleapis.com" crossOrigin="anonymous" />
      </head>
      <body>
        <AdminDataProvider>{children}</AdminDataProvider>
      </body>
    </html>
  );
}

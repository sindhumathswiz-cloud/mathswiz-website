import type { Metadata } from "next";
import { Geist, Geist_Mono, Sora, IBM_Plex_Sans, Fredoka, Nunito } from "next/font/google";
import "./globals.css";
import "./public-site.css";
import 'katex/dist/katex.min.css';

import { getEnv } from "@/lib/env";
import { SITE_DESCRIPTION, SITE_NAME, siteUrl } from "@/lib/site-meta";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import VisitTracker from "@/components/VisitTracker";
import { pageText } from "@/lib/site-text-server";
import AuthProvider from "@/components/AuthProvider";
import { ThemeProvider } from "next-themes";
import { Toaster } from "react-hot-toast";
import { ErrorBoundaryWrapper } from "@/components/ErrorBoundaryWrapper";

getEnv();

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const sora = Sora({
  variable: "--font-sora",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

// The public website (navbar, footer and marketing pages, inside .hm): Fredoka for heads, Nunito for text.
const hmDisplay = Fredoka({ variable: "--font-hm-display", subsets: ["latin"], weight: ["600"] });
const hmBody = Nunito({ variable: "--font-hm-body", subsets: ["latin"], weight: ["500", "700", "800"] });

// Titles, descriptions and link previews: lib/site-meta. Each public page sets its own title and description; the
// share image is app/opengraph-image.tsx.
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_IN", title: SITE_NAME, description: SITE_DESCRIPTION, url: "/" },
  twitter: { card: "summary_large_image" },
  // Phone numbers in the page are links already; stop iOS Safari turning other digit runs into call links.
  formatDetection: { telephone: false },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-IN" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${sora.variable} ${plexSans.variable} ${hmDisplay.variable} ${hmBody.variable} antialiased min-h-screen flex flex-col`}
      >
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <ErrorBoundaryWrapper>
            <AuthProvider>
              <Toaster position="top-right" />
              <Navbar />
              <main className="flex-grow">
                {children}
              </main>
              <Footer text={await pageText("footer")} />
              <VisitTracker />
            </AuthProvider>
          </ErrorBoundaryWrapper>
        </ThemeProvider>
      </body>
    </html>
  );
}

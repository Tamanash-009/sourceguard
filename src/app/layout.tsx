import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { AppProvider } from "@/state/AppProvider";
import { Toast } from "@/components/Toast";
import { PwaRegister } from "@/components/PwaRegister";
import { Wordmark } from "@/components/Logo";

export const metadata: Metadata = {
  title: "SourceGuard — claim-by-claim source review",
  description:
    "A local-first checklist for reviewing the sources behind every claim in a document. Manual evidence, missing-source and conflict flags, and an honest export. No AI verification.",
  applicationName: "SourceGuard",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "SourceGuard", statusBarStyle: "default" },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  other: { "format-detection": "telephone=no" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#12141a",
  colorScheme: "light",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <AppProvider>
          <header className="sitehead">
            <div className="sitehead__inner">
              <Link className="sitehead__brand" href="/" aria-label="SourceGuard home">
                <Wordmark />
              </Link>
              <nav className="sitehead__nav" aria-label="Primary">
                <Link href="/">Reviews</Link>
                <Link href="/method/">Method</Link>
              </nav>
              <p className="sitehead__tag">Local-first · no accounts · no uploads</p>
            </div>
          </header>
          <main id="main" tabIndex={-1}>
            {children}
          </main>
          <footer className="sitefoot">
            <div className="sitefoot__inner">
              <p>
                SourceGuard records what you enter. It does not fetch links, score sources or decide
                whether a claim is true.
              </p>
              <p className="sitefoot__meta">
                Everything stays in this browser · Installable · Works offline ·{" "}
                <Link href="/method/">Method and limits</Link>
              </p>
            </div>
          </footer>
          <Toast />
          <PwaRegister />
        </AppProvider>
      </body>
    </html>
  );
}

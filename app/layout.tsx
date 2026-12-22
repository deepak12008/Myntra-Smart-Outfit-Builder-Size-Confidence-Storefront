import { headers } from "next/headers";
import Script from "next/script";
import type { ReactNode } from "react";

export const metadata = {
  title: "Myntra Style Edit — Outfit Studio",
  description: "Find your fit, build your look, and shop with confidence.",
};

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const view = (await headers()).get("x-storefront-view") ?? "home";

  return (
    <html lang="en" data-view={view}>
      <head>
        <meta name="theme-color" content="#ffffff" />
        <link rel="preconnect" href="https://images.unsplash.com" />
        <link rel="stylesheet" href="/styles.css" />
      </head>
      <body>
        {children}
        <Script src="/app.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";

import { FAVICON } from "@/lib/brand";


export const metadata: Metadata = {
  title: "Eschool",
  description: "eSchool: online lessons, live classes and private teachers for learners in Kenya, with progress parents can follow.",
  icons: {
    icon: {
      type: "image/svg+xml",
      url: FAVICON,
    },
  },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0F172A" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        {/* eslint-disable-next-line @next/next/no-css-tags -- served unchanged on purpose: the build would rewrite it */}
        {/* Font Awesome 6.4.0, the same file the old pages loaded from cdnjs, served unchanged from this site */}
        <link rel="stylesheet" href="/vendor/fontawesome-6.4.0/css/all.min.css" precedence="vendor" />
      </head>
      <body>{children}</body>
    </html>
  );
}

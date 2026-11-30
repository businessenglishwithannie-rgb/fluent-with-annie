import type { Metadata, Viewport } from "next";
import "./globals.css";
import Tracking from "@/components/Tracking";
import { site } from "@/lib/site";

const title = "Fluent with Annie | Business English Coaching 1-1 cho người đi làm";
const description =
  "Coaching tiếng Anh công sở 1-1 cùng Coach Annie: họp, thuyết trình, email, phỏng vấn. Lộ trình 24 buổi cá nhân hóa theo công việc. Miễn phí kiểm tra đầu vào và buổi học đầu tiên.";

export const metadata: Metadata = {
  metadataBase: new URL(site.siteUrl.endsWith("/") ? site.siteUrl : `${site.siteUrl}/`),
  title,
  description,
  alternates: { canonical: "./" },
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: "Fluent with Annie",
    title,
    description,
    url: "./",
    images: [{ url: "og-image.jpg", width: 1200, height: 630, alt: "Fluent with Annie – Business English Coaching 1-1" }],
  },
  twitter: { card: "summary_large_image", title, description, images: ["og-image.jpg"] },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#9F1239",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      </head>
      <body>
        {children}
        <Tracking />
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

const title = "Font Wash · 海边邮局";
const description = "在海边邮局写信，按文案在本机精简字体。检查缺字、对照字形并下载 WOFF2、WOFF 或 TTF。";
export const metadata: Metadata = {
  title,
  description,
  applicationName: "Font Wash",
  openGraph: { title, description, type: "website" },
  icons: { icon: [{ url: "/harbor.svg", type: "image/svg+xml" }] },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}

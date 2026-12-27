import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NerpuCode — Learn AI and full-stack dev in your language",
  description:
    "A voice tutor that teaches AI and full-stack web development in Indian languages, built with Sarvam AI.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: "document.documentElement.classList.add('js')",
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}

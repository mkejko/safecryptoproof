import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SAFECRYPTOProof – Mainnet Forensics & Education",
  description: "Real-mainnet educational monitoring platform. Monitor, decode, and replay blockchain transactions safely.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen noise-bg antialiased">
        <div className="relative z-10">{children}</div>
      </body>
    </html>
  );
}

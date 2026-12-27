import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Krikbuzz Live", description: "Real-time cricket match centre" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}

import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "HealAI — Say it out loud. Someone is listening.",
    template: "%s · HealAI",
  },
  description:
    "HealAI is a voice-first AI emotional support companion. Speak for a few minutes, hear a calm reply, and think out loud. No chat box, no account, no saved history.",
  applicationName: "HealAI",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#eef2ec",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a className="skipLink" href="#main">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}

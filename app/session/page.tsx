import type { Metadata } from "next";
import SessionClient from "@/components/session/SessionClient";
import "./session.css";

export const metadata: Metadata = {
  title: "Voice room",
  description:
    "Open the HealAI voice room, allow your microphone, and talk about what’s on your mind. Voice only, no account, nothing saved.",
};

export default function SessionPage() {
  return <SessionClient />;
}

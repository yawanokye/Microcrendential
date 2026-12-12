import type { Metadata } from "next";
import "./globals.css";
import "./programme-activities.css";
import "./learning-labs.css";
import "@xterm/xterm/css/xterm.css";
import "./programmes.css";
import "./lab-visuals.css";
import "./modern-platform.css";
import "./commercial-course-studio.css";
import "./professional-public-landing.css";
import "./learning-discovery.css";
import "./open-library.css";
import "./certificate-template-platform.css";
import "./ucc-brand.css";
import "./policy.css";
import "./platform-mode.css";
import "./course-learning-workspace.css";
import "./learner-calendar.css";
import "./course-approvals.css";
import "./studio-assessments.css";
import { PlatformModeBanner } from "@/components/platform-mode-banner";

export const metadata: Metadata = {
  title: "UCC Growth+ Learning Platform",
  description: "Flexible, assessed and quality-assured learning from the University of Cape Coast.",
  icons: { icon: "/ucc_crest_approved_2026.png", shortcut: "/ucc_crest_approved_2026.png" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><PlatformModeBanner />{children}</body></html>;
}

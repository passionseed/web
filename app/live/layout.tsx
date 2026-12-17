import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Elemental Live",
  description: "ร่วมเล่นสดกับ Elemental Hackathon",
  robots: { index: false },
};

export const viewport: Viewport = {
  themeColor: "#0d0f12",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function LiveLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-[#0d0f12] text-[#f3efe6]">{children}</div>;
}

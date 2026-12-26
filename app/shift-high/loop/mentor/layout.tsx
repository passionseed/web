import type { Metadata } from "next";
import type { ReactNode } from "react";

import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";

/** Added to a phone's home screen, the mentor side opens as its own app instead of the whole site. */
export const metadata: Metadata = {
  manifest: LOOP_ROUTES.manifest,
  appleWebApp: { capable: true, title: "พี่ SHIFT High", statusBarStyle: "black-translucent" },
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}

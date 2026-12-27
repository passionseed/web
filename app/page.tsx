import type { Metadata } from "next";

import { HomePage } from "@/components/home/HomePage";
import { getHomeLead } from "@/lib/content/home-lead";
import { getHomeGallery } from "@/lib/supabase/home-gallery";

// What leads the page depends on today's date, not on the build's.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  return <HomePage gallery={await getHomeGallery()} lead={getHomeLead()} />;
}

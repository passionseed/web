import { redirect } from "next/navigation";

/** The test address from 2026-12-16. The page is now /request-for-winners. */
export default function Page() {
  redirect("/request-for-winners");
}

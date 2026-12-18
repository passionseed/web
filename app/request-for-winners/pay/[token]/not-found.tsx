import { RfwPayLost } from "@/components/request-for-winners/RfwPayLost";
import { SiteChrome } from "@/components/site/SiteChrome";

/** A pay link that doesn't exist: mistyped, cut short in a chat, or for a sign-up that was removed. */
export default function NotFound() {
  return (
    <SiteChrome src="request-for-winners">
      <RfwPayLost />
    </SiteChrome>
  );
}

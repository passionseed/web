import { RfwPayLost } from "@/components/request-for-winners/RfwPayLost";

/** A pay link that doesn't exist: mistyped, cut short in a chat, or for a sign-up that was removed. */
export default function NotFound() {
  return <RfwPayLost />;
}

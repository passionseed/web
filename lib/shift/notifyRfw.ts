import { postShiftWebhook, siteUrl } from "@/lib/shift/notifyDiscord";

/**
 * Pings the team's SHIFT channel when a Request for Winners slip arrives, so
 * someone checks it the same day. No names, contacts or amounts: those stay
 * in admin. Best effort, never throws.
 */
export async function notifyRfwSlip(): Promise<void> {
  await postShiftWebhook({
    embeds: [
      {
        title: "Request for Winners: a slip to check",
        description: `Open the list, look at the slip, then set the row to Paid.\n${siteUrl()}/admin/shift/high-interest`,
        color: 0xffd57a,
      },
    ],
  });
}

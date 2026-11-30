/**
 * Best effort post to the team's owner-uploads Discord channel
 * (ELEMENTAL_OWNER_UPLOADS_WEBHOOK_URL). The owner's action already worked,
 * so a missing webhook or a failed ping never reaches them.
 */
export async function pingOwnerChannel(content: string): Promise<void> {
  const webhook = process.env.ELEMENTAL_OWNER_UPLOADS_WEBHOOK_URL;
  if (!webhook) return;
  await fetch(webhook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
  }).catch((error) => console.error("Owner channel ping failed", error));
}

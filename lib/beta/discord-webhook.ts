/**
 * Discord posts for the app beta sign-up. Plain server helpers, not server
 * actions: nothing here may be exported from a "use server" file, because every
 * export there is a public endpoint. Callers check who is asking first.
 */

export interface BetaSignupData {
  fullName: string;
  nickname: string;
  email: string;
  phone: string;
  school: string;
  grade: string;
  platform: string;
  motivation: string;
  facultyInterest: string;
  majorInterest?: string;
  university?: string;
}

export async function postBetaSignupNotification(data: BetaSignupData) {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;

  if (!webhookUrl) {
    console.warn("DISCORD_WEBHOOK_URL not set, skipping notification");
    return;
  }

  const platformEmoji = data.platform.toLowerCase().includes("ios")
    ? "📱"
    : data.platform.toLowerCase().includes("android")
      ? "🤖"
      : "📱";

  const embed = {
    title: "🚀 New Beta Registration",
    description: `Someone just signed up for the Passion Seed App Beta!`,
    color: 0x00c49f, // Green
    fields: [
      {
        name: "👤 Name",
        value: `${data.fullName} (${data.nickname})`,
        inline: true,
      },
      {
        name: "📧 Email",
        value: data.email,
        inline: true,
      },
      {
        name: "🏫 School",
        value: data.school,
        inline: true,
      },
      {
        name: "🎓 Grade",
        value: data.grade,
        inline: true,
      },
      {
        name: `${platformEmoji} Platform`,
        value: data.platform,
        inline: true,
      },
      {
        name: "🎯 Faculty Interest",
        value: data.facultyInterest || "Not specified",
        inline: true,
      },
      {
        name: "💭 Motivation",
        value:
          data.motivation.length > 200
            ? data.motivation.substring(0, 200) + "..."
            : data.motivation,
        inline: false,
      },
    ],
    timestamp: new Date().toISOString(),
    footer: {
      text: "Passion Seed Beta Signups",
    },
  };

  const payload = {
    content: "@here New beta signup! 🎉",
    embeds: [embed],
  };

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      console.error(
        "Failed to send Discord notification:",
        response.status,
        await response.text(),
      );
    }
  } catch (error) {
    console.error("Error sending Discord notification:", error);
  }
}

/** Biggest evidence image we forward (Discord's webhook limit is 25 MB). */
export const BETA_EVIDENCE_MAX_BYTES = 8 * 1024 * 1024;

/**
 * One line of user text for a Discord message: no control characters, no
 * mentions (a zero-width space after every @), and a length cap.
 * `allowed_mentions` already stops pings; this keeps the text readable too.
 */
export function plainDiscordText(value: string, maxLength = 120): string {
  return value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/@/g, "@\u200b")
    .trim()
    .slice(0, maxLength);
}

export async function postBetaEvidence(
  file: Blob,
  userData: { fullName: string; email: string },
) {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;

  if (!webhookUrl) {
    console.warn("DISCORD_WEBHOOK_URL not set, skipping evidence upload");
    return;
  }

  const formData = new FormData();
  formData.append(
    "payload_json",
    JSON.stringify({
      content: `📸 Beta evidence uploaded by **${plainDiscordText(userData.fullName)}** (${plainDiscordText(userData.email)})`,
      allowed_mentions: { parse: [] },
    }),
  );
  formData.append("file", file);

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      console.error(
        "Failed to send evidence to Discord:",
        response.status,
        await response.text(),
      );
    }
  } catch (error) {
    console.error("Error sending evidence to Discord:", error);
  }
}

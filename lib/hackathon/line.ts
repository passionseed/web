import * as line from "@line/bot-sdk";
import { Resend } from "resend";
import type { MentorBooking, MentorProfile } from "@/types/mentor";

function getClient(): line.messagingApi.MessagingApiClient {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!token) throw new Error("LINE_CHANNEL_ACCESS_TOKEN is not set");
  return new line.messagingApi.MessagingApiClient({ channelAccessToken: token });
}

function formatLineTextMessage(text: string): line.messagingApi.TextMessage {
  return {
    type: "text",
    text,
  };
}

export function validateLineSignature(body: string, signature: string): boolean {
  const secret = process.env.LINE_CHANNEL_SECRET;
  if (!secret) throw new Error("LINE_CHANNEL_SECRET is not set");
  return line.validateSignature(body, secret, signature);
}

export async function sendLineConnectCode(lineUserId: string, code: string): Promise<void> {
  const client = getClient();
  const message = formatLineTextMessage(
    `สวัสดีครับ! 👋\n\nเพื่อเชื่อมต่อ Line กับระบบ PassionSeed Mentor กรุณานำโค้ดนี้ไปกรอกในหน้า Profile:\n\n🔑 ${code}\n\n(โค้ดนี้จะหมดอายุใน 10 นาที)`
  );
  await client.pushMessage({ to: lineUserId, messages: [message] });
}

export async function sendMentorBookingNotification(
  mentor: MentorProfile,
  booking: MentorBooking,
  bookerName: string
): Promise<void> {
  if (!mentor.line_user_id) {
    console.warn("[Line] Skipping mentor booking notification: mentor has no connected line_user_id", {
      mentorId: mentor.id,
      bookingId: booking.id,
    });
    return;
  }

  const client = getClient();
  const slotDate = new Date(booking.slot_datetime);
  const dateStr = slotDate.toLocaleDateString("th-TH", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Bangkok",
  });
  const timeStr = slotDate.toLocaleTimeString("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Bangkok",
  });

  const message = formatLineTextMessage(
    `📅 การจองใหม่!\n\nผู้จอง: ${bookerName}\nวันที่: ${dateStr}\nเวลา: ${timeStr}\nระยะเวลา: ${booking.duration_minutes} นาที${booking.notes ? `\nหมายเหตุ: ${booking.notes}` : ""}`
  );

  await client.pushMessage({
    to: mentor.line_user_id,
    messages: [message],
  });
}

export async function sendMentorSessionConfirmedNotification(
  mentor: MentorProfile,
  booking: MentorBooking & { discord_room: number }
): Promise<void> {
  if (!mentor.line_user_id) return;

  const client = getClient();
  const slotDate = new Date(booking.slot_datetime);
  const dateStr = slotDate.toLocaleDateString("th-TH", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Bangkok",
  });
  const timeStr = slotDate.toLocaleTimeString("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Bangkok",
  });

  const message = formatLineTextMessage(
    `✅ ยืนยันเซสชันแล้ว!\n\nวันที่: ${dateStr}\nเวลา: ${timeStr}\nระยะเวลา: ${booking.duration_minutes} นาที\n\n🎮 Discord Room: ${booking.discord_room}\n\n🔗 https://lin.ee/N5xIRuI`
  );

  await client.pushMessage({
    to: mentor.line_user_id,
    messages: [message],
  });
}

/**
 * An hour before an accepted Elemental team talk (lib/hackathon/elemental/
 * mentor-notify.ts), for a mentor who connected LINE. Returns false when they
 * haven't (their calendar invite carries the same reminder).
 */
export async function sendMentorTalkReminder(
  mentor: Pick<MentorProfile, "id" | "line_user_id">,
  talk: { slot_datetime: string; discord_room: number | null; team: string }
): Promise<boolean> {
  if (!mentor.line_user_id) return false;
  const slotDate = new Date(talk.slot_datetime);
  const timeStr = slotDate.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" });
  // DRAFT (Thai review): mentor-facing reminder.
  const message = formatLineTextMessage(
    [
      `⏰ อีกไม่ถึง 1 ชั่วโมง มีนัดคุยกับ ${talk.team}`,
      `เวลา: ${timeStr} น. (30 นาที)`,
      talk.discord_room ? `ห้อง Discord ที่ ${talk.discord_room}` : "ทีมงานจะแจ้งห้องเสียงบน Discord",
      "คุยกับทั้งทีมในห้องเสียงกลุ่มเท่านั้น ไม่คุยตัวต่อตัว",
    ].join("\n")
  );
  await getClient().pushMessage({ to: mentor.line_user_id, messages: [message] });
  return true;
}

/** Tells a mentor on LINE that a team cancelled its own talk, so they don't wait for it. */
export async function sendMentorTeamCancelledNotification(lineUserId: string, teamLabel: string, when: string): Promise<void> {
  const message = formatLineTextMessage(`${teamLabel} ยกเลิกนัดคุยกับคุณ ${when} แล้ว\n\nเวลานี้กลับไปเปิดให้ทีมอื่นจองได้`);
  await getClient().pushMessage({ to: lineUserId, messages: [message] });
}

export async function sendLineWelcomeMessage(lineUserId: string, mentorName: string): Promise<void> {
  const client = getClient();
  const message = formatLineTextMessage(
    `เชื่อมต่อสำเร็จ! 🎉\n\nสวัสดีครับ/ค่ะ คุณ${mentorName}\nคุณจะได้รับการแจ้งเตือนผ่าน Line เมื่อมีการจองเซสชันกับคุณ`
  );
  await client.pushMessage({ to: lineUserId, messages: [message] });
}

export async function replyLineTextMessage(replyToken: string, text: string): Promise<void> {
  const client = getClient();
  await client.replyMessage({
    replyToken,
    messages: [formatLineTextMessage(text)],
  });
}

export async function sendMentorAcceptedEmail(
  studentEmail: string,
  studentName: string,
  mentor: MentorProfile,
  booking: MentorBooking & { discord_room: number }
): Promise<void> {
  if (!process.env.RESEND_API_KEY) {
    console.log("[Resend] RESEND_API_KEY not set — skipping acceptance email");
    return;
  }

  if (!studentEmail || !studentEmail.includes("@")) {
    console.warn("[Resend] Invalid or missing student email — skipping acceptance email");
    return;
  }

  const safeStudentName = studentName || "Student";

  const resend = new Resend(process.env.RESEND_API_KEY);
  const slotDate = new Date(booking.slot_datetime);
  const dateStr = slotDate.toLocaleDateString("th-TH", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Bangkok",
  });
  const timeStr = slotDate.toLocaleTimeString("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Bangkok",
  });

  try {
    await resend.emails.send({
      from: "The Next Decade Hackathon 2026 <hi@noreply.passionseed.org>",
      to: studentEmail,
      subject: "Mentor ยืนยันการนัดหมายแล้ว - The Next Decade Hackathon 2026",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h1 style="color: #91C4E3;">Mentor ยืนยันการนัดหมายแล้ว ✅</h1>
          <p>สวัสดีครับ/ค่ะ คุณ${safeStudentName},</p>
          <p>
            <strong>${mentor.full_name}</strong> ยืนยันการนัดหมายของคุณแล้ว
          </p>
          <div style="margin: 20px 0; padding: 16px; background: #f0f9ff; border-left: 4px solid #91C4E3; border-radius: 4px;">
            <p style="margin: 0; color: #333; font-size: 14px;"><strong>วันที่:</strong> ${dateStr}</p>
            <p style="margin: 8px 0 0; color: #333; font-size: 14px;"><strong>เวลา:</strong> ${timeStr} น. (${booking.duration_minutes} นาที)</p>
            <p style="margin: 8px 0 0; color: #333; font-size: 14px;"><strong>ห้อง Discord:</strong> 🎙 ห้อง ${booking.discord_room}</p>
          </div>
          <p style="color: #666; font-size: 14px;">
            กรุณาเข้า Discord ก่อนเวลานัดหมาย และเข้าห้องที่กำหนดเพื่อพบกับ Mentor
          </p>
          <p style="color: #666; font-size: 14px;">
            ขอบคุณที่เข้าร่วม The Next Decade Hackathon 2026
          </p>
        </div>
      `,
    });
  } catch (err) {
    console.error("[Resend] Failed to send mentor accepted email:", err);
  }
}

export async function sendMentorCancellationEmail(
  studentEmail: string,
  studentName: string,
  mentor: MentorProfile,
  booking: MentorBooking,
  reason: string
): Promise<void> {
  if (!process.env.RESEND_API_KEY) {
    console.log("[Resend] RESEND_API_KEY not set — skipping cancellation email");
    return;
  }

  if (!studentEmail || !studentEmail.includes("@")) {
    console.warn("[Resend] Invalid or missing student email — skipping cancellation email");
    return;
  }

  if (!reason || reason.trim().length === 0) {
    console.warn("[Resend] No cancellation reason provided — skipping cancellation email");
    return;
  }

  const safeStudentName = studentName || "Student";

  const resend = new Resend(process.env.RESEND_API_KEY);
  const slotDate = new Date(booking.slot_datetime);
  const dateStr = slotDate.toLocaleDateString("th-TH", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Bangkok",
  });
  const timeStr = slotDate.toLocaleTimeString("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Bangkok",
  });

  try {
    await resend.emails.send({
      from: "The Next Decade Hackathon 2026 <hi@noreply.passionseed.org>",
      to: studentEmail,
      subject: "การจองเซสชัน Mentor ถูกยกเลิก - The Next Decade Hackathon 2026",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h1 style="color: #91C4E3;">เซสชัน Mentor ถูกยกเลิก</h1>
          <p>สวัสดีครับ/ค่ะ คุณ${safeStudentName},</p>
          <p>
            เซสชัน Mentor ที่ได้รับการยืนยันของคุณกับ <strong>${mentor.full_name}</strong>
            ในวันที่ <strong>${dateStr}</strong> เวลา <strong>${timeStr}</strong>
            (${booking.duration_minutes} นาที) ได้ถูกยกเลิกแล้ว
          </p>
          <div style="margin: 20px 0; padding: 16px; background: #f9f9f9; border-left: 4px solid #91C4E3; border-radius: 4px;">
            <p style="margin: 0; color: #333; font-size: 14px;"><strong>เหตุผลที่ยกเลิก:</strong></p>
            <p style="margin: 8px 0 0; color: #555; font-size: 14px;">${reason}</p>
          </div>
          <p style="color: #666; font-size: 14px;">
            เราขออภัยในความไม่สะดวกที่เกิดขึ้น หากต้องการนัดหมายใหม่
            สามารถเข้าไปจองเซสชันกับ Mentor ท่านอื่นได้ที่ระบบของเรา
          </p>
          <p style="color: #666; font-size: 14px;">
            ขอบคุณที่เข้าร่วม The Next Decade Hackathon 2026
          </p>
        </div>
      `,
    });
  } catch (err) {
    console.error("[Resend] Failed to send mentor cancellation email:", err);
  }
}

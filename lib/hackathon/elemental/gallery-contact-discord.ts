/**
 * Tells staff in #admin-chat when someone asks to meet a gallery team.
 *
 * Privacy: the post carries the project, team, organisation and the start of the message.
 * The visitor's name, email, phone and LINE stay on the admin page, and an email or phone
 * number typed inside the message is masked. A Discord failure never blocks the form: the
 * request is already saved, and the admin page is the record.
 */

import type { ContactInput } from "./gallery-contact";
import { plain, postToStaffChat, type StaffPost } from "./staff-discord";

const ADMIN_URL = "https://www.passionseed.org/admin/hackathon/contacts";
const MESSAGE_MAX = 300;
const MASK = "(ดูในหน้าแอดมิน)";

function maskContacts(text: string): string {
  return text.replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, MASK).replace(/\+?\d(?:[\s().-]*\d){8,}/g, MASK);
}

function shorten(text: string): string {
  const chars = Array.from(text);
  return chars.length > MESSAGE_MAX ? `${chars.slice(0, MESSAGE_MAX).join("")}…` : text;
}

/** The post's text. Pure, for tests. */
export function contactDiscordMessage(project: { projectName: string; teamName: string | null }, input: ContactInput): string {
  const work = [project.projectName, project.teamName].filter((t): t is string => Boolean(t)).map(plain).join(" · ");
  // Masked before it is cut, so a cut can't leave half a phone number behind.
  const message = plain(shorten(maskContacts(input.message).replace(/\s+/g, " ")));
  return [
    `🤝 มีคนอยากติดต่อทีมจากแกลเลอรี: **${work}**`,
    `จาก: ${input.organisation ? plain(maskContacts(input.organisation)) : "ไม่ได้ระบุหน่วยงาน"}`,
    `เรื่อง: ${message}`,
    `ดูช่องทางติดต่อและกดสถานะ: <${ADMIN_URL}>`,
  ].join("\n");
}

/** Never throws. */
export function notifyGalleryContact(project: { projectName: string; teamName: string | null }, input: ContactInput): Promise<StaffPost> {
  return postToStaffChat(contactDiscordMessage(project, input), { source: "gallery contact" });
}

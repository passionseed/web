/** @jest-environment node */
jest.mock("server-only", () => ({}));

import { PDFDocument } from "pdf-lib";

import { LETTER_DEFAULTS, letterContent, letterNumberLabel, letterStatus, lettersReady, thaiLongDate } from "../demo-day-letter";
import { letterFontSize, renderLetterPdf } from "../demo-day-letter-pdf";

const letter = {
  number: 27,
  issuedAt: new Date("2026-12-09T08:00:00Z"),
  school: "โรงเรียนตัวอย่างวิทยา",
  fullNameTh: "เด็กหญิงตัวอย่าง ทดสอบ",
  teamName: "เมนิเฟส",
};
const settings = { ...LETTER_DEFAULTS, signerName: "นายตัวอย่าง ผู้ลงนาม", hasSignature: true, hasStamp: false };

describe("Demo Day letter content", () => {
  it("numbers letters from PS-ELM 027 in the Buddhist year", () => {
    expect(letterNumberLabel(27)).toBe("ที่ PS-ELM 027/2569");
    expect(letterNumberLabel(105)).toBe("ที่ PS-ELM 105/2569");
  });

  it("dates the letter in Thai, Bangkok time", () => {
    expect(thaiLongDate(new Date("2026-12-09T20:00:00Z"))).toBe("10 ธันวาคม 2569");
  });

  it("is addressed to the school's director and names the student, team, date, time and venue", () => {
    const c = letterContent(letter, settings);
    expect(c.salutation).toBe("เรียน ผู้อำนวยการโรงเรียนตัวอย่างวิทยา");
    const body = c.paragraphs.join(" ");
    for (const part of ["เด็กหญิงตัวอย่าง ทดสอบ", "เมนิเฟส", "12 ธันวาคม 2569", "11:00", "13:00", "17:00", "CSII", "จุฬาลงกรณ์มหาวิทยาลัย"]) {
      expect(body).toContain(part);
    }
    expect(body).not.toContain("—");
    expect(c.subject).toContain("Demo Day");
    expect(c.contactLine).toContain("events@passionseed.org");
  });

  it("adds 'โรงเรียน' when the student typed only the school's name", () => {
    expect(letterContent({ ...letter, school: "สวนกุหลาบวิทยาลัย" }, settings).salutation).toBe("เรียน ผู้อำนวยการโรงเรียนสวนกุหลาบวิทยาลัย");
  });

  it("is ready to send only with a signer and a signature", () => {
    expect(lettersReady({ ...LETTER_DEFAULTS, hasSignature: false, hasStamp: false })).toBe(false);
    expect(lettersReady({ ...settings, signerName: "" })).toBe(false);
    expect(lettersReady(settings)).toBe(true);
  });
});

describe("renderLetterPdf", () => {
  it("makes a one-page A4 PDF", async () => {
    const pdf = await renderLetterPdf(letterContent(letter, settings), {});
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    const doc = await PDFDocument.load(pdf);
    expect(doc.getPageCount()).toBe(1);
    const { width, height } = doc.getPage(0).getSize();
    expect(Math.round(width)).toBe(595);
    expect(Math.round(height)).toBe(842);
    // For eyeballing the layout: LETTER_SAMPLE_OUT=/path/sample.pdf (LETTER_SAMPLE_SIGNATURE=/path/sig.png adds a signature).
    if (process.env.LETTER_SAMPLE_OUT) {
      const fs = await import("node:fs");
      const signature = process.env.LETTER_SAMPLE_SIGNATURE ? fs.readFileSync(process.env.LETTER_SAMPLE_SIGNATURE) : undefined;
      fs.writeFileSync(process.env.LETTER_SAMPLE_OUT, await renderLetterPdf(letterContent(letter, { ...settings, signerName: "Bunyasit Fang" }), { signature }));
    }
  }, 30000);
});

describe("letterStatus", () => {
  const row = { version: 1, sent_version: 0, send_outcome: null as null | "sent" | "closed" | "failed" | "no_discord" };
  it("names where each letter stands for staff", () => {
    expect(letterStatus(row, false, true)).toBe("waiting_signature");
    expect(letterStatus(row, true, false)).toBe("no_discord");
    expect(letterStatus(row, true, true)).toBe("waiting_bot");
    expect(letterStatus({ ...row, sent_version: 1, send_outcome: "sent" }, true, true)).toBe("sent");
    expect(letterStatus({ ...row, sent_version: 1, send_outcome: "closed" }, true, true)).toBe("dm_closed");
    expect(letterStatus({ ...row, send_outcome: "failed" }, true, true)).toBe("failed");
    // A fixed letter goes back in the queue.
    expect(letterStatus({ version: 2, sent_version: 1, send_outcome: "sent" }, true, true)).toBe("waiting_bot");
  });

describe("renderLetterPdf with the longest allowed fields", () => {
  it("still fits on one page", async () => {
    const long = (s: string) => s.repeat(200).slice(0, 200);
    const c = letterContent(
      { number: 9999, issuedAt: new Date(), school: long("โรงเรียนยาว"), fullNameTh: long("ชื่อยาวมาก"), teamName: long("Team") },
      { ...settings, signerName: "ก".repeat(120), signerTitle: "ข".repeat(120), contact: "x".repeat(200) },
    );
    // Everything is wrapped and the type shrinks until it fits above the contact line.
    const size = letterFontSize(c);
    expect(size).not.toBeNull();
    expect(size!).toBeLessThan(29);
    const pdf = await renderLetterPdf(c, {});
    expect((await PDFDocument.load(pdf)).getPageCount()).toBe(1);
  }, 30000);

  it("keeps the normal size for an ordinary letter", () => {
    expect(letterFontSize(letterContent(letter, settings))).toBe(29);
  });
});
});

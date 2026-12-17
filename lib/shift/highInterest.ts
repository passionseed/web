import { z } from "zod";

import { RFW_FORMS, rfwAttributionSchema } from "@/lib/shift/rfwFunnel";

/**
 * SHIFT High interest contract, shared by the /shift/high form and
 * /api/shift/high-interest. People scan a QR on a slide and leave their
 * contact; staff follow up. Nobody pays here.
 */

export const SHIFT_HIGH_INTEREST_PATH = "/shift/high";

const trimmed = (max: number, message: string) =>
  z.string().trim().min(1, message).max(max, "ยาวเกินไปนิด ลองย่อหน่อยนะ");

/** Digits only, with +66 / 66 turned back into the leading 0. */
export function cleanThaiPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (raw.trim().startsWith("+66")) return `0${digits.slice(2)}`;
  if (digits.startsWith("66") && digits.length === 11) return `0${digits.slice(2)}`;
  return digits;
}

export const shiftHighInterestSchema = z.object({
  /** Picked once by the form, so a double tap or a retry saves one row. */
  id: z.string().uuid().optional(),
  fullName: trimmed(80, "ใส่ชื่อ-นามสกุลด้วยนะ"),
  teamName: trimmed(80, "ใส่ชื่อทีมด้วยนะ"),
  phone: z
    .string()
    .transform(cleanThaiPhone)
    .pipe(
      z
        .string()
        .min(1, "ใส่เบอร์โทรด้วยนะ")
        .regex(/^0\d{8,9}$/, "เบอร์โทรดูไม่ถูกต้อง ลองใส่แบบ 0812345678"),
    ),
  lineId: trimmed(50, "ใส่ LINE ID ด้วยนะ"),
  reason: trimmed(1000, "เล่าสั้นๆ ก็ได้ ว่าทำไมถึงสนใจ"),
  /** Which form sent it (quick or talk: the info page, high: /shift/high). Dropped when malformed. */
  form: z.enum(RFW_FORMS).optional().catch(undefined),
  /** Where the visit came from (UTM tags, referrer, app). Never fails a sign-up. */
  attribution: rfwAttributionSchema.optional().catch(undefined),
  /** Honeypot. Humans never see it; bots fill it. */
  website: z.string().max(0).optional(),
});

export type ShiftHighInterestInput = z.input<typeof shiftHighInterestSchema>;
export type ShiftHighInterest = z.output<typeof shiftHighInterestSchema>;
export type ShiftHighInterestErrors = Partial<Record<keyof ShiftHighInterestInput, string>>;

export function toHighInterestErrors(error: z.ZodError): ShiftHighInterestErrors {
  const errors: ShiftHighInterestErrors = {};
  for (const issue of error.issues) {
    const field = issue.path[0] as keyof ShiftHighInterestInput | undefined;
    if (field && !errors[field]) errors[field] = issue.message;
  }
  return errors;
}

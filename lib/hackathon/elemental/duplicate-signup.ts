/**
 * One person, one sign-up (Big, 2026-11-30). Sign-up needs no login, so a
 * student who opens the team link again in another browser (Instagram's
 * in-app browser, then Safari) filled the form a second time. That made a
 * second, unpaid sign-up in the same team. One student then left the team
 * from the paid copy and was asked to pay again; another paid twice. 9 of 107
 * emails had two or three sign-ups.
 *
 * So a sign-up whose email or phone already has one that isn't cancelled is
 * turned away, and the page links go to the email on file. "This is someone
 * else" (newPerson) lets siblings on a parent's email or phone through.
 */

/** "Already signed up" answers one network gets in an hour, so the check can't be used to look people up in bulk. */
export const DUPLICATE_ANSWERS_PER_IP_PER_HOUR = 10;

/**
 * The forms a Thai mobile number is saved in: the form keeps "0812345678"
 * or "+66812345678" as typed (spaces and dashes removed), so both are looked up.
 */
export function phoneVariants(phone: string): string[] {
  const p = phone.replace(/[\s-]/g, "");
  if (/^0\d{8,9}$/.test(p)) return [p, `+66${p.slice(1)}`];
  if (/^\+66\d{8,9}$/.test(p)) return [p, `0${p.slice(3)}`];
  return [p];
}

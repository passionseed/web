import { formatDistanceToNow } from "date-fns";
import { th } from "date-fns/locale";

/** "5 นาทีที่แล้ว": relative times in Thai, like the rest of the board's chrome. */
export function ago(date: string | number | Date): string {
  return formatDistanceToNow(new Date(date), { addSuffix: true, locale: th });
}

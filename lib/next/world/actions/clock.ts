import { addDays, dayOf } from "../dates";
import { emit, type Handlers } from "../define";
import { letLapse } from "./partner";

export interface ClockActions {
  /** The preview's plain "skip to tomorrow". */
  passDay: Record<string, never>;
}

/** The hour each new day opens at, so the town is seen in every light. */
const HOURS = ["08:10", "11:40", "17:30", "07:20", "18:40", "12:15"];

export const clockHandlers: Handlers<ClockActions> = {
  passDay(world) {
    const day = addDays(dayOf(world.now), 1);
    const number = Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
    world.now = `${day}T${HOURS[number % HOURS.length]}`;
    letLapse(world);
    emit(world, { kind: "newDay", line: "เช้าวันใหม่ในย่าน" });
  },
};

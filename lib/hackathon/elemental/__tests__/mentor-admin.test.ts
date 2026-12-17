/**
 * @jest-environment node
 */
import { EVENT_WEEKDAYS, eventSlotCount, mentorVisibility, sortForAdmin, type AdminMentor } from "../mentor-admin";

const mentor = (over: Partial<AdminMentor>): AdminMentor => ({
  id: "m",
  name: "A",
  email: "",
  specialty: "",
  org: "",
  bio: "",
  photoUrl: null,
  element: null,
  approved: false,
  acceptingBookings: true,
  lineConnected: false,
  eventSlots: 0,
  createdAt: "2026-12-05T00:00:00Z",
  ...over,
});

describe("Elemental mentor admin", () => {
  test("the mentor days are Sunday to Wednesday in mentor_availability's Monday-first numbering", () => {
    expect([...EVENT_WEEKDAYS]).toEqual([6, 0, 1, 2]);
    expect(eventSlotCount([{ day_of_week: 0 }, { day_of_week: 2 }, { day_of_week: 3 }, { day_of_week: 4 }, { day_of_week: 6 }])).toBe(3);
  });

  test("names the first thing between a mentor and the teams", () => {
    expect(mentorVisibility({ approved: false, acceptingBookings: true, eventSlots: 8 })).toBe("not_approved");
    expect(mentorVisibility({ approved: true, acceptingBookings: false, eventSlots: 8 })).toBe("paused");
    expect(mentorVisibility({ approved: true, acceptingBookings: true, eventSlots: 0 })).toBe("no_hours");
    expect(mentorVisibility({ approved: true, acceptingBookings: true, eventSlots: 8 })).toBe("visible");
  });

  test("waiting sign-ups come first, oldest first, then approved by name", () => {
    const sorted = sortForAdmin([
      mentor({ id: "1", name: "Zed", approved: true }),
      mentor({ id: "2", name: "New", createdAt: "2026-12-05T09:00:00Z" }),
      mentor({ id: "3", name: "Amy", approved: true }),
      mentor({ id: "4", name: "Old", createdAt: "2026-12-04T09:00:00Z" }),
    ]);
    expect(sorted.map((m) => m.id)).toEqual(["4", "2", "3", "1"]);
  });
});

import { inlineTap, v } from "@/components/hackathon/elemental/share/ui";
import { DEMO_DAY_ICS_PATH, demoDayGoogleCalendarUrl } from "@/lib/hackathon/elemental/demo-day-calendar";

import { demoDayFacts, GUEST_COPY } from "./copy";

/** A plain underlined link, Thai first with the English beside it. */
function BiLink({ href, th, en, download }: { href: string; th: string; en: string; download?: boolean }) {
  const external = href.startsWith("http");
  return (
    <a
      href={href}
      className={inlineTap}
      style={{ color: v.text, fontSize: 15 }}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      {...(download ? { download: "elemental-demo-day.ics" } : {})}
    >
      {th} <span style={{ color: v.secondary }}>· {en}</span>
    </a>
  );
}

/** The Google Maps link for CSII. Used on the guest page and the confirmation. */
export function MapLink() {
  return <BiLink href={demoDayFacts().mapsUrl} {...GUEST_COPY.mapLink} />;
}

/** "Add to Google Calendar" and the .ics file, for the confirmation. */
export function CalendarLinks() {
  return (
    <div className="flex flex-col items-start gap-1">
      <BiLink href={demoDayGoogleCalendarUrl()} {...GUEST_COPY.calendarGoogle} />
      <BiLink href={DEMO_DAY_ICS_PATH} {...GUEST_COPY.calendarFile} download />
    </div>
  );
}

/**
 * The moment to offer the home-screen install: right after a win the student
 * made themselves (the day's check-in went in, or work was sent to a mentor),
 * never on load. The island fires it; InstallNudge, mounted beside the game,
 * listens. A window event keeps the island's components free of the nudge.
 */
export const INSTALL_MOMENT = "shift-island:install-moment";

export function signalInstallMoment(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(INSTALL_MOMENT));
}

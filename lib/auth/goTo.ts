/** A full page load, so the server sees the new session cookies. Its own file so tests can watch it. */
export function goTo(path: string): void {
  window.location.assign(path);
}

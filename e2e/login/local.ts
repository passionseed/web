// Next normalizes absolute route-handler redirects to localhost. Password
// recovery uses the configured public site origin for the entire round trip.
export const site = "http://127.0.0.1:38171";
export const app = site.replace("127.0.0.1", "localhost");
export const auth = "http://127.0.0.1:38172";

export function assertLocal(value: string) {
  if (!URL.canParse(value)) throw new Error("Expected a local Supabase URL");
  const url = new URL(value);
  if (
    url.protocol !== "http:" ||
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
    url.username ||
    url.password
  ) {
    throw new Error("Login tests require a local HTTP Supabase URL");
  }
}

export const invite = "a".repeat(32);
export const boardId = "00000000-0000-4000-a000-000000000001";
export const boardToken = "b".repeat(32);
export const team = "/shift-high/team";
export const home = "/hackathon/elemental/home";
export const discord = "/shift-high/discord";

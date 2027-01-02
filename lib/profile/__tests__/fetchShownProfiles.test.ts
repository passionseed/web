import { fetchShownProfiles, MAX_SHOWN_PROFILE_IDS } from "../fetchShownProfiles";

const fetchMock = jest.fn();
const realFetch = global.fetch;

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as never;
});
afterAll(() => {
  global.fetch = realFetch;
});

const row = (id: string) => ({
  id,
  username: `name-${id}`,
  shown_username: `name-${id}`,
  full_name: null,
  avatar_url: null,
});

it("asks once per person, in chunks", async () => {
  fetchMock.mockImplementation(async (_url, init) => ({
    ok: true,
    json: async () => ({ profiles: JSON.parse(init.body).ids.map(row) }),
  }));
  const ids = Array.from({ length: MAX_SHOWN_PROFILE_IDS + 5 }, (_, i) => `id${i}`);

  const shown = await fetchShownProfiles([...ids, "id0", null, undefined]);

  expect(fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body).ids.length)).toEqual([
    MAX_SHOWN_PROFILE_IDS,
    5,
  ]);
  expect(shown("id104").username).toBe("name-id104");
});

it("does not call the server for an empty list", async () => {
  const shown = await fetchShownProfiles([]);
  expect(fetchMock).not.toHaveBeenCalled();
  expect(shown(null).shown_username).toBe("สมาชิก");
});

it.each([
  ["an error status", async () => ({ ok: false, status: 401 })],
  ["a network failure", async () => Promise.reject(new Error("offline"))],
])("falls back to neutral names after %s", async (_name, reply) => {
  const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
  fetchMock.mockImplementation(reply);
  const shown = await fetchShownProfiles(["abc123"]);
  expect(shown("abc123")).toMatchObject({ username: null, shown_username: "สมาชิก abc123" });
  warn.mockRestore();
});

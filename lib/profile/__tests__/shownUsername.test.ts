import {
  isUsernamePicked,
  looksGenerated,
  neutralName,
  shownUsername,
  visibleUsername,
  withShownUsername,
} from "../shownUsername";

const ID = "1a2b3c4d-0000-4000-8000-00000abc123f";
const OTHER = "99999999-0000-4000-8000-000000000001";
const LABEL = "สมาชิก bc123f";

const profile = (over: object = {}) => ({
  id: ID,
  username: "test.person09",
  email: "test.person09@example.com",
  is_onboarded: false,
  full_name: null,
  ...over,
});

describe("looksGenerated", () => {
  it.each([
    ["the email part", "test.person09"],
    ["the email part in other letter case", "Test.Person09"],
    ["the email part with a clash number", "test.person09_12"],
    ["the whole email", "test.person09@example.com"],
    ["the id", "user_1a2b3c4d"],
    ["the id with a clash number", "user_1a2b3c4d_3"],
  ])("recognises %s", (_name, username) => {
    expect(looksGenerated(profile({ username }))).toBe(true);
  });

  it.each(["rocketfox", "test.person", "test.person09_x", "test.person091", "user_99999999"])(
    "leaves %s alone",
    (username) => {
      expect(looksGenerated(profile({ username }))).toBe(false);
    },
  );

  it("treats special characters in an email as plain text", () => {
    const email = "a.b+c@example.com";
    expect(looksGenerated(profile({ username: "a.b+c_2", email }))).toBe(true);
    expect(looksGenerated(profile({ username: "axb+c", email }))).toBe(false);
  });

  it("hides the name when the email was not loaded, but not when there is none", () => {
    expect(looksGenerated(profile({ username: "rocketfox", email: undefined }))).toBe(true);
    expect(looksGenerated(profile({ username: "rocketfox", email: null }))).toBe(false);
    expect(looksGenerated(profile({ username: "user_1a2b3c4d", email: null }))).toBe(true);
  });
});

describe("isUsernamePicked", () => {
  it("counts any username after onboarding", () => {
    expect(isUsernamePicked(profile({ is_onboarded: true }))).toBe(true);
  });
  it("counts a name that does not look generated", () => {
    expect(isUsernamePicked(profile({ username: "rocketfox" }))).toBe(true);
  });
  it.each([null, undefined, "", "  "])("never counts a missing username (%p)", (username) => {
    expect(isUsernamePicked(profile({ username, is_onboarded: true }))).toBe(false);
  });
});

describe("shownUsername", () => {
  it("gives other people a neutral name without the email part", () => {
    expect(shownUsername(profile(), { viewerId: OTHER })).toBe(LABEL);
    expect(shownUsername(profile())).toBe(LABEL);
  });
  it("uses the full name only where the place shows full names", () => {
    const named = profile({ full_name: "Example Name" });
    expect(shownUsername(named)).toBe(LABEL);
    expect(shownUsername(named, { showsFullName: true })).toBe("Example Name");
    expect(shownUsername(profile({ full_name: " " }), { showsFullName: true })).toBe(LABEL);
  });
  it("shows people their own username as it is", () => {
    expect(shownUsername(profile(), { viewerId: ID })).toBe("test.person09");
    expect(visibleUsername(profile(), ID)).toBe("test.person09");
  });
  it.each([null, undefined, ""])("never prints a missing username (%p)", (username) => {
    expect(shownUsername(profile({ username }), { viewerId: ID })).toBe(LABEL);
    expect(visibleUsername(profile({ username }), ID)).toBeNull();
  });
});

it("neutralName copes with a missing id", () => {
  expect(neutralName(null)).toBe("สมาชิก");
  expect(neutralName(undefined)).toBe("สมาชิก");
});

it("withShownUsername drops the columns that were only read to decide", () => {
  const row = { ...profile(), avatar_url: "a.png" };
  expect(withShownUsername(row)).toEqual({
    id: ID,
    username: LABEL,
    full_name: null,
    avatar_url: "a.png",
  });
});

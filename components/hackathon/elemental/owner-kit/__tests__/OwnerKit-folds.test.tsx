import { act, fireEvent, render, screen, within } from "@testing-library/react";

import type { OwnerConfirmRecord, OwnerRoles } from "@/lib/hackathon/elemental/owner-confirm";
import type { OwnerMentorView } from "@/lib/hackathon/elemental/owner-mentor-store";

import { OwnerHome } from "../OwnerHome";
import { OwnerKit, type OwnerKitProgressData } from "../OwnerKit";

const SIGNED = { org: "test-org", signature: "sig" };

const record = (roles: Partial<OwnerRoles> = {}): OwnerConfirmRecord => ({
  v: 1,
  org: SIGNED.org,
  element: "water",
  name: "ผู้ทดสอบ",
  title: "",
  credit: "องค์กรทดสอบ",
  email: "owner@example.org",
  roles: { clip: true, judge: false, demoDay: false, mentor: false, ...roles },
  terms: [],
  savedAt: "2026-12-01T03:00:00.000Z",
});

const progress = (patch: Partial<OwnerKitProgressData> = {}): OwnerKitProgressData => ({
  clips: 0,
  uploadsOpen: true,
  mentor: { cells: [], waiting: 0, awaitingApproval: false },
  ...patch,
});

const fold = (container: HTMLElement, id: string) => container.querySelector<HTMLDetailsElement>(`details#${id}`);
const openIds = (container: HTMLElement) => Array.from(container.querySelectorAll<HTMLDetailsElement>("details")).filter((d) => d.open).map((d) => d.id || d.querySelector("h2")?.textContent);

beforeAll(() => {
  // jsdom has no layout, so no scrolling.
  Element.prototype.scrollIntoView = jest.fn();
  // The Q&A picker loads taken times on mount; these tests only check folds, so it never answers.
  global.fetch = jest.fn(() => new Promise<Response>(() => {})) as typeof fetch;
});

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("OwnerKit: which section is open on arrival", () => {
  it("signed, not confirmed: the confirm form and the filming guide are open", () => {
    const { container } = render(<OwnerKit element="water" upload={SIGNED} confirmed={null} progress={progress()} />);
    expect(openIds(container)).toEqual(["confirm", "clip"]);
    expect(screen.getByRole("button", { name: "ยืนยันและบันทึก" })).toBeInTheDocument();
    // Status on top: confirm, the clip, and the portrait and logo all still to do.
    const status = container.querySelector<HTMLElement>("[data-owner-status]")!;
    expect(within(status).getByText("[เหลือ 3 ข้อ]")).toBeInTheDocument();
    expect(within(status).getByText("รูปคนเล่าและโลโก้").closest("a")).toHaveAttribute("href", "#upload");
    expect(within(status).getByText("เลือกว่าจะร่วมแบบไหน").closest("a")).toHaveAttribute("href", "#confirm");
    expect(within(status).getByText("ส่งคลิปเล่าโจทย์").closest("a")).toHaveAttribute("href", "#upload");
  });

  it("confirmed with the clip and nothing uploaded: the upload and the filming guide are open", () => {
    const { container } = render(<OwnerKit element="water" upload={SIGNED} confirmed={record()} progress={progress()} />);
    expect(openIds(container)).toEqual(["upload", "clip"]);
    // The closed confirm shows the chosen roles in one line, ticked.
    const confirm = fold(container, "confirm")!;
    expect(within(confirm.querySelector("summary")!).getByText("คลิปเล่าโจทย์")).toBeInTheDocument();
    expect(within(confirm.querySelector("summary")!).getByText("ทำแล้ว:")).toBeInTheDocument();
  });

  it("confirmed and the clip sent: everything closed, mentor line goes to the owner page", () => {
    const { container } = render(
      <OwnerKit
        element="water"
        upload={SIGNED}
        confirmed={record({ mentor: true })}
        progress={progress({
          clips: 1,
          slots: { portrait: "https://cdn.test/portrait-me.jpg", logo: "https://cdn.test/logo-org.png" },
          mentor: { cells: ["2026-12-06T10"], waiting: 0, awaitingApproval: false },
        })}
      />
    );
    expect(openIds(container)).toEqual([]);
    const status = container.querySelector<HTMLElement>("[data-owner-status]")!;
    expect(within(status).getByText("[ครบแล้ว]")).toBeInTheDocument();
    expect(within(status).getByText("เลือกเวลา Q&A").closest("a")).toHaveAttribute("href", "/hackathon/elemental/owner");
    expect(within(status).getByText("ส่งแล้ว 1 คลิป ส่งเพิ่มได้")).toBeInTheDocument();
    expect(within(status).getByText("ได้รับรูปคนเล่าและโลโก้แล้ว เปลี่ยนได้")).toBeInTheDocument();
  });

  it("clip sent but no logo yet: the photos line is still to do", () => {
    const { container } = render(
      <OwnerKit element="water" upload={SIGNED} confirmed={record()} progress={progress({ clips: 1, slots: { portrait: "https://cdn.test/portrait-me.jpg" } })} />
    );
    const status = container.querySelector<HTMLElement>("[data-owner-status]")!;
    expect(within(status).getByText("[เหลือ 1 ข้อ]")).toBeInTheDocument();
    expect(within(status).getByText("รูปคนเล่า ✓ · โลโก้ยังไม่ได้ส่ง")).toBeInTheDocument();
    // The upload fold has a picker for each, the portrait shown as sent.
    const upload = fold(container, "upload")!;
    expect(upload.querySelector('[data-owner-slot="portrait"]')).toHaveTextContent("ได้รับแล้ว");
    expect(upload.querySelector('[data-owner-slot="logo"]')).toHaveTextContent("เลือกรูป");
  });

  it("didn't pick the clip: the filming guide stays closed", () => {
    const { container } = render(<OwnerKit element="water" upload={SIGNED} confirmed={record({ clip: false, mentor: true })} progress={progress()} />);
    expect(openIds(container)).toEqual([]);
  });

  it("self-registered and waiting for approval: upload closed and says why, the filming guide open to film meanwhile", () => {
    const { container } = render(<OwnerKit element="water" upload={SIGNED} confirmed={record()} progress={progress({ uploadsOpen: false })} />);
    expect(openIds(container)).toEqual(["clip"]);
    expect(fold(container, "upload")!.textContent).toContain("ส่งไฟล์ได้หลังทีมงานยืนยัน");
    expect(fold(container, "upload")!.querySelector("input[type=file]")).toBeNull();
  });

  it("broken link: says so at the top and opens the LINE fallback", () => {
    const { container } = render(<OwnerKit element="water" upload={null} linkBroken />);
    expect(screen.getByRole("alert")).toHaveTextContent("ลิงก์อัปโหลดนี้ไม่ครบ");
    expect(openIds(container)).toEqual(["upload"]);
    expect(container.querySelector("[data-owner-status]")).toBeNull();
  });

  it("public guide: everything closed, reference sections numbered 01 to 04", () => {
    const { container } = render(<OwnerKit element={null} upload={null} />);
    expect(openIds(container)).toEqual([]);
    expect(Array.from(container.querySelectorAll("summary")).map((s) => s.textContent?.match(/\[(\d\d)\]/)?.[1])).toEqual(["01", "02", "03", "04"]);
  });

  it("gives every fold a real disclosure: summary toggles, at least 44px tall", () => {
    const { container } = render(<OwnerKit element="water" upload={SIGNED} confirmed={null} progress={progress()} />);
    for (const summary of Array.from(container.querySelectorAll("summary"))) {
      expect(summary.parentElement?.tagName).toBe("DETAILS");
      expect(summary.className).toContain("min-h-[64px]");
    }
  });
});

describe("OwnerKit: deep links open their section", () => {
  it("#upload on arrival opens the upload, as links in emails and LINE messages do", () => {
    window.history.replaceState(null, "", "/hackathon/elemental/owner-kit?o=test-org&s=sig#upload");
    const { container } = render(<OwnerKit element="water" upload={SIGNED} confirmed={null} progress={progress()} />);
    expect(fold(container, "upload")!.open).toBe(true);
  });

  it("#confirm on arrival opens the confirm form once they've confirmed", () => {
    window.history.replaceState(null, "", "/hackathon/elemental/owner-kit?o=test-org&s=sig#confirm");
    const { container } = render(<OwnerKit element="water" upload={SIGNED} confirmed={record()} progress={progress({ clips: 1 })} />);
    expect(fold(container, "confirm")!.open).toBe(true);
  });

  it("a hash change opens the matching section", () => {
    const { container } = render(<OwnerKit element="water" upload={SIGNED} confirmed={record()} progress={progress({ clips: 1 })} />);
    expect(fold(container, "upload")!.open).toBe(false);
    act(() => {
      window.history.replaceState(null, "", "#upload");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(fold(container, "upload")!.open).toBe(true);
  });

  it("the upload points back to the filming guide, and the tap opens it", () => {
    const { container } = render(<OwnerKit element="water" upload={SIGNED} confirmed={record()} progress={progress({ clips: 1 })} />);
    expect(fold(container, "clip")!.open).toBe(false);
    const pointer = within(fold(container, "upload")!).getByRole("link", { name: "ดูวิธีถ่ายที่ข้อ 02" });
    expect(pointer).toHaveAttribute("href", "#clip");
    expect(pointer.parentElement).toHaveTextContent("ยังไม่ได้ถ่าย ดูวิธีถ่ายที่ข้อ 02");
    fireEvent.click(pointer);
    expect(fold(container, "clip")!.open).toBe(true);
  });

  it("the broken-link fallback points to the filming guide too", () => {
    const { container } = render(<OwnerKit element="water" upload={null} linkBroken />);
    expect(within(fold(container, "upload")!).getByRole("link", { name: "ดูวิธีถ่ายที่ข้อ 02" })).toHaveAttribute("href", "#clip");
  });

  it("tapping a status line opens its section", () => {
    const { container } = render(<OwnerKit element="water" upload={SIGNED} confirmed={record()} progress={progress({ clips: 1 })} />);
    expect(fold(container, "confirm")!.open).toBe(false);
    const status = container.querySelector<HTMLElement>("[data-owner-status]")!;
    fireEvent.click(within(status).getByText("เลือกว่าจะร่วมแบบไหน"));
    expect(fold(container, "confirm")!.open).toBe(true);
  });
});

describe("OwnerHome: which item is open on arrival", () => {
  const mentor = (patch: Partial<OwnerMentorView> = {}): OwnerMentorView => ({ mentorId: null, approved: false, cells: [], bookings: [], ...patch });
  const home = (props: { confirmed: OwnerConfirmRecord | null; uploads?: { key: string }[]; mentorView?: OwnerMentorView; uploadsOpen?: boolean }) =>
    render(
      <OwnerHome
        org={SIGNED.org}
        element="water"
        signature={SIGNED.signature}
        confirmed={props.confirmed}
        uploads={(props.uploads ?? []).map((u) => ({ key: u.key, url: `https://example.org/${u.key}`, size: 1, uploadedAt: null }))}
        mentor={props.mentorView ?? mentor()}
        selfRegistered={false}
        uploadsOpen={props.uploadsOpen ?? true}
        mentorOnly={false}
        orgName="องค์กรทดสอบ"
        discordUrl={null}
        welcome={false}
      />
    );

  it("not confirmed: their choices", () => {
    expect(openIds(home({ confirmed: null }).container)).toEqual(["choices"]);
  });

  it("confirmed with the clip and nothing sent: the clip", () => {
    expect(openIds(home({ confirmed: record({ mentor: true }) }).container)).toEqual(["clip"]);
  });

  const CLIP = { key: "test-org/2026-12-01/1_a_talk.mp4" };
  const PORTRAIT = { key: "test-org/2026-12-01/2_b_portrait-me.jpg" };
  const LOGO = { key: "test-org/2026-12-01/3_c_logo-org.png" };

  it("clip sent, no portrait or logo yet: the photos item, which has both pickers", () => {
    const { container } = home({ confirmed: record({ mentor: true }), uploads: [CLIP] });
    expect(openIds(container)).toEqual(["photos"]);
    expect(fold(container, "photos")!.querySelectorAll("[data-owner-slot]")).toHaveLength(2);
    // The clip's uploader leaves the slots to the photos item.
    expect(fold(container, "clip")!.querySelector("[data-owner-slot]")).toBeNull();
  });

  it("clip, portrait and logo sent, mentor hours not picked: mentor", () => {
    expect(openIds(home({ confirmed: record({ mentor: true }), uploads: [CLIP, PORTRAIT, LOGO] }).container)).toEqual(["mentor"]);
  });

  it("a portrait isn't counted as a photo of the place", () => {
    const { container } = home({ confirmed: record(), uploads: [CLIP, PORTRAIT] });
    expect(within(fold(container, "place")!.querySelector("summary")!).queryByText(/ส่งรูปแล้ว/)).toBeNull();
    expect(within(fold(container, "photos")!.querySelector("summary")!).getByText("รูปคนเล่า ✓ · โลโก้ยังไม่ได้ส่ง")).toBeInTheDocument();
  });

  it("nothing left: all closed, and #place on arrival still opens its item", () => {
    window.history.replaceState(null, "", "/hackathon/elemental/owner#place");
    const { container } = home({ confirmed: record(), uploads: [CLIP, PORTRAIT, LOGO] });
    expect(openIds(container)).toEqual(["place"]);
  });
});

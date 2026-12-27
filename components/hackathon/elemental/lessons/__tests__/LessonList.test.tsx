import { render, screen, within } from "@testing-library/react";

import type { LessonViewer } from "@/lib/elemental/web/learn-actions";
import type { Lesson } from "@/lib/elemental/web/lessons";

jest.mock("@/utils/supabase/client", () => ({ createClient: () => ({ auth: { signInWithOAuth: jest.fn(), signOut: jest.fn() } }) }));

import { LEARN_COPY } from "../copy";
import { LessonList } from "../LessonList";

const q = { kind: "question" as const, prompt: "q" };
const LESSONS: Lesson[] = [
  { id: "one", title: "Lesson one", parts: [{ title: "a", youtubeId: null, stop: q }, { title: "b", youtubeId: null, stop: null }] },
  { id: "two", title: "Lesson two", parts: [{ title: "a", youtubeId: null, stop: q }, { title: "b", youtubeId: null, stop: q }] },
  { id: "three", title: "Lesson three", parts: [{ title: "a", youtubeId: null, stop: q }] },
];

function renderList(viewer: LessonViewer) {
  render(<LessonList lessons={LESSONS} viewer={viewer} lessonHref={(id) => `/l/${id}`} islandHref="/hackathon/island" />);
}

describe("LessonList", () => {
  it("shows each lesson with the viewer's own progress", () => {
    renderList({
      mode: "save",
      reason: null,
      progress: {
        one: { parts: [{ part: 0, answer: "x" }, { part: 1, answer: null }], finished: true },
        two: { parts: [{ part: 0, answer: "x" }], finished: false },
      },
    });
    const cards = within(screen.getByTestId("lesson-list")).getAllByRole("link");
    expect(cards.map((c) => c.getAttribute("href"))).toEqual(["/l/one", "/l/two", "/l/three"]);
    expect(cards[0]).toHaveTextContent(LEARN_COPY.statusFinished);
    expect(cards[1]).toHaveTextContent(LEARN_COPY.statusProgress(1, 2));
    expect(cards[2]).toHaveTextContent(LEARN_COPY.statusNew);
    expect(screen.getByTestId("viewer-mode")).toHaveAttribute("data-mode", "save");
  });

  it("tells an unlinked viewer it is watch only", () => {
    renderList({ mode: "watch", reason: "no_discord", progress: {} });
    const banner = screen.getByTestId("viewer-mode");
    expect(banner).toHaveAttribute("data-mode", "watch");
    expect(within(banner).getByText(LEARN_COPY.watchOnly)).toBeInTheDocument();
    expect(within(banner).getByRole("button", { name: LEARN_COPY.switchToDiscord })).toBeInTheDocument();
    expect(screen.getAllByText(new RegExp(LEARN_COPY.statusNew))).toHaveLength(3);
  });

  it("splits the lessons by workshop, numbered from 01 in each, the rest after them unheaded", () => {
    render(
      <LessonList
        lessons={LESSONS}
        groups={[
          { when: "Sat 19:00", title: "Evening", lessonIds: ["two"] },
          { when: "Sat 10:00", title: "Morning", lessonIds: ["one"] },
        ]}
        viewer={{ mode: "watch", reason: "signed_out", progress: {} }}
        lessonHref={(id) => `/l/${id}`}
        islandHref="/hackathon/island"
      />,
    );
    const sections = screen.getAllByTestId("lesson-section");
    expect(sections).toHaveLength(3);
    expect(within(sections[0]).getByRole("heading", { level: 2 })).toHaveTextContent("Evening");
    expect(sections[0]).toHaveTextContent("Sat 19:00");
    expect(within(sections[0]).getAllByRole("link").map((c) => c.getAttribute("href"))).toEqual(["/l/two"]);
    expect(within(sections[1]).getByRole("heading", { level: 2 })).toHaveTextContent("Morning");
    expect(within(sections[1]).getByRole("link")).toHaveTextContent(/^01/);
    expect(within(sections[2]).queryByRole("heading")).toBeNull();
    expect(within(sections[2]).getAllByRole("link").map((c) => c.getAttribute("href"))).toEqual(["/l/three"]);
  });

  it("links a workshop's Shorts playlist under its heading, in a new tab", () => {
    const playlist = "https://www.youtube.com/playlist?list=PLabc";
    render(
      <LessonList
        lessons={LESSONS}
        groups={[
          { when: "Sun 10:30", title: "Talk", lessonIds: ["one"], shortsPlaylist: playlist },
          { when: "Sat 10:00", title: "Morning", lessonIds: ["two"] },
        ]}
        viewer={{ mode: "watch", reason: "signed_out", progress: {} }}
        lessonHref={(id) => `/l/${id}`}
        islandHref="/hackathon/island"
      />,
    );
    const [talk, morning] = screen.getAllByTestId("lesson-section");
    const link = within(talk).getByRole("link", { name: LEARN_COPY.shortsLink });
    expect(link).toHaveAttribute("href", playlist);
    expect(link).toHaveAttribute("target", "_blank");
    expect(within(morning).queryByRole("link", { name: LEARN_COPY.shortsLink })).toBeNull();
  });

  it("shows a 16:9 picture on every card: the lesson's own, else YouTube's, else a plain box", () => {
    render(
      <LessonList
        lessons={[
          { id: "own", title: "บทเรียนมีรูป", thumbnail: "/elemental/lessons/own.jpg", parts: [{ title: "a", driveId: "1AbCdEfGhIjKlMnOpQrStUvWxYz0123", stop: null }] },
          { id: "yt", title: "บทเรียนยูทูบ", parts: [{ title: "a", youtubeId: "dQw4w9WgXcQ", stop: null }] },
          { id: "none", title: "บทเรียนไม่มีรูป", parts: [{ title: "a", youtubeId: null, stop: null }] },
        ]}
        viewer={{ mode: "watch", reason: "signed_out", progress: {} }}
        lessonHref={(id) => `/l/${id}`}
        islandHref="/hackathon/island"
      />,
    );
    const thumbs = screen.getAllByTestId("lesson-thumb");
    expect(thumbs).toHaveLength(3);
    const own = within(thumbs[0]).getByRole("img", { name: "บทเรียนมีรูป" });
    expect(own).toHaveAttribute("src", "/elemental/lessons/own.jpg");
    expect(own).toHaveAttribute("loading", "lazy");
    expect(within(thumbs[1]).getByRole("img", { name: "บทเรียนยูทูบ" })).toHaveAttribute("src", "https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg");
    expect(thumbs[2].querySelector("img")).toBeNull();
    // The picture adds no text: each card still reads from its number.
    expect(screen.getAllByRole("link", { name: /บทเรียน/ })[0]).toHaveTextContent(/^01/);
  });

  it("links back to the island", () => {
    renderList({ mode: "watch", reason: "signed_out", progress: {} });
    expect(screen.getByRole("link", { name: LEARN_COPY.toIsland })).toHaveAttribute("href", "/hackathon/island");
  });
});

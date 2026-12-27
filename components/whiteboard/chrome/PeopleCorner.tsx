"use client";

import { CaptureUpdateAction } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI, SocketId } from "@excalidraw/excalidraw/types";
import { Share2, Users } from "lucide-react";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import type { PresentUser } from "../useWhiteboardSync";
import { Face } from "./Face";
import { focusCanvas } from "./useActiveTool";
import { useDismiss } from "./useDismiss";

const MAX_FACES = 3;
/** Excalidraw's phone layout starts below 730px; the card has room for one face there. */
const NARROW = "(max-width: 729px)";

function useNarrow() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(NARROW);
    const update = () => setNarrow(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return narrow;
}

type Person = { userId: string; socketId: string; name: string; avatarUrl: string | null };

/** Who Excalidraw is following now, kept in sync with its follow events. */
function useFollowing(api: ExcalidrawImperativeAPI | null) {
  const [following, setFollowing] = useState<string | null>(null);
  useEffect(() => {
    if (!api) return;
    setFollowing(api.getAppState().userToFollow?.socketId ?? null);
    return api.onUserFollow(() => {
      // The event fires before the state settles on an unfollow + follow pair; read it after.
      queueMicrotask(() => setFollowing(api.getAppState().userToFollow?.socketId ?? null));
    });
  }, [api]);

  const toggle = useCallback(
    (person: Person) => {
      if (!api) return;
      const current = api.getAppState().userToFollow?.socketId ?? null;
      api.updateScene({
        appState: {
          userToFollow:
            current === person.socketId ? null : { socketId: person.socketId as SocketId, username: person.name },
        },
        captureUpdate: CaptureUpdateAction.NEVER,
      });
      // This card is outside Excalidraw's container: hand focus back so shortcuts keep working.
      focusCanvas();
    },
    [api],
  );
  return { following, toggle };
}

/**
 * The top-right card: everyone else on the board (click a face to follow their
 * view, again to stop), the shared timer, the Mentor button for staff and the
 * Share button.
 */
export const PeopleCorner = memo(function PeopleCorner({
  api,
  present,
  meId,
  timer,
  mentor,
  onShare,
  canShare = false,
}: {
  api: ExcalidrawImperativeAPI | null;
  present: PresentUser[];
  meId: string;
  timer: ReactNode;
  /** Staff only: opens the Mentor dashboard. */
  mentor?: ReactNode;
  onShare: () => void;
  /** Only the owner can share; everyone else opens the member list, so the button says so and drops the bloom. */
  canShare?: boolean;
}) {
  // The title card on the left takes whatever this card leaves (whiteboard.css, --wb-right-w).
  const cornerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = cornerRef.current;
    const room = el?.closest<HTMLElement>(".whiteboard-room");
    if (!el || !room || typeof ResizeObserver === "undefined") return;
    const update = () => room.style.setProperty("--wb-right-w", `${Math.ceil(el.getBoundingClientRect().width)}px`);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // One face per person (their first tab), without me.
  const people = useMemo(() => {
    const seen = new Set<string>([meId]);
    const list: Person[] = [];
    for (const p of present) {
      if (seen.has(p.userId)) continue;
      seen.add(p.userId);
      list.push({ userId: p.userId, socketId: p.socketId, name: p.name, avatarUrl: p.avatarUrl });
    }
    return list;
  }, [present, meId]);
  const { following, toggle } = useFollowing(api);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const closeMore = useCallback(() => {
    setMoreOpen(false);
    focusCanvas();
  }, []);
  useDismiss(moreRef, moreOpen, closeMore);

  const narrow = useNarrow();
  const max = narrow ? 1 : MAX_FACES;
  const followed = people.find((p) => p.socketId === following);
  // Keep the person being followed in view even when the list is long.
  const faces = followed && !people.slice(0, max).includes(followed) ? [followed, ...people.slice(0, max - 1)] : people.slice(0, max);
  const extra = people.length - faces.length;

  const faceButton = (p: Person) => {
    const on = p.socketId === following;
    const label = on ? `เลิกติดตาม ${p.name} · Stop following` : `ติดตามมุมมองของ ${p.name} · Follow ${p.name}`;
    return (
      <button
        key={p.socketId}
        type="button"
        onClick={() => toggle(p)}
        aria-label={label}
        aria-pressed={on}
        data-tip={label}
        data-tip-side="bottom"
        className={`wb-face-button ${on ? "wb-face-button--on" : ""}`}
      >
        <Face person={p} />
      </button>
    );
  };

  return (
    <div className="wb-corner wb-corner--right" ref={cornerRef}>
      {people.length > 0 && (
        <div className="wb-faces" ref={moreRef}>
          {faces.map((p) => faceButton(p))}
          {extra > 0 && (
            <button
              type="button"
              onClick={() => (moreOpen ? closeMore() : setMoreOpen(true))}
              aria-expanded={moreOpen}
              aria-label={`อีก ${extra} คน · ${extra} more`}
              data-tip={`ทุกคนในบอร์ด · Everyone here (${people.length})`}
              data-tip-side="bottom"
              className="wb-face-button"
            >
              <span className="wb-face wb-face--more">+{extra}</span>
            </button>
          )}
          {moreOpen && (
            <div className="wb-popover wb-popover--down right-0 w-64 p-1.5" role="menu">
              <p className="wb-popover__label">ออนไลน์ตอนนี้ · Online now</p>
              <ul className="max-h-72 overflow-y-auto">
                {people.map((p) => {
                  const on = p.socketId === following;
                  return (
                    <li key={p.socketId}>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          toggle(p);
                          setMoreOpen(false);
                        }}
                        className="wb-row"
                      >
                        <Face person={p} size={26} />
                        <span className="min-w-0 flex-1 truncate text-sm">{p.name}</span>
                        <span className="wb-soft text-xs">{on ? "กำลังติดตาม · Following" : "ติดตาม · Follow"}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}
      {timer}
      {mentor}
      {canShare ? (
        <button type="button" onClick={onShare} aria-label="แชร์บอร์ด · Share board" className="wb-share">
          {!narrow && <Share2 className="h-4 w-4" aria-hidden />}
          {narrow ? "แชร์" : "แชร์ · Share"}
        </button>
      ) : (
        <button type="button" onClick={onShare} aria-label="คนในบอร์ด · People on this board" className="wb-share wb-share--plain">
          <Users className="h-4 w-4" aria-hidden />
          {narrow ? "คนในบอร์ด" : "คนในบอร์ด · People"}
        </button>
      )}
    </div>
  );
});

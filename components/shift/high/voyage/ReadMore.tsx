"use client";

import { ArrowLeft } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { STOP_COPY } from "@/lib/content/shift-high/voyage-skills";

import f from "./flight.module.css";

/**
 * A button that opens the whole story over the flight. It closes back to the same stop with its own button, the phone's
 * Back or Esc, and the focus returns to where it was. `onOpen`: told when it opens and closes.
 */
export function ReadMore({ title, children, onOpen }: { title: string; children: ReactNode; onOpen: (open: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const closer = useRef<HTMLButtonElement>(null);
  const page = useRef<HTMLDivElement>(null);

  const show = () => {
    // One step in the browser's history, so Back closes this and not the flight.
    window.history.pushState(null, "", window.location.href);
    page.current?.scrollTo?.(0, 0);
    setOpen(true);
    onOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const button = opener.current;
    closer.current?.focus({ preventScroll: true });
    const close = () => {
      setOpen(false);
      onOpen(false);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") window.history.back();
    };
    window.addEventListener("popstate", close);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("popstate", close);
      window.removeEventListener("keydown", key);
      button?.focus({ preventScroll: true });
    };
  }, [open, onOpen]);

  return (
    <>
      <button ref={opener} type="button" className={f.more} aria-haspopup="dialog" inert={open} onClick={show}>
        {STOP_COPY.more}
      </button>
      <div className={f.sheet} data-open={open ? "true" : undefined} role="dialog" aria-modal="true" aria-label={title} inert={!open}>
        <button ref={closer} type="button" className={f.close} onClick={() => window.history.back()}>
          <ArrowLeft aria-hidden="true" />
          {STOP_COPY.close}
        </button>
        <div ref={page} className={f.page} tabIndex={-1}>
          <h1>{title}</h1>
          {children}
        </div>
      </div>
    </>
  );
}

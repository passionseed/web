"use client";

import { useEffect, useState } from "react";

import { SECTIONS } from "@/lib/content/shift-high/curriculum";

import s from "./curriculum.module.css";

/** The way to each section: the site nav's own glass pill, floating at the bottom, with the section being read underlined. */
export function JumpBar() {
  const [current, setCurrent] = useState<string>();

  useEffect(() => {
    // The section that crosses a line a third of the way down the screen.
    const watch = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) if (isIntersecting) setCurrent(target.id);
      },
      { rootMargin: "-33% 0px -66% 0px" },
    );
    for (const { id } of SECTIONS) {
      const section = document.getElementById(id);
      if (section) watch.observe(section);
    }
    return () => watch.disconnect();
  }, []);

  return (
    <nav className={s.jump} aria-label="ไปที่">
      <div className={`site-glass site-glass-pill ${s.pill}`}>
        {SECTIONS.map(({ id, tab }) => (
          <a key={id} href={`#${id}`} aria-current={id === current ? "true" : undefined}>
            {tab}
          </a>
        ))}
      </div>
    </nav>
  );
}

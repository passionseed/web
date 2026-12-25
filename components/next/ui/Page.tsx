"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { PlaceView } from "./PlaceView";
import { useWorld } from "@/lib/next/world/store";

interface PageProps {
  title: string;
  /** Shows that building, as it is right now, at the top: you walked in. */
  placeId?: string;
  /** Where "back" goes. The town by default. */
  back?: { href: string; label: string };
  children: ReactNode;
}

/** Every page behind the town uses this frame: the place, one heading, one column. */
export function Page({ title, placeId, back = { href: "/next", label: "กลับไปที่ย่าน" }, children }: PageProps) {
  const { ready } = useWorld();
  return (
    <>
      {placeId && <PlaceView placeId={placeId} />}
      <main className="nx-page">
        <Link href={back.href} className="nx-btn--plain nx-small" style={{ display: "inline-flex", alignItems: "center", minHeight: 48 }}>
          {back.label}
        </Link>
        <h1 className="nx-rise" style={{ margin: "4px 0 20px" }}>{title}</h1>
        {/* The saved town is read after the first paint; showing the starting one would flash the wrong state. */}
        {ready ? children : <div style={{ minHeight: 320 }} role="status" aria-label="กำลังเปิด" />}
      </main>
    </>
  );
}

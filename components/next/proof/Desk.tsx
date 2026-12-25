import Link from "next/link";
import type { ReactNode } from "react";

import { PlaceView } from "@/components/next/ui/PlaceView";
import { BACK } from "@/lib/next/proof/copy";
import type { Role } from "@/lib/next/types";
import { cn } from "@/lib/utils";

import { Dissolve } from "./Dissolve";
import { Closed } from "./Paper";
import css from "./proof.module.css";

interface WayBack {
  href: string;
  label: string;
}

/** Where a reader came from: a parent from the week, a visitor from the list, everyone else from the town. */
export function backFor(role: Role): WayBack {
  switch (role) {
    case "parent":
      return BACK.week;
    case "visitor":
      return BACK.people;
    default:
      return BACK.town;
  }
}

interface DeskProps {
  placeId?: string;
  /** A lower picture, when what comes under it has to fit on the first screen. */
  low?: boolean;
  back?: WayBack;
  children: ReactNode;
}

/**
 * Where the paper lies. With a place, its picture breaks up into the first sheet, the
 * house style for things people keep; without one, the sheet lies on the dark ground.
 */
export function Desk({ placeId, low, back, children }: DeskProps) {
  const way = back && (
    <Link href={back.href} className={css.back}>
      {back.label}
    </Link>
  );
  if (!placeId) {
    return (
      <div className={css.desk}>
        {way}
        <div className={css.pile}>{children}</div>
      </div>
    );
  }
  return (
    <div className={cn(css.desk, css.withPlace)}>
      <div className={css.place}>
        <PlaceView placeId={placeId} height={low ? 176 : 276} />
        <Dissolve className={css.dissolve} />
        {way}
      </div>
      <div className={css.pile}>{children}</div>
    </div>
  );
}

/** A page that isn't there, or isn't yours to read, with the way back to the town. */
export function ClosedDesk(props: { title: string; why: string }) {
  return (
    <Desk back={BACK.town}>
      <Closed {...props} />
    </Desk>
  );
}

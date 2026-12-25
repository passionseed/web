import Link from "next/link";
import type { ReactNode } from "react";

import { PlaceView } from "@/components/next/ui/PlaceView";
import { BACK } from "@/lib/next/proof/copy";
import type { Role } from "@/lib/next/types";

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
  back?: WayBack;
  children: ReactNode;
}

/** Where the paper lies: the building it's about on top, if there is one, then a way back. */
export function Desk({ placeId, back, children }: DeskProps) {
  return (
    <>
      {placeId && <PlaceView placeId={placeId} />}
      <div className={css.desk}>
        {back && (
          <Link href={back.href} className={css.back}>
            {back.label}
          </Link>
        )}
        <div className={css.pile}>{children}</div>
      </div>
    </>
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

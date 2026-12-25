"use client";

import { PeopleList } from "@/components/next/ui/Shell";
import { useWorld } from "@/lib/next/world/store";

export function TownPage() {
  const { me } = useWorld();
  return (
    <main className="nx-page" style={{ paddingTop: 40 }}>
      <h1>{me ? me.nick : "เดินเข้าไปเป็นใครดี"}</h1>
      <PeopleList />
    </main>
  );
}

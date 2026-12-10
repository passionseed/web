"use client";

import { useEffect, useState } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ShiftHighInterestRow } from "@/lib/shift/highInterestStore";

/**
 * Staff view of SHIFT High interest: who left their contact on /shift/high,
 * newest first, for the follow-up.
 */

type Load =
  | { state: "loading" }
  | { state: "error"; message: string }
  | { state: "ready"; interest: ShiftHighInterestRow[]; total: number };

export function formatSubmittedAt(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    timeZone: "Asia/Bangkok",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** The list itself: total on top, one row per sign-up, in the order given. */
export function ShiftHighInterestTable({ rows, total }: { rows: ShiftHighInterestRow[]; total: number }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          {total} {total === 1 ? "sign-up" : "sign-ups"}
        </CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nobody has filled in the form yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Submitted</TableHead>
                <TableHead>Full name</TableHead>
                <TableHead>Team</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>LINE ID</TableHead>
                <TableHead>Why interested</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                    {formatSubmittedAt(row.created_at)}
                  </TableCell>
                  <TableCell className="font-medium">{row.full_name}</TableCell>
                  <TableCell>{row.team_name}</TableCell>
                  <TableCell className="whitespace-nowrap text-sm">
                    <a href={`tel:${row.phone}`} className="underline underline-offset-2">
                      {row.phone}
                    </a>
                  </TableCell>
                  <TableCell className="text-sm">{row.line_id}</TableCell>
                  <TableCell className="min-w-56 max-w-md whitespace-pre-wrap text-sm text-muted-foreground">
                    {row.reason}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

export function AdminShiftHighInterest() {
  const [load, setLoad] = useState<Load>({ state: "loading" });

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/shift/high-interest")
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
        if (!cancelled) setLoad({ state: "ready", interest: body.interest, total: body.total });
      })
      .catch((error: Error) => {
        if (!cancelled) setLoad({ state: "error", message: error.message });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (load.state === "loading") return <p className="text-sm text-muted-foreground">Loading sign-ups…</p>;
  if (load.state === "error") {
    return <p className="text-sm text-destructive">Could not load sign-ups: {load.message}</p>;
  }

  return <ShiftHighInterestTable rows={load.interest} total={load.total} />;
}

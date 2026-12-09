"use client";

import { ParentSignPanel } from "@/components/hackathon/elemental/demo-day-rsvp/ParentSignPanel";

import { signByLink } from "./actions";

export function ParentLinkSign({ formId, studentName, teamName }: { formId: string; studentName: string; teamName: string }) {
  return <ParentSignPanel studentName={studentName} teamName={teamName} onSign={(input) => signByLink(formId, input)} />;
}

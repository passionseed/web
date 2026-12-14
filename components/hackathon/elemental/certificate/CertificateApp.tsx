"use client";

import { useMemo } from "react";

import type { ElementKey } from "@/components/hackathon/elemental/media";
import type { CertificateFormat } from "@/lib/hackathon/elemental/certificate";
import type { CertificatePageState } from "@/lib/hackathon/elemental/feedback";

import { demoApi, liveApi } from "./api";
import { CertificateFlow } from "./CertificateFlow";
import type { ImageUrl } from "./CertificateView";

export const CERTIFICATE_PATH = "/hackathon/elemental/certificate";

/** The signed-in student's own flow: the real API and their own image routes. */
export function LiveCertificateApp({ state, draftKey }: { state: CertificatePageState; draftKey: string }) {
  const imageUrl: ImageUrl = (format: CertificateFormat, opts) => {
    const q = new URLSearchParams();
    // The name in the query only busts the browser's copy after a rename; the server reads the saved name.
    if (opts?.name) q.set("v", String(hash(opts.name)));
    if (opts?.download) q.set("download", "1");
    if (opts?.layers) q.set("layers", "1");
    if (opts?.lang === "en") q.set("lang", "en");
    return `${CERTIFICATE_PATH}/image/${format}?${q}`;
  };
  return <CertificateFlow state={state} api={liveApi} imageUrl={imageUrl} draftKey={draftKey} />;
}

/** The demo: nothing leaves the browser except the sample image requests. */
export function DemoCertificateApp({ state, element, draftKey }: { state: CertificatePageState; element: ElementKey | null; draftKey: string }) {
  const api = useMemo(() => demoApi(), []);
  const imageUrl: ImageUrl = (format, opts) => {
    const q = new URLSearchParams();
    q.set("name", opts?.name || state.facts.suggestedName);
    if (state.facts.teamName) q.set("team", state.facts.teamName);
    if (element) q.set("element", element);
    if (state.facts.kind) q.set("kind", state.facts.kind);
    if (opts?.download) q.set("download", "1");
    if (opts?.layers) q.set("layers", "1");
    if (opts?.lang === "en") q.set("lang", "en");
    return `${CERTIFICATE_PATH}/demo/image/${format}?${q}`;
  };
  return <CertificateFlow key={JSON.stringify(state)} state={state} api={api} imageUrl={imageUrl} draftKey={draftKey} />;
}

function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (Math.imul(31, h) + text.charCodeAt(i)) | 0;
  return h >>> 0;
}

"use client";

import { useEffect, useState } from "react";

import type { ApplyWay } from "./applyDraft";
import { RfwApplyPanel } from "./RfwApplyPanel";

/** The form at the end of the page. A link from another page to #talk opens it on "talk first". */
export function RfwFinalePanel() {
  const [way, setWay] = useState<ApplyWay>("pay");
  useEffect(() => {
    if (window.location.hash === "#talk") setWay("talk");
  }, []);
  return (
    <div id="pay" data-rfw-section="pay" className="scroll-mt-20 border-t-2 border-[#ffd57a] bg-[#17131d] p-5 sm:p-8">
      <span id="talk" className="block scroll-mt-28" />
      <RfwApplyPanel way={way} onWay={setWay} />
    </div>
  );
}

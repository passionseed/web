"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

import { setConsentPresenter } from "@/lib/consent/client";
import type { ConsentFeature, ConsentNeeds } from "@/lib/consent/features";

// Loaded only when someone is asked: most visits never need it.
const ConsentDialog = dynamic(() => import("./ConsentDialog").then((m) => m.ConsentDialog), { ssr: false });

type Ask = { feature: ConsentFeature; needs: ConsentNeeds; settle: (answered: boolean) => void };

/** Mounted once in the root layout: shows the birth date and parent ask over whatever page needed it. */
export function ConsentHost() {
  const [ask, setAsk] = useState<Ask | null>(null);

  useEffect(() => {
    setConsentPresenter(
      (feature, needs) =>
        new Promise<boolean>((resolve) => {
          setAsk({
            feature,
            needs,
            settle: (answered) => {
              setAsk(null);
              resolve(answered);
            },
          });
        })
    );
    return () => setConsentPresenter(null);
  }, []);

  if (!ask) return null;
  return <ConsentDialog feature={ask.feature} needs={ask.needs} onSettled={ask.settle} />;
}

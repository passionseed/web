"use client";

import { useState, useTransition } from "react";

import { setGalleryShown } from "@/app/admin/hackathon/hand-ins/actions";

/** The "Show in gallery" switch on one hand-in row. */
export function GallerySwitch({ id, shown: initial }: { id: string; shown: boolean }) {
  const [shown, setShown] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function toggle() {
    const next = !shown;
    setError(null);
    startTransition(async () => {
      const result = await setGalleryShown({ id, shown: next });
      if (result.ok) setShown(next);
      else setError(result.error);
    });
  }

  return (
    <div className="space-y-1">
      <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm">
        <input type="checkbox" checked={shown} onChange={toggle} disabled={pending} className="h-4 w-4" />
        {shown ? "In gallery" : "Hidden"}
      </label>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

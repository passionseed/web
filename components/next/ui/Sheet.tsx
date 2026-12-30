"use client";

import type { ReactNode } from "react";
import { Drawer } from "vaul";

interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Hide the title when the content already says it. Screen readers still get it. */
  hideTitle?: boolean;
  children: ReactNode;
}

/** A sheet from the bottom. Drag it down, tap outside or press Escape to close. */
export function Sheet({ open, onOpenChange, title, hideTitle, children }: SheetProps) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} shouldScaleBackground={false}>
      <Drawer.Portal>
        <Drawer.Overlay className="nx nx-sheet__shade" />
        <Drawer.Content className="nx nx-sheet" aria-describedby={undefined}>
          <div className="nx-sheet__grip" aria-hidden />
          <div className="nx-sheet__body">
            <Drawer.Title asChild>
              <h2 className={hideTitle ? "sr-only" : undefined} style={hideTitle ? undefined : { margin: "0 0 16px" }}>
                {title}
              </h2>
            </Drawer.Title>
            {children}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

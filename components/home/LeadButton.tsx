import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { ShiftApplyButton } from "@/components/shift/ShiftApplyButton";
import { ShiftAttributedLink } from "@/components/shift/ShiftAttributedLink";
import type { LeadCta } from "@/lib/content/home-lead";

/**
 * The site's main button, pointed at whatever leads right now (see
 * lib/content/home-lead.ts). A SHIFT round keeps ShiftApplyButton, which
 * fires the Meta pixel; SHIFT High counts its own visits from the UTM tags on
 * the link, so it must not count as a SHIFT checkout. With `icon`, the
 * button shows only the icon and the words become its accessible name.
 */
export function LeadButton({
  cta,
  location,
  label,
  icon,
  className = "",
}: {
  cta: LeadCta;
  location: string;
  label?: string;
  icon?: ReactNode;
  className?: string;
}) {
  const text = label ?? cta.label;
  if (cta.kind === "shift") {
    return (
      <ShiftApplyButton href={cta.href} location={location} className={className}>
        {text}
      </ShiftApplyButton>
    );
  }
  const inner = icon ?? (
    <>
      <span>{text}</span>
      <ArrowRight className="h-4 w-4" />
    </>
  );
  const named = icon ? { "aria-label": text, title: text } : {};
  if (cta.kind === "shift-next") {
    return (
      <ShiftAttributedLink href={cta.href} className={`shift-button ${className}`} {...named}>
        {inner}
      </ShiftAttributedLink>
    );
  }
  return (
    <Link href={cta.href} className={`shift-button ${className}`} {...named}>
      {inner}
    </Link>
  );
}

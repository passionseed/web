"use client";

import { ArrowLeft } from "lucide-react";

interface BackButtonProps {
  label: string;
  onClick: () => void;
}

export function BackButton({ label, onClick }: BackButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="-ml-1 inline-flex min-h-11 items-center gap-2 pr-3 font-medium text-[var(--site-secondary)] transition-transform active:-translate-x-1"
    >
      <ArrowLeft className="h-5 w-5" aria-hidden="true" />
      {label}
    </button>
  );
}

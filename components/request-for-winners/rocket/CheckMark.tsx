import type { CheckState } from "./checks";

const SIZE = {
  sm: "h-3 w-3 text-[9px]",
  lg: "h-5 w-5 text-sm",
} as const;

/** The box in front of a check: empty, pulsing, crossed or ticked. */
export function CheckMark({ state, color, size = "sm" }: { state: CheckState; color: string; size?: keyof typeof SIZE }) {
  const box = `grid shrink-0 place-items-center leading-none ${SIZE[size]}`;
  if (state === "passed") {
    return (
      <span aria-hidden="true" className={`${box} text-[#03040b]`} style={{ backgroundColor: color }}>
        ✓
      </span>
    );
  }
  if (state === "failed") {
    return (
      <span aria-hidden="true" className={`${box} bg-[#ff6b5a] font-bold text-[#03040b]`}>
        ✕
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${box} border ${state === "checking" ? "animate-pulse" : ""}`}
      style={{ borderColor: color, backgroundColor: state === "checking" ? `${color}66` : "transparent" }}
    />
  );
}

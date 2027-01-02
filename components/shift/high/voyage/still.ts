/** True when the phone asks for less motion: then nothing flies, and every page is simply there. */
export const isStill = (): boolean => typeof window === "undefined" || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

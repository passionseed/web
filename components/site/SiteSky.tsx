import { preload } from "react-dom";

const SMALL = "(max-width: 639px)";
const WIDE = "(min-width: 640px)";

/**
 * The /shift dawn sky as one flat picture. It used to be three live halftone
 * filters, a blend layer and a 7,200 px planet, which dropped frames on every
 * scroll. `OrbitSky` still draws it for posters; these files are a render of
 * it. Set --horizon on the section to say how far down the ground starts
 * (.site-sky in components/home/home.css).
 */
export function SiteSky() {
  preload("/home/sky-s.webp", { as: "image", media: SMALL, fetchPriority: "high" });
  preload("/home/sky-l.webp", { as: "image", media: WIDE, fetchPriority: "high" });
  return <div aria-hidden="true" className="site-sky pointer-events-none absolute inset-x-0" />;
}

/** The sunrise behind the last call: the same picture trick, from below. */
export function SiteSunrise() {
  return (
    <picture aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 block h-[460px] overflow-hidden">
      <source media={SMALL} srcSet="/home/sunrise-s.webp" />
      <img
        src="/home/sunrise-l.webp"
        alt=""
        loading="lazy"
        decoding="async"
        className="absolute bottom-0 left-1/2 h-[460px] w-[max(100%,480px)] max-w-none -translate-x-1/2 object-cover object-bottom"
      />
    </picture>
  );
}

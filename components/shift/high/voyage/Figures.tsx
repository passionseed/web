import p from "./story.module.css";

/** Plain solid shapes, in the colour of the words around them. */
export const Person = () => (
  <svg className={p.person} viewBox="0 0 24 32" aria-hidden="true">
    <circle cx="12" cy="7.5" r="6" fill="currentColor" />
    <path d="M1.5 32 V27 A10.5 10.5 0 0 1 22.5 27 V32 Z" fill="currentColor" />
  </svg>
);

/** `count` people, and after them those who are not there yet. */
export const People = ({ count, all = count }: { count: number; all?: number }) => (
  <span className={p.people} aria-hidden="true">
    {Array.from({ length: all }, (_, i) => (
      <span key={i} data-dim={i >= count ? "true" : undefined}>
        <Person />
      </span>
    ))}
  </span>
);

export const Phone = () => (
  <svg className={p.phone} viewBox="0 0 28 48" aria-hidden="true">
    <path fillRule="evenodd" d="M6 0 H22 A6 6 0 0 1 28 6 V42 A6 6 0 0 1 22 48 H6 A6 6 0 0 1 0 42 V6 A6 6 0 0 1 6 0 Z M4 7 V37 H24 V7 Z" fill="currentColor" />
    <path d="M8 13 H20 M8 19 H16" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    <rect x="8" y="26" width="12" height="6" rx="3" fill="var(--key)" />
  </svg>
);

/** A page with one line written anew. */
export const Page = () => (
  <svg className={p.phone} viewBox="0 0 36 48" aria-hidden="true">
    <path d="M5 0 H24 L36 12 V43 A5 5 0 0 1 31 48 H5 A5 5 0 0 1 0 43 V5 A5 5 0 0 1 5 0 Z" fill="currentColor" />
    <path d="M8 18 H28 M8 26 H22" stroke="var(--bg)" strokeWidth="3" strokeLinecap="round" />
    <path d="M8 35 H26" stroke="var(--key-ink)" strokeWidth="4.5" strokeLinecap="round" />
  </svg>
);

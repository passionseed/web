import { ShiftRows, ShiftSection } from "@/components/shift/ShiftSub";
import { SHIFT_COHORTS } from "@/lib/content/shift-cohort";

/**
 * Live projects alumni already shipped, from each round's public showcase.
 * Titles and pitches only: students are minors, so no names or handles.
 */

const SHOWN = 6;

function showcaseProjects() {
  const all = SHIFT_COHORTS.flatMap((cohort) =>
    (cohort.showcase ?? []).map((project) => ({ ...project, cohort: cohort.name })),
  );
  // Strongest first, then the rest in round order.
  return [...all.filter((p) => p.featured), ...all.filter((p) => !p.featured)].slice(0, SHOWN);
}

export function AlumniShowcase() {
  const projects = showcaseProjects();
  if (projects.length === 0) return null;

  return (
    <ShiftSection id="alumni-built" title="ศิษย์เก่าสร้างอะไรไปแล้ว">
      <ShiftRows two rows={projects.map((p) => ({ title: p.title, body: p.pitch, small: p.cohort, href: p.url }))} />
    </ShiftSection>
  );
}

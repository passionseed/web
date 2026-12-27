import { ShiftSection } from "@/components/shift/ShiftSub";
import sub from "@/components/shift/shiftSub.module.css";
import { TestimonialQuote } from "@/components/shift/TestimonialQuote";
import { SCHOOL_VOICES } from "@/lib/content/shift-school";

/** Real quotes only, pulled by reference from shift-testimonials / shift-voices. */
export function SchoolVoices() {
  return (
    <ShiftSection id="voices" title={SCHOOL_VOICES.heading}>
      <div className={sub.quotes}>
        {SCHOOL_VOICES.cards.map((card) => (
          <figure key={card.quote}>
            <TestimonialQuote card={card} />
            <figcaption>
              {card.name}
              <span>{card.meta}</span>
              {card.project && (
                <a href={card.project.url} target="_blank" rel="noopener noreferrer" className="site-link">
                  {card.project.title}
                </a>
              )}
            </figcaption>
          </figure>
        ))}
      </div>
      <p className={`${sub.quiet} mt-6 text-sm`}>{SCHOOL_VOICES.source}</p>
    </ShiftSection>
  );
}

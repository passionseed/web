import { Phrases } from "@/components/about/Phrases";
import { RisoHeading } from "@/components/shift/ShiftRiso";
import { HOME_VOICES } from "@/lib/content/home";
import { SHIFT_FEEDBACK_TESTIMONIALS } from "@/lib/content/shift-testimonials";

const QUOTES = HOME_VOICES.ids.flatMap((id) => SHIFT_FEEDBACK_TESTIMONIALS.filter((card) => card.id === id));

/** Two things past students wrote, in their own words, on slips of paper. */
export function HomeVoices() {
  return (
    <section className="home-section">
      <div className="home-wrap">
        <RisoHeading>
          <Phrases text={HOME_VOICES.heading} />
        </RisoHeading>
        <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:mt-10 lg:gap-8">
          {QUOTES.map((card) => (
            <figure key={card.id} className="home-slip">
              <blockquote>{card.quote}</blockquote>
              <figcaption>
                {card.name} · {card.meta}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

import type { ShiftOffer as Offer } from "@/lib/me/offer";

import s from "./me.module.css";
import { Links, MainButton } from "./parts";

/** The SHIFT round open now: what it is, when, the price and the way in. */
export function ShiftOffer({ offer }: { offer: Offer }) {
  return (
    <section className={s.main} aria-labelledby="offer-heading">
      <h2 id="offer-heading" className={s.title}>
        <Phrases of={offer.title} />
      </h2>
      <p className={s.lead}>
        <Phrases of={offer.when} />
      </p>
      <p className={s.text}>{offer.price}</p>
      {offer.reason && <p className={s.reason}>{offer.reason}</p>}
      <div className={s.actions}>
        <MainButton link={offer.apply} />
        <Links links={[offer.details]} />
      </div>
    </section>
  );
}

function Phrases({ of }: { of: string[] }) {
  return of.map((phrase) => (
    <span key={phrase} className={s.phrase}>
      {phrase}
    </span>
  ));
}

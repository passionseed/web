import { trirong } from "@/components/hackathon/elemental/fonts";

import { RfwCalendar } from "./RfwCalendar";
import { RfwFinale } from "./RfwFinale";
import { RfwHero } from "./RfwHero";
import { RfwPaySheet } from "./RfwPaySheet";
import { RfwQuestions } from "./RfwQuestions";
import { RfwTopBar } from "./RfwTopBar";
import { RfwTracker } from "./RfwTracker";
import { RfwLaunch } from "./rocket/RfwLaunch";

/**
 * /request-for-winners: for students who have won a contest. One job, paying
 * ฿499 to join, so every gold button opens the same short form (RfwPaySheet)
 * and that form hands over to the PromptPay QR. Top to bottom: what it is and
 * the price, the 4 weeks as a launch, the dates, the questions people ask
 * first, and the form again.
 * Every fact comes from ./facts.ts; unknown facts stay off the page.
 */
export function RequestForWinnersPage() {
  return (
    <main className={`${trirong.variable} min-h-screen overflow-x-clip bg-[#05060c] text-[#faf8f4]`}>
      <RfwTracker page="info" />
      <RfwTopBar payHref="#pay" pinned />
      <RfwHero />
      <RfwLaunch />
      <RfwCalendar />
      <RfwQuestions />
      <RfwFinale />
      <RfwPaySheet />
    </main>
  );
}

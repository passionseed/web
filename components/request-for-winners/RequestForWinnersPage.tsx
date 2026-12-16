import { trirong } from "@/components/hackathon/elemental/fonts";

import { RfwCalendar } from "./RfwCalendar";
import { RfwFinale } from "./RfwFinale";
import { RfwHero } from "./RfwHero";
import { RfwPaySheet } from "./RfwPaySheet";
import { RfwPinnedBar } from "./RfwPinnedBar";
import { RfwQuestions } from "./RfwQuestions";

import { RfwTracker } from "./RfwTracker";
import { RfwLaunch } from "./rocket/RfwLaunch";

/**
 * /request-for-winners: for students who have won a contest. One job, joining,
 * so every button opens the same short form (RfwPaySheet) on one of its two
 * ways in: apply and pay by PromptPay QR, or leave a number and talk first. Top to bottom: what it is,
 * the 4 weeks as a launch, the dates, the questions people ask
 * first, and the form again.
 * Every fact comes from ./facts.ts; unknown facts stay off the page.
 */
export function RequestForWinnersPage() {
  return (
    <main className={`${trirong.variable} min-h-screen overflow-x-clip bg-[#05060c] text-[#faf8f4]`}>
      <RfwTracker page="info" />
      <RfwPinnedBar />
      <RfwHero />
      <RfwLaunch />
      <RfwCalendar />
      <RfwQuestions />
      <RfwFinale />
      <RfwPaySheet />
    </main>
  );
}

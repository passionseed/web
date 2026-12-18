import { trirong } from "@/components/hackathon/elemental/fonts";

import { RFW, maybeThaiDate, startsLineTh } from "./facts";
import { BODY_FONT, ButtonFace, Fact, Headline, Kicker, LINE, MAIN_BUTTON, Row, Section, TEXT_LINK } from "./parts";
import { RfwTracker } from "./RfwTracker";

/**
 * "จันทร์ 21 ธ.ค. 2569 หรือ จันทร์ 4 ม.ค. 2570 เวลา 19:00 น.", or null while the start date is unknown.
 * Both days, because the page doesn't know which one a member picked.
 */
export function firstSessionLine(): string | null {
  const day = startsLineTh(true);
  if (!day) return null;
  return RFW.sessionTime ? `${day} เวลา ${RFW.sessionTime} น.` : day;
}

/**
 * /request-for-winners/welcome: the link staff send a member after the
 * payment is checked. When and where the first session is, and the Discord
 * invite once it's set in facts.ts (until then, the team sends it on LINE).
 * Not indexed and not linked from the public pages.
 */
export function RfwWelcomePage() {
  return (
    <main className={`${trirong.variable} min-h-screen bg-[#0c0d0c]`}>
      <RfwTracker page="welcome" />
      <header className="mx-auto max-w-6xl px-5 pb-14 pt-24 sm:px-10 sm:pt-32">
        <Kicker>{RFW.name}</Kicker>
        <Headline>ยินดีต้อนรับ</Headline>
      </header>

      <Section track="first_session">
        <ul className={`border-t ${LINE}`}>
          <Row label="เจอกันครั้งแรก">
            <Fact value={firstSessionLine()} />
          </Row>
          <Row label="ที่ไหน">
            <Fact value={RFW.formatTh} />
          </Row>
          <Row label="เจอกันวันไหน">
            <Fact value={RFW.scheduleTh} />
          </Row>
          <Row label="Demo Day">
            <Fact value={maybeThaiDate(RFW.demoDayOn)} />
          </Row>
          <Row label="มีคำถาม">
            <a href={RFW.lineUrl} data-rfw-cta="line" className={TEXT_LINK} target="_blank" rel="noopener noreferrer">
              ถามทีมทาง LINE @passionseed
            </a>
          </Row>
        </ul>
        <div className="mt-12">
          {RFW.discordInviteUrl ? (
            <a
              href={RFW.discordInviteUrl}
              data-rfw-cta="discord"
              className={MAIN_BUTTON}
              style={{ fontFamily: BODY_FONT }}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ButtonFace>เข้า Discord</ButtonFace>
            </a>
          ) : (
            <p className="text-base text-[#e8e3d9] sm:text-lg" style={{ fontFamily: BODY_FONT }}>
              ทีม PassionSeed ส่งลิงก์เข้า Discord ให้ทาง LINE
            </p>
          )}
        </div>
      </Section>
    </main>
  );
}

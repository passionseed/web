/**
 * Copy for /internship, the BAScii internship page.
 *
 * Company facts come from the company brain (company.md, team.md, marketing.md,
 * how-we-work.md, staff-guide.md, alumni.md, events.md, glossary.md, numbers.md
 * and decisions/log.md, read 2026-12-02). The roles, pay per quest, the Claude
 * subscriptions perk, remote work, 5-10 hours a week and "starts now" come from
 * the founder (2026-12-02). Counts must match numbers.md in the brain.
 */

export const INTERNSHIP_LINE_URL = "https://line.me/R/ti/p/@passionseed";
export const INTERNSHIP_LINE_HANDLE = "@passionseed";

export const INTERNSHIP_ABOUT = {
  heading: "We run hands-on camps where Thai students build real projects.",
  why: "to help young people explore their interests, understand possible futures and make better-informed life decisions.",
  mission:
    "improve students’ autonomy, competence and relatedness (Self‑Determination Theory) so they can live a fulfilling life.",
  shift:
    "a 7-day camp where students do a real-world project and put it to use. We don’t give them ideas or teach too much, so they work with autonomy.",
  facts: "Founded 2025 · Thailand · EdTech · for Thai high school students",
} as const;

/**
 * Counted from the database or GitHub, as recorded in the brain's numbers.md:
 * - 872 sign-ups: Supabase `hackathon_participants`, read 2026-11-04
 * - 67 teams that handed in work, 22 mentor profiles: Supabase, read 2026-11-25
 * - 594 TechSeed alumni (camps #2 to #5, May to October 2025): Supabase `techseed_alumni`, read 2026-11-01
 * - 45 pull requests merged into passionseed/web, 17-23 November 2026: GitHub, read 2026-11-24
 */
export const INTERNSHIP_STATS = [
  { value: "872", label: "sign-ups for The Next Decade × Passion Seed Hackathon 2026" },
  { value: "67", label: "teams handed in work at that hackathon, with 22 mentors" },
  { value: "594", label: "TechSeed alumni from our 4 camps in 2025" },
  { value: "45", label: "pull requests merged into passionseed.org in one week (17⁠–⁠23 Nov 2026)" },
] as const;

export const INTERNSHIP_STATS_NOTE = "Counted from our database and GitHub, November 2026.";

export const INTERNSHIP_TERMS = [
  "Remote, online on Discord",
  "Onsite only for events like Demo Day",
  "About 5–10 hours a week",
  "Starts now, ongoing",
] as const;

export type InternshipQuest = {
  id: "01" | "02" | "03";
  title: string;
  oneLiner: string;
  why: string;
  tasks: readonly string[];
  /** Follows "You should". */
  need: string;
  image: string;
  imageAlt: string;
};

export const INTERNSHIP_QUESTS: readonly InternshipQuest[] = [
  {
    id: "01",
    title: "Content & Marketing",
    oneLiner: "IG and TikTok content, Thai copy, reels.",
    why: "Many M.4–M.6 students want to start a portfolio but don’t know how, or collect certificates that don’t impress. Your content reaches them and shows that one project real people used beats a pile of certificates.",
    tasks: [
      "Make short reels for Instagram and TikTok: about 15–45 seconds, with the hook in the first 1–2 seconds.",
      "Write the Thai copy: hooks, captions and the calls to action at the end of each reel.",
      "Make Instagram Stories, and Trial Reels that test new hooks.",
    ],
    need: "be able to write Thai copy.",
    image: "/internship/quest-01.webp",
    imageAlt: "Seed the flame mascot filming itself on a phone in a ring light, in a studio at sunset",
  },
  {
    id: "02",
    title: "Product / Software Dev",
    oneLiner: "Next.js + Supabase on passionseed.org and the SHIFT app.",
    why: "Students apply, join their round and keep building on passionseed.org. On the SHIFT High island, each student’s project is a tree that grows from confirmed real work. You build the tools that keep students building.",
    tasks: [
      "Build and fix features in the web app (Next.js and Supabase, hosted on Vercel): the SHIFT pages, the apply form, the alumni calendar, the admin and the hackathon sign-up.",
      "Test the security of the website and system.",
      "Ship your changes through pull requests on GitHub.",
    ],
    need: "have built a web app before.",
    image: "/internship/quest-02.webp",
    imageAlt: "Seed looking at a laptop with code on screen, a desk lamp lighting a DEV mug",
  },
  {
    id: "03",
    title: "Program / Community Ops",
    oneLiner: "SHIFT camps, the hackathon, the alumni community.",
    why: "This is where the mission happens. You give students room to choose and test ideas themselves (autonomy), praise what they tried and learned from users (competence), and make sure no one is left out (relatedness). Starting a project alone is hard, so our community helps students keep going together.",
    tasks: [
      "Help run SHIFT, our 7-day camp on Discord: guide one working group of students through each task, and answer their questions after class.",
      "Help run The Next Decade: Elemental Hackathon. Demo Day is Saturday 12 December 2026 at CSII, Chulalongkorn University.",
      "Help with SHIFT High, our alumni community: the weekly Saturday session on Discord (19:00–21:00) and the island quest season.",
    ],
    need: "have helped run an event before.",
    image: "/internship/quest-03.webp",
    imageAlt: "Seed as a campfire beside a pink tent with string lights at a golden-hour camp",
  },
];

export const INTERNSHIP_PROGRAMS = [
  { title: "SHIFT", body: "Our 7-day camp. Students build and test a real project, then put it to use." },
  {
    title: "The Elemental Hackathon",
    body: "The December 2026 edition of The Next Decade hackathon. Demo Day: Saturday 12 December at CSII, Chulalongkorn University.",
  },
  { title: "SHIFT High", body: "Our alumni community: weekly sessions on Discord and a quest season on the island game." },
] as const;

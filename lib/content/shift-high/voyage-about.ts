/**
 * What each planet's skill is, why it matters and what a mentor asks about it, in the words of the live skills page
 * (./skills.ts). For a page on the server, so the phone gets these few lines and not all 20 skills.
 * "กลับไปหาคนเดิม" and "ช่วยทีมอื่น" are not on that page, so they have none until Big writes them.
 */
import { SKILLS as LIVE } from "./skills";
import { SKILLS, type SkillId } from "./voyage-skills";

export type About = { what?: string; why: string; mentorAsks: string };

export const aboutSkills = (): Partial<Record<SkillId, About>> =>
  Object.fromEntries(
    SKILLS.flatMap(({ id }) => {
      const live = LIVE.find((skill) => skill.id === id);
      return live ? [[id, { what: live.what, why: live.why, mentorAsks: live.mentorAsks }]] : [];
    }),
  );

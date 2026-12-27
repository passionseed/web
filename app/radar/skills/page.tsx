import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BackLink } from "@/components/site/BackLink";
import { SiteChrome } from "@/components/site/SiteChrome";
import styles from "@/components/site/reading.module.css";
import { getCachedSkillIndex } from "@/lib/radar/territory";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "ทักษะ | Radar",
  description: "งานเปลี่ยนชื่อได้ ทักษะไม่เปลี่ยน ดูว่าทักษะหนึ่งอันไปโผล่ที่งานไหนบ้าง",
};

export default async function RadarSkillsPage() {
  const skills = await getCachedSkillIndex();

  return (
    <SiteChrome src="radar" stars>
      <div className={styles.page}>
        <BackLink href="/radar">Career Radar</BackLink>
        <h1 className={styles.title}>ทักษะ</h1>
        <p className={styles.lede}>ทักษะเดียวกันไปโผล่ในงานที่คุณไม่เคยคิดว่าเกี่ยวกัน</p>

        {skills.length === 0 ? (
          <p className={styles.lede}>ยังไม่มีทักษะที่เผยแพร่ ลองกลับมาใหม่เร็วๆ นี้</p>
        ) : (
          <ul className={styles.rows}>
            {skills.map((skill) => (
              <li key={skill.id}>
                <Link href={`/radar/skills/${skill.slug}`} className={styles.row}>
                  <span className={styles.rowBody}>
                    <span className={styles.rowTitle}>{skill.name_th}</span>
                    <span className={styles.rowMeta}>{skill.name_en}</span>
                    {skill.description_th && <span className={styles.rowText}>{skill.description_th}</span>}
                    {skill.professions.length > 0 && (
                      <span className={styles.rowMeta}>
                        โผล่ที่: {skill.professions.map((profession) => profession.name_th).join(", ")}
                      </span>
                    )}
                  </span>
                  <ArrowRight className={styles.arrow} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </SiteChrome>
  );
}

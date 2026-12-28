import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import type { RadarStartOption } from "@/components/radar/RadarSkillExperience";
import { SkillStartOptions } from "@/components/radar/SkillStartOptions";
import { BackLink } from "@/components/site/BackLink";
import { SiteChrome } from "@/components/site/SiteChrome";
import styles from "@/components/site/reading.module.css";
import { createClient } from "@/utils/supabase/server";

export const dynamic = "force-dynamic";

export default async function RadarSkillPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();
  const radarData = supabase as unknown as {
    from: (table: string) => {
      select: (columns: string) => {
        eq: (column: string, value: string | boolean) => {
          eq: (column: string, value: string | boolean) => {
            maybeSingle: () => Promise<{
              data: Record<string, unknown> | null;
              error: { message: string } | null;
            }>;
          };
        };
      };
    };
  };

  const { data: skill, error } = await radarData
    .from("radar_skills")
    .select(
      "id, slug, name_th, name_en, description_th, description_en, radar_field_skills(is_primary, radar_fields(id, slug, name_th, emoji, is_published)), radar_skill_start_options(id, kind, title_th, summary_th, provider, destination_url, destination_ref, metadata, sort_order, is_published)"
    )
    .eq("slug", slug)
    .eq("is_published", true)
    .maybeSingle();

  if (error) throw new Error("Radar skill request failed");
  if (!skill) notFound();

  const startOptions = Array.isArray(skill.radar_skill_start_options)
    ? skill.radar_skill_start_options.filter(
        (option) => (option as Record<string, unknown>).is_published === true
      )
    : [];
  const relatedFields = Array.isArray(skill.radar_field_skills)
    ? skill.radar_field_skills
        .map((relation) => (relation as Record<string, unknown>).radar_fields)
        .filter(
          (field): field is Record<string, unknown> =>
            !!field && (field as Record<string, unknown>).is_published === true
        )
    : [];

  return (
    <SiteChrome src="radar" stars>
      <div className={styles.page}>
        <BackLink href="/radar">กลับไป Career Radar</BackLink>
        <h1 className={styles.title}>{String(skill.name_th)}</h1>
        <p className={styles.meta}>{String(skill.name_en)}</p>
        {typeof skill.description_th === "string" && (
          <p className={styles.lede}>{skill.description_th}</p>
        )}

        {relatedFields.length > 0 && (
          <section className={styles.section}>
            <h2 className={styles.h2}>งานที่ใช้ทักษะนี้</h2>
            <ul className={styles.rows}>
              {relatedFields.map((field) => (
                <li key={String(field.id)}>
                  <Link href={`/radar/${String(field.slug)}`} className={styles.row}>
                    <span className={styles.rowBody}>
                      <span className={styles.rowTitle}>{String(field.name_th)}</span>
                    </span>
                    <ArrowRight className={styles.arrow} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* At most six, as on the career pages. */}
        <SkillStartOptions options={(startOptions as RadarStartOption[]).slice(0, 6)} />
      </div>
    </SiteChrome>
  );
}

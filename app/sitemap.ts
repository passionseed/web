import type { MetadataRoute } from "next";

import { CANONICAL_ORIGIN } from "@/lib/seo/canonical-origin";
import { PORT_GUIDES, portGuidePath } from "@/lib/content/port-guides";
import { SHIFT_COHORTS, cohortPath } from "@/lib/content/shift-cohort";
import { guideSitemapEntries } from "@/components/radar/guide/shell/guide-routes";
import { allGuides } from "@/lib/radar-guides/registry.server";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = CANONICAL_ORIGIN;
  const now = new Date();

  return [
    {
      url: baseUrl,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/shift`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    ...SHIFT_COHORTS.map((cohort) => ({
      url: `${baseUrl}${cohortPath(cohort)}`,
      lastModified: now,
      changeFrequency: "daily" as const,
      priority: 0.9,
    })),
    {
      url: `${baseUrl}/port`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    ...PORT_GUIDES.map((guide) => ({
      url: `${baseUrl}${portGuidePath(guide)}`,
      lastModified: new Date(guide.updated),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    {
      url: `${baseUrl}/techseed`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/hackathon/elemental`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/hackathon/gallery`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    // /request-for-winners shows the same page, so only this address is listed.
    {
      url: `${baseUrl}/shift-high`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.7,
    },
    // The free toolkit pages (Big, 2026-12-18).
    ...["/shift-high/check", "/shift-high/kit/find-users"].map((path) => ({
      url: `${baseUrl}${path}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
    {
      url: `${baseUrl}/internship`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    // Career Radar code guides: cover + every level (live guides only on production).
    ...guideSitemapEntries(allGuides(), baseUrl),
  ];
}

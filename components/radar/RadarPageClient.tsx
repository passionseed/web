"use client";

import { memo, useCallback, useMemo, useState } from "react";
import Image from "next/image";
import type { ReactNode } from "react";
import { IntentLink } from "@/components/site/IntentLink";
import { getRadarFields, getRadarCollections } from "@/lib/supabase/radar";
import { normalizeRadarCollections } from "@/lib/radar/filters";
import type { Database } from "@/lib/supabase/database.types";
import { ArrowRight, Search } from "lucide-react";
import { staticFile } from "@/lib/media/static-file";
import { getCareerCardVisual } from "@/lib/radar/card-visuals";

import "./radarLanding.css";

// Moved to lib so the field page can import it without this client bundle (spec 2.9).
export { getCareerCardVisual };

type RadarField = Database["public"]["Tables"]["radar_fields"]["Row"];
type RadarCollection = Database["public"]["Tables"]["radar_collections"]["Row"];

/** Up to this many careers, the page is only the careers. */
const FITS_ONE_SCREEN = 8;

const CAREER_SEARCH_TAGS = [
  {
    key: "technology",
    label: "Technology",
    keywords: [
      "technology",
      "tech",
      "software",
      "developer",
      "programmer",
      "computer",
      "data",
      "ai",
      "cyber",
      "security",
      "it",
      "digital",
      "stem",
      "engineering",
      "engineer",
      "mechanical",
      "เทคโนโลยี",
      "ซอฟต์แวร์",
      "คอมพิวเตอร์",
      "ข้อมูล",
      "ไซเบอร์",
      "วิศวกร",
    ],
  },
  {
    key: "business",
    label: "Business",
    keywords: [
      "business",
      "marketing",
      "market",
      "sales",
      "finance",
      "account",
      "accounting",
      "management",
      "strategy",
      "operations",
      "product manager",
      "entrepreneur",
      "ธุรกิจ",
      "การตลาด",
      "บัญชี",
      "การเงิน",
      "ผู้จัดการ",
    ],
  },
  {
    key: "law",
    label: "Law",
    keywords: ["law", "legal", "lawyer", "attorney", "compliance", "policy", "กฎหมาย", "ทนาย"],
  },
  {
    key: "art",
    label: "Art",
    keywords: [
      "art",
      "artist",
      "creative",
      "design",
      "designer",
      "fashion",
      "model",
      "modeling",
      "fashion model",
      "animation",
      "film",
      "media",
      "content",
      "music",
      "ศิลปะ",
      "สร้างสรรค์",
      "ออกแบบ",
      "แฟชั่น",
      "นางแบบ",
      "นายแบบ",
      "คอนเทนต์",
    ],
  },
  {
    key: "medical",
    label: "Medical",
    keywords: [
      "medical",
      "medicine",
      "health",
      "healthcare",
      "doctor",
      "nurse",
      "clinical",
      "hospital",
      "pharma",
      "biotech",
      "lab",
      "แพทย์",
      "สุขภาพ",
      "พยาบาล",
      "โรงพยาบาล",
      "คลินิก",
    ],
  },
  {
    key: "engineer",
    label: "Engineer",
    keywords: [
      "engineer",
      "engineering",
      "mechanical",
      "civil",
      "electrical",
      "industrial",
      "software engineer",
      "qa",
      "test engineer",
      "วิศวกร",
      "วิศวกรรม",
    ],
  },
] as const;

function getCareerLabels(field: RadarField) {
  const english = field.name_en
    ?.replace(/\s*\([^)]*[\u0E00-\u0E7F][^)]*\)\s*/g, " ")
    .trim();
  const thaiInParentheses = field.name_th?.match(/\(([^)]*[\u0E00-\u0E7F][^)]*)\)/)?.[1];
  const primary = english || thaiInParentheses || field.name_th || "Career path";
  const secondary = thaiInParentheses || field.name_th || field.slug;

  return {
    primary,
    secondary: secondary === primary ? field.slug : secondary,
  };
}

function getCareerSearchText(field: RadarField) {
  return [
    field.slug,
    field.name_en,
    field.name_th,
    field.tagline_en,
    field.tagline_th,
    ...(field.tags || []),
  ]
    .filter((value): value is string => Boolean(value))
    .join(" ")
    .toLocaleLowerCase();
}

function normalizeCareerKeywordText(value: string) {
  return value
    .toLocaleLowerCase()
    .replace(/[-_/]+/g, " ")
    .replace(/[^a-z0-9\u0E00-\u0E7F]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasThaiText(value: string) {
  return /[\u0E00-\u0E7F]/.test(value);
}

function matchesCareerKeyword(searchText: string, keyword: string) {
  const normalizedKeyword = normalizeCareerKeywordText(keyword);
  if (!normalizedKeyword) return false;

  if (hasThaiText(normalizedKeyword)) {
    return searchText.includes(normalizedKeyword);
  }

  return ` ${normalizeCareerKeywordText(searchText)} `.includes(` ${normalizedKeyword} `);
}

function getCareerSearchTags(field: RadarField) {
  const searchText = getCareerSearchText(field);
  return CAREER_SEARCH_TAGS.filter((tag) =>
    tag.keywords.some((keyword) => matchesCareerKeyword(searchText, keyword))
  );
}

function filterFieldsByCareerTags(
  fields: RadarField[],
  activeTag: string | null,
  searchQuery: string
) {
  const query = searchQuery.trim().toLocaleLowerCase();

  return fields.filter((field) => {
    const searchTags = getCareerSearchTags(field);
    if (activeTag && !searchTags.some((tag) => tag.key === activeTag)) return false;
    if (!query) return true;

    return (
      getCareerSearchText(field).includes(query) ||
      searchTags.some((tag) => tag.label.toLocaleLowerCase().includes(query))
    );
  });
}

export function RadarPageClient({
  initialFields,
  initialCollections,
  initialError = null,
  fromPlan = false,
  reels = null,
}: {
  initialFields: RadarField[];
  initialCollections: RadarCollection[];
  initialError?: string | null;
  /** Arrived from the My Path wizard — field pages then offer the plan decision. */
  fromPlan?: boolean;
  /** The "from which clip?" strip, shown between the heading and the filters. */
  reels?: ReactNode;
}) {
  const [fields, setFields] = useState<RadarField[]>(initialFields);
  const [collections, setCollections] =
    useState<RadarCollection[]>(initialCollections);
  const [activeCollection, setActiveCollection] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const { allLabel } = useMemo(
    () => normalizeRadarCollections(collections),
    [collections]
  );

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const [fieldsData, collectionsData] = await Promise.all([
        getRadarFields(),
        getRadarCollections(),
      ]);
      setFields(fieldsData);
      setCollections(collectionsData);
      setActiveCollection(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const filteredFields = useMemo(
    () => filterFieldsByCareerTags(fields, activeCollection, searchQuery),
    [fields, activeCollection, searchQuery]
  );

  return (
    <div className="site-wrap pb-20">
      <div className="pb-6 pt-8 lg:pb-8 lg:pt-14">
        <h1 className="site-first-title">Career Radar</h1>
        <p className="site-first-line">สำรวจสายอาชีพ</p>
      </div>

      {reels}

      {/* A handful of careers fits on one screen: nothing to search or filter. */}
      {fields.length > FITS_ONE_SCREEN && (
        <div className="grid gap-4 pb-6">
          <div className="relative sm:max-w-sm">
            <Search aria-hidden="true" className="radar-search-icon" />
            <input
              type="search"
              placeholder="ค้นหาอาชีพ"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="ค้นหาอาชีพ"
              className="radar-search"
            />
          </div>
          <div role="group" aria-label="กรองอาชีพ" className="site-chips">
            <button type="button" onClick={() => setActiveCollection(null)} aria-pressed={activeCollection === null} className="site-chip">
              {allLabel}
            </button>
            {CAREER_SEARCH_TAGS.map((tag) => (
              <button
                type="button"
                key={tag.key}
                onClick={() => setActiveCollection(tag.key)}
                aria-pressed={activeCollection === tag.key}
                className="site-chip"
              >
                {tag.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {error ? (
        <div className="py-16 text-center">
          <p className="site-muted mb-4">{error}</p>
          <button type="button" onClick={loadData} disabled={isLoading} className="site-button-ghost">
            Try Again
          </button>
        </div>
      ) : filteredFields.length === 0 ? (
        <p className="site-first-line">No fields found. Try a different filter or search term.</p>
      ) : (
        <div className="radar-tiles">
          {filteredFields.map((field) => (
            <FieldTile key={field.id} field={field} fromPlan={fromPlan} />
          ))}
        </div>
      )}

      <IntentLink href="/faculty-radar" className="site-link mt-10">
        Faculty Gallery
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </IntentLink>
    </div>
  );
}

/** A career: its character, its name, its Thai name. */
const FieldTile = memo(function FieldTile({ field, fromPlan }: { field: RadarField; fromPlan: boolean }) {
  const { primary, secondary } = getCareerLabels(field);
  return (
    <IntentLink href={`/radar/${field.slug}${fromPlan ? "?from=plan" : ""}`} className="radar-tile">
      <span className="radar-tile-figure">
        <Image src={staticFile(getCareerCardVisual(field).figure as `/${string}`)} alt="" fill sizes="(min-width: 1024px) 270px, 50vw" draggable={false} />
      </span>
      <span className="radar-tile-name">{primary}</span>
      <span className="radar-tile-th">{secondary}</span>
    </IntentLink>
  );
});

import { requireConsentInBrowser } from "@/lib/consent/client";
import { createClient } from "@/utils/supabase/client";
import { Tag, MonthlyInsight, ReflectionTimelineNode } from "@/types/reflection";
import { Project, ProjectFormData } from "@/types/project";

export type { ReflectionTimelineNode };

const TABLE_NAMES = {
  REFLECTIONS: "reflections",
  TAGS: "tags",
  PROJECTS: "projects",
  PROJECT_TAGS: "project_tags",
  REFLECTION_METRICS: "reflection_metrics",
  MONTHLY_INSIGHTS: "monthly_insights",
} as const;

// --- PROJECT FUNCTIONS ---

export async function createProject(data: ProjectFormData): Promise<Project> {
  await requireConsentInBrowser("project");
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("User not authenticated");
  }

  // 1. Create the project
  const { data: project, error: projectError } = await supabase
    .from(TABLE_NAMES.PROJECTS)
    .insert({
      user_id: user.id,
      name: data.name,
      goal: data.goal,
      description: data.description,
      image_url: data.image_url,
      link: data.link,
    })
    .select()
    .single();

  if (projectError) throw projectError;

  // 2. Link tags to the project
  if (data.tagIds?.length) {
    const { error: tagsError } = await supabase
      .from(TABLE_NAMES.PROJECT_TAGS)
      .insert(
        data.tagIds.map((tagId) => ({
          project_id: project.id,
          tag_id: tagId,
        }))
      );

    if (tagsError) throw tagsError;
  }

  // 3. Fetch the tags to return the full project object
  const { data: tags } = await supabase
    .from(TABLE_NAMES.TAGS)
    .select("*")
    .in("id", data.tagIds || []);

  return { ...project, tags: tags || [] };
}

export async function getProjectById(id: string): Promise<Project | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from(TABLE_NAMES.PROJECTS)
    .select(
      `
            *,
            tags:project_tags(tags(*))
        `
    )
    .eq("id", id)
    .single();

  if (error) {
    console.error("Error fetching project:", error);
    return null;
  }

  return {
    ...data,
    tags: data.tags.map((t: any) => t.tags),
  } as Project;
}

// --- REFLECTION FUNCTIONS ---

// Define the raw data type returned from Supabase
interface RawReflection {
  id: string;
  created_at: string;
  updated_at: string;
  emotion: string;
  content: string;
  user_id: string;
  project_id: string;
  reason: string;
  metrics: Array<{
    id: string;
    reflection_id: string;
    satisfaction: number;
    progress: number;
    challenge: number;
    created_at: string;
    updated_at: string;
  }>;
  project: Project;
}

export async function getUserTags() {
  const supabase = createClient();
  const { data, error } = await supabase
    .from(TABLE_NAMES.TAGS)
    .select("*")
    .order("name");

  if (error) throw error;
  return data as Tag[];
}

export async function createTag(name: string, color: string = "#6b7280") {
  await requireConsentInBrowser("project");
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("User not authenticated");
  }

  const { data, error } = await supabase
    .from(TABLE_NAMES.TAGS)
    .insert({
      user_id: user.id,
      name,
      color,
    })
    .select()
    .single();

  if (error) throw error;
  return data as Tag;
}

export async function getReflectionCalendar(
  year: number,
  month?: number
): Promise<{ created_at: string; emotion?: string }[]> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  // Correctly calculate date range for the query
  const startDate = month
    ? new Date(year, month - 1, 1)
    : new Date(year, 0, 1);
  const endDate = month
    ? new Date(year, month, 1)
    : new Date(year + 1, 0, 1);

  // Fetch from old reflections table
  const { data: oldReflections, error: oldError } = await supabase
    .from("reflections")
    .select("created_at, emotion")
    .eq("user_id", user.id)
    .gte("created_at", startDate.toISOString())
    .lt("created_at", endDate.toISOString());

  if (oldError) {
    console.error("Error fetching old reflection calendar data:", oldError);
  }

  // Fetch from new mindmap_reflections table
  const { data: mindmapReflections, error: mindmapError } = await supabase
    .from("mindmap_reflections")
    .select("created_at")
    .eq("user_id", user.id)
    .gte("created_at", startDate.toISOString())
    .lt("created_at", endDate.toISOString());

  if (mindmapError) {
    console.error("Error fetching mindmap reflection calendar data:", mindmapError);
  }

  // Combine both data sources
  const combined = [
    ...(oldReflections || []),
    ...(mindmapReflections || []).map(r => ({ created_at: r.created_at, emotion: undefined }))
  ];

  // Return raw data and let the client handle timezone-specific grouping
  return combined;
}

export async function getMonthlyInsights(
  year: number,
  month: number
): Promise<MonthlyInsight | null> {
  // This is a placeholder. In a real app, you would fetch this from your backend.
  console.log(`Fetching insights for ${year}-${month}`);
  return {
    currentStreak: 5,
    lastReflectionDate: new Date().toISOString(),
    bestDay: {
      date: new Date().toISOString(),
      averageScore: 8.5,
      emotion: "happy",
    },
    mostCommonEmotion: {
      emotion: "creative",
      count: 12,
    },
    topTopics: [
      {
        tagId: "1",
        name: "3D Modeling",
        count: 8,
        averageScore: 7.8,
      },
      {
        tagId: "2",
        name: "Game Development",
        count: 6,
        averageScore: 8.2,
      },
    ],
    insights: [
      {
        title: "Creative Surge in 3D Modeling",
        description: "You seem to be most creative and engaged when working on 3D modeling projects, especially in the evenings.",
        suggestion: "Consider dedicating more evening time to 3D modeling to maximize your creative flow."
      }
    ]
  };
}

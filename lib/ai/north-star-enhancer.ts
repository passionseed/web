/**
 * AI Enhancement for North Star Creation
 *
 * Uses Claude Haiku (via lib/ai/modelRegistry) to help users clarify vision and
 * generate milestones. Not Gemini: its API terms forbid users under 18.
 * Rate limited: 1 enhancement per North Star creation session
 */
"use server";

import { generateText } from "ai";
import { getModel } from "@/lib/ai/modelRegistry";
import type { ConsentRefusal } from "@/lib/consent/requireFeatureConsent";
import { requireFeatureConsent } from "@/lib/consent/requireFeatureConsent";
import { AI_LIMIT_MESSAGE, allowAiCall } from "@/lib/ai/usage-limit";


const AI_PROMPTS = {
  enhanceVision: (vision: string, language: "en" | "th") => {
    if (language === "th") {
      return `คุณคือโค้ชการวางแผนชีวิตที่ช่วยเหลือผู้คนในการชี้แจงเป้าหมายของพวกเขา

วิสัยทัศน์ของผู้ใช้ (3 ปีข้างหน้า):
"${vision}"

โปรดช่วย:
1. ทำให้วิสัยทัศน์นี้ชัดเจนและเฉพาะเจาะจงมากขึ้น
2. เพิ่มรายละเอียดที่วัดผลได้เกี่ยวกับความสำเร็จ
3. ทำให้สร้างแรงบันดาลใจและมีแรงจูงใจมากขึ้น

ตอบกลับด้วยวิสัยทัศน์ที่ปรับปรุงแล้วเท่านั้น (1-2 ย่อหน้า) โดยไม่ต้องมีคำอธิบายเพิ่มเติม`;
    }

    return `You are a life planning coach helping people clarify their goals.

User's vision (3 years from now):
"${vision}"
You are a life coach helping people clarify their 3-year vision.

Refine this vision to be clearer, more vivid, and realistic. Add measurable signs of success and make it naturally inspiring.

Respond with only the improved vision (1–2 short paragraphs), nothing else.`;
  },

  generateMilestones: (vision: string, language: "en" | "th") => {
    if (language === "th") {
      return `คุณคือที่ปรึกษาการวางแผนที่ช่วยแบ่งเป้าหมายขนาดใหญ่ออกเป็นขั้นตอนที่ดำเนินการได้

เป้าหมาย 3 ปี:
"${vision}"

สร้าง 5-7 ขั้นตอนสำคัญที่:
- เป็นลำดับเวลา (จากเริ่มต้นถึงเป้าหมาย)
- เฉพาะเจาะจงและดำเนินการได้
- สร้างความก้าวหน้าตามธรรมชาติ
- ครอบคลุม 3 ปี

รูปแบบ: ส่งคืนเฉพาะอาร์เรย์ JSON ของสตริง ไม่มีคำอธิบายเพิ่มเติม
ตัวอย่าง: ["ขั้นตอนที่ 1", "ขั้นตอนที่ 2", "ขั้นตอนที่ 3"]`;
    }

    return `You are a planning advisor helping break down big goals into actionable steps.

3-year goal:
"${vision}"

Generate 5-7 key milestones that are:
- Chronologically ordered (from start to goal)
- Specific and actionable
- Build on each other naturally
- Span the 3-year timeframe

Format: Return ONLY a JSON array of strings, no additional explanation.
Example: ["Step 1", "Step 2", "Step 3"]`;
  },
};

export interface EnhancementResult {
  success: boolean;
  data?: string | string[];
  error?: string;
  /** Set when the person has to be asked first (lib/consent/client.ts, withConsent). */
  code?: ConsentRefusal["code"];
  feature?: ConsentRefusal["feature"];
}

/**
 * Enhance vision text using AI
 */
export async function enhanceVision(
  visionText: string,
  language: "en" | "th" = "en"
): Promise<EnhancementResult> {
  const consent = await requireFeatureConsent("north_star");
  if (!consent.ok) return { success: false, ...consent.refusal };
  if (!(await allowAiCall(consent.userId, "north-star"))) {
    return { success: false, error: AI_LIMIT_MESSAGE };
  }

  if (!visionText.trim()) {
    return { success: false, error: "Vision text is required" };
  }

  try {
    if (!process.env.ANTHROPIC_API_KEY) {
      console.error("ANTHROPIC_API_KEY not found");
      return { success: false, error: "AI service not configured" };
    }

    const prompt = AI_PROMPTS.enhanceVision(visionText, language);
    const response = await generateText({
      model: getModel("claude-haiku-4-5"),
      prompt,
    });

    if (!response.text) {
      return { success: false, error: "No response from AI" };
    }

    const enhancedVision = response.text;

    return { success: true, data: enhancedVision };
  } catch (error: any) {
    console.error("Error enhancing vision:", error);
    return {
      success: false,
      error: error.message || "Failed to enhance vision",
    };
  }
}

/**
 * Generate milestone suggestions using AI
 */
export async function generateMilestones(
  visionText: string,
  language: "en" | "th" = "en"
): Promise<EnhancementResult> {
  const consent = await requireFeatureConsent("north_star");
  if (!consent.ok) return { success: false, ...consent.refusal };
  if (!(await allowAiCall(consent.userId, "north-star"))) {
    return { success: false, error: AI_LIMIT_MESSAGE };
  }

  if (!visionText.trim()) {
    return { success: false, error: "Vision text is required" };
  }

  try {
    if (!process.env.ANTHROPIC_API_KEY) {
      console.error("ANTHROPIC_API_KEY not found");
      return { success: false, error: "AI service not configured" };
    }

    const prompt = AI_PROMPTS.generateMilestones(visionText, language);
    const response = await generateText({
      model: getModel("claude-haiku-4-5"),
      prompt,
    });

    if (!response.text) {
      return { success: false, error: "No response from AI" };
    }

    const text = response.text;

    // Try to parse JSON response
    try {
      // Remove markdown code blocks if present
      const cleanedText = text
        .replace(/```json\n?/g, "")
        .replace(/```\n?/g, "")
        .trim();

      const milestones = JSON.parse(cleanedText);

      if (Array.isArray(milestones) && milestones.length > 0) {
        return { success: true, data: milestones };
      }

      return { success: false, error: "Invalid milestone format" };
    } catch (parseError) {
      console.error("Failed to parse AI response:", parseError);
      return { success: false, error: "Failed to parse AI suggestions" };
    }
  } catch (error: any) {
    console.error("Error generating milestones:", error);
    return {
      success: false,
      error: error.message || "Failed to generate milestones",
    };
  }
}

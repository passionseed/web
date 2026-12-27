import { generateObject } from "ai";
import type { LanguageModel } from "ai";
import { getModel } from "@/lib/ai/modelRegistry";
import { normalizeQuestBlueprint } from "@/lib/expert-interview/quest-blueprint";
import { z } from "zod";
import type { ChatMessage, ExtractedCareerData, InterviewQuestion, InterviewType } from "@/types/expert-interview";
import { sanitizeExpertInput } from "./sanitizer";

const TOTAL_QUESTIONS = 8;

// ── EXPERT QUESTIONS (industry professionals sharing career insights) ────────

const EXPERT_QUESTIONS_EN: Array<{ id: string; prompt: string }> = [
  {
    id: "field_role",
    prompt:
      "Hi! I want to turn your real experience into a useful career exploration for students. What field do you work in, what is your role, and what part of the field do you specialize in?",
  },
  {
    id: "reality_check",
    prompt:
      "What do outsiders think your job looks like, and what actually fills most of your week? Walk me through the real work, not the polished version.",
  },
  {
    id: "mundane_core",
    prompt:
      "What part of the job is important but boring, repetitive, or easy to underestimate? What do people have to be willing to do regularly if they want to succeed here?",
  },
  {
    id: "hard_part",
    prompt:
      "What is the hardest part of the job, or the judgment call that separates a beginner from a real practitioner? Give me a concrete example if you can.",
  },
  {
    id: "rewarding_work",
    prompt:
      "What makes the work worth it for you? Which moments feel meaningful enough that they balance out the hard parts?",
  },
  {
    id: "fit_signals",
    prompt:
      "What kind of student would feel energized in this career, and what kind of student would probably feel drained fast?",
  },
  {
    id: "skills",
    prompt:
      "What skills are essential for this work, and which ones took you the longest to develop in real life?",
  },
  {
    id: "entry_path",
    prompt:
      "How did you get into this field, what would you tell your 18-year-old self, and what is one honest 30-minute task a student should try before deciding whether this path is for them?",
  },
];

const EXPERT_QUESTIONS_TH: Array<{ id: string; prompt: string }> = [
  {
    id: "field_role",
    prompt:
      "สวัสดีครับ! ผมอยากเปลี่ยนประสบการณ์จริงของคุณให้กลายเป็นแนวทางสำรวจอาชีพที่มีประโยชน์สำหรับนักเรียน คุณทำงานในสายงานอะไร มีตำแหน่งอะไร และเชี่ยวชาญด้านไหนในสายงานนั้น?",
  },
  {
    id: "reality_check",
    prompt:
      "คนภายนอกมักคิดว่างานของคุณเป็นอย่างไร แล้วในความเป็นจริงสัปดาห์ทำงานของคุณเต็มไปด้วยอะไรบ้าง? ช่วยเล่าให้ฟังถึงงานจริงๆ ไม่ใช่เวอร์ชันที่ฟังดูดี",
  },
  {
    id: "mundane_core",
    prompt:
      "ส่วนไหนของงานที่สำคัญแต่น่าเบื่อ ซ้ำซาก หรือมักถูกมองข้าม? คนที่อยากประสบความสำเร็จในสายนี้ต้องยอมทำอะไรเป็นประจำ?",
  },
  {
    id: "hard_part",
    prompt:
      "ส่วนที่ยากที่สุดของงานคืออะไร หรือการตัดสินใจแบบไหนที่แยกมือใหม่ออกจากคนที่เชี่ยวชาญจริงๆ? ยกตัวอย่างที่เป็นรูปธรรมได้เลย",
  },
  {
    id: "rewarding_work",
    prompt:
      "อะไรทำให้งานนี้คุ้มค่าสำหรับคุณ? ช่วงไหนที่รู้สึกมีความหมายพอที่จะชดเชยกับส่วนที่ยาก?",
  },
  {
    id: "fit_signals",
    prompt:
      "นักเรียนแบบไหนที่จะรู้สึกมีพลังงานในอาชีพนี้ แล้วนักเรียนแบบไหนที่อาจรู้สึกเหนื่อยใจเร็ว?",
  },
  {
    id: "skills",
    prompt:
      "ทักษะอะไรที่จำเป็นสำหรับงานนี้ แล้วทักษะไหนที่ใช้เวลานานที่สุดในการพัฒนาในชีวิตจริง?",
  },
  {
    id: "entry_path",
    prompt:
      "คุณเข้าสู่สายงานนี้ได้อย่างไร ถ้าย้อนเวลาไปบอกตัวเองตอนอายุ 18 จะบอกว่าอะไร แล้วมีงาน 30 นาทีที่ซื่อสัตย์อะไรที่นักเรียนควรลองทำก่อนตัดสินใจว่าเส้นทางนี้เหมาะกับตัวเองหรือเปล่า?",
  },
];

// ── STUDENT QUESTIONS (university students sharing program insights) ─────────

const STUDENT_QUESTIONS_EN: Array<{ id: string; prompt: string }> = [
  {
    id: "university_program",
    prompt:
      "Hi! I want to help high school students understand what it's really like to study at your specific program. What university, faculty, and program are you in, what year, and why did you choose this place specifically over others?",
  },
  {
    id: "program_reality",
    prompt:
      "What do outsiders think this program is about, and what does a typical week actually look like? Tell me about the real workload and how classes are taught.",
  },
  {
    id: "program_unique",
    prompt:
      "How is this program different from similar ones at other universities? If a student chooses the same field but at a different school, what would they miss out on?",
  },
  {
    id: "tough_parts",
    prompt:
      "What's the hardest part of this program? Is there a course that makes people transfer out, or a type of work that shows who can handle it and who can't?",
  },
  {
    id: "boring_essential",
    prompt:
      "What's important but really boring in this program? What do students have to be willing to do regularly to survive here?",
  },
  {
    id: "rewarding_moments",
    prompt:
      "Is it worth it? Are there moments or opportunities that feel like you can only get them here?",
  },
  {
    id: "fit_signals",
    prompt:
      "What kind of high school student would really enjoy this program, and what kind might feel like they chose the wrong place?",
  },
  {
    id: "advice_18",
    prompt:
      "If you could go back and talk to your 18-year-old self before choosing this program, what would you say? And is there something you'd want students to try for 30 minutes before deciding if this program is right for them?",
  },
];

const STUDENT_QUESTIONS_TH: Array<{ id: string; prompt: string }> = [
  {
    id: "university_program",
    prompt:
      "สวัสดีค่ะ! อยากให้น้องๆ มัธยมเข้าใจว่าเรียนที่นี่จริงๆ มันเป็นยังไง — เรียนมหาลัยไหน คณะอะไร สาขาอะไร ตอนนี้ปีเท่าไหร่แล้ว แล้วทำไมถึงเลือกที่นี่ ไม่ใช่ที่อื่น?",
  },
  {
    id: "program_reality",
    prompt:
      "คนข้างนอกมักจะคิดว่าสาขานี้เรียนอะไรบ้าง แล้วความจริงในแต่ละสัปดาห์มันเป็นยังไงคะ? เล่าให้ฟังหน่อยได้มั้ยว่าภาระงานจริงๆ มันหนักแค่ไหน สอนกันยังไง",
  },
  {
    id: "program_unique",
    prompt:
      "ที่นี่ต่างจากมหาลัยอื่นที่เปิดสาขาเดียวกันยังไงบ้างคะ? ถ้าน้องเลือกเรียนสาขานี้แต่ไปเรียนที่อื่นแทน จะพลาดอะไรไป?",
  },
  {
    id: "tough_parts",
    prompt:
      "ส่วนที่ยากที่สุดของสาขานี้คืออะไรคะ? มีวิชาไหนมั้ยที่ทำให้คนขอย้ายสาขา หรืองานแบบไหนที่จะรู้เลยว่าใครไหวใครไม่ไหว?",
  },
  {
    id: "boring_essential",
    prompt:
      "มีอะไรในสาขานี้ที่สำคัญมากแต่น่าเบื่อสุดๆ บ้างคะ? ถ้าอยากอยู่รอดที่นี่ต้องยอมทำอะไรเป็นประจำ?",
  },
  {
    id: "rewarding_moments",
    prompt:
      "แล้วมันคุ้มมั้ยคะ? มีช่วงไหนหรือโอกาสอะไรที่รู้สึกว่านี่แหละคือสิ่งที่ได้แค่ที่นี่ที่เดียว?",
  },
  {
    id: "fit_signals",
    prompt:
      "น้องมัธยมแบบไหนที่จะชอบสาขานี้มาก แล้วแบบไหนที่มาแล้วอาจจะรู้สึกว่าเลือกผิดที่คะ?",
  },
  {
    id: "advice_18",
    prompt:
      "ถ้าย้อนเวลากลับไปหาตัวเองตอน 18 ก่อนเลือกสาขานี้ จะบอกอะไรตัวเองบ้างคะ? แล้วมีอะไรที่อยากให้น้องลองทำสัก 30 นาทีก่อนตัดสินใจว่าสาขานี้ใช่สำหรับตัวเองมั้ย?",
  },
];

// Helper to get questions based on type and language
function getQuestions(interviewType: InterviewType, language?: string): Array<{ id: string; prompt: string }> {
  if (interviewType === "student") {
    return language === "th" ? STUDENT_QUESTIONS_TH : STUDENT_QUESTIONS_EN;
  }
  return language === "th" ? EXPERT_QUESTIONS_TH : EXPERT_QUESTIONS_EN;
}

const extractedDataSchema = z.object({
  field: z.string(),
  role: z.string(),
  industry: z.string().optional(),
  dailyTasks: z.array(z.string()),
  challenges: z.array(z.string()),
  rewards: z.array(z.string()),
  misconceptions: z.array(z.string()),
  skills: z.object({
    technical: z.array(z.string()),
    soft: z.array(z.string()),
    hardToDevelop: z.array(z.string()),
  }),
  advice: z.string(),
  entryPath: z.object({
    education: z.string().optional(),
    firstJob: z.string().optional(),
    keySteps: z.array(z.string()),
    alternatives: z.array(z.string()).optional(),
  }),
  experienceLevel: z.string(),
  yearsInField: z.number(),
  expertIdentity: z
    .object({
      specialization: z.string().optional(),
      workContext: z.string().optional(),
      credibilityMarkers: z.array(z.string()).default([]),
    })
    .optional(),
  careerTruths: z
    .object({
      mostImportant: z.array(z.string()).default([]),
      mundaneButRequired: z.array(z.string()).default([]),
      beginnersUnderestimate: z.array(z.string()).default([]),
      hiddenChallenges: z.array(z.string()).default([]),
      rewardingMoments: z.array(z.string()).default([]),
      noviceToExpertShifts: z.array(z.string()).default([]),
    })
    .optional(),
  questBlueprint: z
    .object({
      studentGoal: z.string().optional(),
      fitSignals: z.array(z.string()).default([]),
      misfitSignals: z.array(z.string()).default([]),
      mustExperience: z.array(z.string()).default([]),
      mustUnderstand: z.array(z.string()).default([]),
      learningObjectives: z
        .array(
          z.object({
            day: z.number().int().min(1).max(5),
            title: z.string(),
            objective: z.string(),
            studentDecisionQuestion: z.string(),
          }),
        )
        .max(5)
        .optional(),
    })
    .optional(),
});

export function getFirstQuestion(language?: string, interviewType: InterviewType = "expert"): InterviewQuestion {
  const questions = getQuestions(interviewType, language);
  return { id: questions[0].id, text: questions[0].prompt };
}

export function getTotalQuestions(): number {
  return TOTAL_QUESTIONS;
}

export function getInterviewQuestions(language?: string, interviewType: InterviewType = "expert"): InterviewQuestion[] {
  const questions = getQuestions(interviewType, language);
  return questions.map((q) => ({
    id: q.id,
    text: q.prompt,
  }));
}

export { normalizeQuestBlueprint };

const MAX_FOLLOWUPS_PER_QUESTION = 2;

export async function processInterviewMessage(
  message: string,
  currentQuestionId: string | null,
  conversationHistory: ChatMessage[],
  language?: string,
  interviewType: InterviewType = "expert"
): Promise<{
  nextQuestion?: InterviewQuestion;
  progress: { current: number; total: number };
  isComplete: boolean;
  extractedData?: ExtractedCareerData;
}> {
  const sanitized = sanitizeExpertInput(message);
  const isThai = language === "th";
  const questions = getQuestions(interviewType, language);

  const updatedHistory: ChatMessage[] = [
    ...conversationHistory,
    { role: "user", content: sanitized, timestamp: new Date().toISOString() },
  ];

  const questionIndex = questions.findIndex((q) => q.id === currentQuestionId);
  const isLastQuestion = questionIndex === questions.length - 1;

  if (questionIndex < 0) {
    const extractedData = await extractCareerData(updatedHistory);
    return {
      progress: { current: TOTAL_QUESTIONS, total: TOTAL_QUESTIONS },
      isComplete: true,
      extractedData,
    };
  }

  const currentTopicPrompt = questions[questionIndex].prompt;
  const nextQuestionDef = isLastQuestion ? null : questions[questionIndex + 1];

  // Count how many follow-ups have already been asked for this question
  // by counting total user messages vs expected messages for this question
  const followupCount = countFollowupsForQuestion(conversationHistory, questionIndex);
  const mustAdvance = followupCount >= MAX_FOLLOWUPS_PER_QUESTION;

  console.log(`[chat-service] Q${questionIndex + 1} followup check:`, {
    totalUserMessages: conversationHistory.filter(m => m.role === "user").length,
    questionIndex,
    followupCount,
    mustAdvance,
    maxAllowed: MAX_FOLLOWUPS_PER_QUESTION,
  });

  // Special case: if we're on the last question and have hit the follow-up limit,
  // force completion regardless of what the AI says
  if (isLastQuestion && mustAdvance) {
    const extractedData = await extractCareerData(updatedHistory);
    return {
      progress: { current: TOTAL_QUESTIONS, total: TOTAL_QUESTIONS },
      isComplete: true,
      extractedData,
    };
  }

  const evaluation = await evaluateAndRespond(
    sanitized,
    currentTopicPrompt,
    nextQuestionDef?.prompt,
    updatedHistory,
    mustAdvance,
    isThai
  );

  if (evaluation.isTopicCovered) {
    if (isLastQuestion) {
      // The last topic is sufficiently covered, conclude the interview.
      const extractedData = await extractCareerData(updatedHistory);
      return {
        progress: { current: TOTAL_QUESTIONS, total: TOTAL_QUESTIONS },
        isComplete: true,
        extractedData,
      };
    } else {
      // Move to the next question
      return {
        nextQuestion: { id: nextQuestionDef!.id, text: evaluation.interviewerResponse },
        progress: { current: questionIndex + 2, total: TOTAL_QUESTIONS },
        isComplete: false,
      };
    }
  } else {
    // Dig deeper into the current question, don't advance the index
    return {
      nextQuestion: { id: questions[questionIndex].id, text: evaluation.interviewerResponse },
      progress: { current: questionIndex + 1, total: TOTAL_QUESTIONS },
      isComplete: false,
    };
  }
}

const decisionSchema = z.object({
  isTopicCovered: z.boolean().describe("True if the expert has provided enough specific, concrete details for the current topic. False if their answer is too brief, vague, or misses the core point."),
  interviewerResponse: z.string().describe("What the interviewer should say next. If isTopicCovered is true, write a natural transition to the NEXT topic. If false, write a probing follow-up question to dig deeper into the CURRENT topic.")
});

function countFollowupsForQuestion(history: ChatMessage[], questionIndex: number): number {
  if (questionIndex < 0) return 0;

  // Count total user messages so far
  const totalUserMessages = history.filter(m => m.role === "user").length;

  // Minimum messages needed to reach this question (assuming no follow-ups):
  // Question 0: 1 user message
  // Question 1: 2 user messages
  // Question N: N+1 user messages
  const minMessagesToReachQuestion = questionIndex + 1;

  // Any extra messages beyond the minimum are follow-ups for this question
  const followupCount = Math.max(0, totalUserMessages - minMessagesToReachQuestion);

  return followupCount;
}

async function evaluateAndRespond(
  lastAnswer: string,
  currentTopicPrompt: string,
  nextTopicPrompt: string | undefined,
  history: ChatMessage[],
  mustAdvance: boolean,
  isThai: boolean = false
): Promise<{ isTopicCovered: boolean; interviewerResponse: string }> {
  if (mustAdvance) {
    return {
      isTopicCovered: true,
      interviewerResponse: nextTopicPrompt || (isThai
        ? "ขอบคุณมากครับ นั่นทำให้เห็นภาพชัดเจนมาก เป็นอันว่าเราได้คุยกันครบทุกเรื่องแล้ว!"
        : "Thank you, that gives me a clear picture. That wraps up our conversation!"
      ),
    };
  }

  // Build a summary of what the expert has shared so far on this topic
  // by including recent conversation turns (last 6 messages for context)
  const recentExchanges = history
    .slice(-6)
    .map((m) => `${m.role === "user" ? "Expert" : "Interviewer"}: ${m.content}`)
    .join("\n");

  const languageInstruction = isThai
    ? "IMPORTANT: You MUST respond in Thai (ภาษาไทย). All your responses must be in Thai."
    : "Respond in English.";

  try {
    const { object } = await generateObject({
      model: getModel("gemini-2.5-flash") as LanguageModel,
      schema: decisionSchema,
      system: [
        "You are a warm, curious interviewer helping young people understand careers.",
        languageInstruction,
        "Evaluate whether the expert has provided ENOUGH CUMULATIVE information across ALL their responses on the current topic — not just the latest message.",
        "Accept conceptual, process-based, or principle-based answers as valid — you do NOT need a specific story or named example every time.",
        "If the combined answers give a student a genuine understanding of the challenge, mindset, or skill involved, choose isTopicCovered=true.",
        "Only choose isTopicCovered=false if there is a genuinely important angle completely missing that would change how a student understands this career.",
        "IMPORTANT: If you need to probe further, vary your angle. Do NOT ask for 'a specific example' or 'concrete example' if that was already asked. Instead pick a DIFFERENT angle such as: what surprises people, what beginners get wrong, what the feeling of that moment is like, what you wish you had known, how you think about it differently now, or what you would tell yourself at the start.",
        "Never repeat the same type of follow-up question twice in a row.",
        "Keep your response conversational and concise (1-2 sentences max).",
        "Do not repeat what the expert said back to them.",
      ].join(" "),
      prompt: [
        `Current Topic: "${currentTopicPrompt}"`,
        "",
        "Conversation so far on this topic (read ALL of it before evaluating):",
        recentExchanges,
        "",
        nextTopicPrompt ? `Next topic to move to if this one is covered: "${nextTopicPrompt}"` : `This is the final topic.`,
        "Has the expert cumulatively shared enough? If yes, transition. If no, ask a DIFFERENT type of follow-up than what was already asked.",
      ].join("\n"),
    });
    return object;
  } catch {
    // Fallback: assume covered and move to next
    return {
      isTopicCovered: true,
      interviewerResponse: nextTopicPrompt || (isThai
        ? "ขอบคุณมากที่แบ่งปัน นั่นเป็นการสัมภาษณ์ที่ครบถ้วนแล้ว!"
        : "Thank you for sharing that! That concludes our interview."
      ),
    };
  }
}

export async function extractCareerData(conversationHistory: ChatMessage[]): Promise<ExtractedCareerData> {
  const transcript = conversationHistory
    .map((m) => `${m.role === "user" ? "Expert" : "Interviewer"}: ${m.content}`)
    .join("\n\n");

  try {
    const { object } = await generateObject({
      model: getModel("gemini-2.5-flash") as LanguageModel,
      schema: extractedDataSchema,
      prompt: [
        "Extract structured career data and a career exploration blueprint from this interview transcript.",
        "Be specific, concrete, and grounded in what the expert actually said.",
        "Avoid generic advice. Prefer hidden realities, real tradeoffs, mundane work, and fit/misfit signals.",
        "Return exactly 5 learning objectives that help a student decide whether to keep exploring this path.",
        "If a field is not mentioned, provide a reasonable inference or leave empty arrays.",
        "",
        "Transcript:",
        transcript,
      ].join("\n"),
      temperature: 0.1,
    });

    return {
      ...object,
      industry: object.industry,
      entryPath: {
        ...object.entryPath,
        alternatives: object.entryPath.alternatives,
      },
      expertIdentity: object.expertIdentity,
      careerTruths: object.careerTruths,
      questBlueprint: normalizeQuestBlueprint(object.questBlueprint),
    };
  } catch (error) {
    console.error("[extractCareerData] failed", error);
    // Return minimal valid data so the interview can still complete
    return {
      field: "",
      role: "",
      dailyTasks: [],
      challenges: [],
      rewards: [],
      misconceptions: [],
      skills: { technical: [], soft: [], hardToDevelop: [] },
      advice: "",
      entryPath: { keySteps: [] },
      experienceLevel: "unknown",
      yearsInField: 0,
    };
  }
}

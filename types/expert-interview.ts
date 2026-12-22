export type MentoringPreference = "none" | "free" | "paid";
type ExpertStatus = "pending" | "approved" | "rejected" | "claimed";
type GenerationStatus = "pending" | "generating" | "completed" | "failed";
export type InterviewType = "expert" | "student";

/**
 * What an expert wants to share, selected on /pathlab/partner and threaded
 * through the interview as `?mode=`. Kept separate from InterviewType so the
 * existing student interview path stays stable.
 */
export type ContributionMode = "course" | "work" | "case" | "other";

export const CONTRIBUTION_MODES: readonly ContributionMode[] = [
  "course",
  "work",
  "case",
  "other",
];

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp?: string;
}

export interface InterviewQuestion {
  id: string;
  text: string;
}

export interface InterviewProgress {
  current: number;
  total: number;
}

interface ExtractedExpertIdentity {
  specialization?: string;
  workContext?: string;
  credibilityMarkers?: string[];
}

interface ExtractedCareerTruths {
  mostImportant?: string[];
  mundaneButRequired?: string[];
  beginnersUnderestimate?: string[];
  hiddenChallenges?: string[];
  rewardingMoments?: string[];
  noviceToExpertShifts?: string[];
}

export interface ExtractedLearningObjective {
  day: number;
  title: string;
  objective: string;
  studentDecisionQuestion: string;
}

export interface ExtractedQuestBlueprint {
  studentGoal?: string;
  fitSignals?: string[];
  misfitSignals?: string[];
  mustExperience?: string[];
  mustUnderstand?: string[];
  learningObjectives?: ExtractedLearningObjective[];
}

export interface ExtractedCareerData {
  field: string;
  role: string;
  industry?: string;
  dailyTasks: string[];
  challenges: string[];
  rewards: string[];
  misconceptions: string[];
  skills: {
    technical: string[];
    soft: string[];
    hardToDevelop: string[];
  };
  advice: string;
  entryPath: {
    education?: string;
    firstJob?: string;
    keySteps: string[];
    alternatives?: string[];
  };
  experienceLevel: string;
  yearsInField: number;
  expertIdentity?: ExtractedExpertIdentity;
  careerTruths?: ExtractedCareerTruths;
  questBlueprint?: ExtractedQuestBlueprint;
}


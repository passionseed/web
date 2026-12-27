type EmotionType = 
  | 'happy' | 'excited' | 'grateful' | 'content' | 'hopeful'
  | 'sad' | 'anxious' | 'frustrated' | 'overwhelmed' | 'tired'
  | 'neutral' | 'calm' | 'proud' | 'motivated' | 'creative'
  | 'confused' | 'stuck' | 'bored' | 'stressed' | 'energized'
  | 'angry' | 'pensive' | 'peaceful' | 'nostalgic' | 'inspired';

export interface Tag {
  id: string;
  name: string;
  color: string;
  created_at: string;
  user_id: string;
}

interface ReflectionBase {
  id: string;
  user_id: string;
  content: string;
  emotion: EmotionType;
  created_at: string;
  updated_at: string;
}

export interface MonthlyInsight {
  id: string;
  user_id: string;
  year: number;
  month: number;
  top_emotion: EmotionType | null;
  top_emotion_count: number;
  most_used_tag: Tag | null;
  progress_notes: string | null;
  created_at: string;
  currentStreak?: number;
  lastReflectionDate?: string;
  bestDay?: {
    date: string;
    averageScore: number;
    emotion: EmotionType;
  };
  mostCommonEmotion?: {
    emotion: EmotionType;
    count: number;
  };
  topTopics?: {
    tagId: string;
    name: string;
    count: number;
    averageScore: number;
  }[];
}

export interface ReflectionTimelineNode extends Omit<ReflectionBase, 'content'> {
  id: string;
  date: string;
  emotion: EmotionType;
  contentPreview: string;
  project: { id: string; name: string };
  metrics: {
    satisfaction: number;
    progress: number;
    challenge: number;
  };
  satisfaction: number;
  progress: number;
  challenge: number;
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
}

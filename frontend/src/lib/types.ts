export type Equipment = "dumbbells" | "ankle_weights" | "bands" | "kettlebell" | "jump_rope" | "chair";
export type Muscle = "glutes" | "legs" | "core" | "back" | "chest" | "shoulders" | "arms" | "full_body" | "cardio";
export type Category = "strength" | "cardio" | "core" | "mobility";

export interface Exercise {
  id: string;
  name: string;
  name_en?: string;
  equipment: Equipment[];
  optional: Equipment[];
  muscles: Muscle[];
  category: Category;
  level: 1 | 2 | 3;
  mode: "reps" | "time";
  default: number;
  impact: "low" | "high";
  unilateral: boolean;
  steps: string[];
  images: string[];
  custom?: boolean;
}

export interface Item {
  uid: string;
  exerciseId: string;
  sets: number;
  reps: number | null;
  seconds: number | null;
  weightKg: number | null;
  restSec: number;
  override?: boolean;
}

export function stripOverride(it: Item): Item {
  const copy = { ...it };
  delete copy.override;
  return copy;
}

export interface Workout {
  id: string;
  name: string;
  items: Item[];
  source: "auto" | "custom";
}

export type Day = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export interface Profile {
  email: string;
  name: string;
  onboarded: boolean;
  planMode: "auto" | "custom" | null;
  quiz: Quiz | null;
  settings: { restSec: number; sound?: boolean };
}

export interface Quiz {
  goal: string;
  level: number;
  equipment: Equipment[];
  weights: Partial<Record<"dumbbells" | "ankle_weights" | "kettlebell", number>>;
  daysPerWeek: number;
  minutes: number;
  focus: string[];
  limits: string[];
}

export interface Today {
  date: string;
  weekday: Day;
  workout: Workout | null;
  week: { day: Day; date: string; workoutId: string | null; workoutName: string | null; done: boolean }[];
  stats: { total: number; thisWeek: number; plannedThisWeek: number; streakWeeks: number };
}

export interface SetLog {
  reps?: number | null;
  seconds?: number | null;
  weightKg?: number | null;
}

export interface Session {
  id: string;
  date: string;
  workoutId: string | null;
  workoutName: string;
  durationSec: number;
  items: { exerciseId: string; sets: SetLog[] }[];
  totals: { sets: number; volumeKg: number };
}

import type { Day, Equipment, Muscle } from "./types";

export const EQUIPMENT: Record<Equipment, string> = {
  dumbbells: "Гантели",
  ankle_weights: "Утяжелители",
  bands: "Резинки",
  kettlebell: "Гиря",
  jump_rope: "Скакалка",
  chair: "Стул",
};

export const MUSCLES: Record<Muscle, string> = {
  glutes: "Ягодицы",
  legs: "Ноги",
  core: "Пресс",
  back: "Спина",
  chest: "Грудь",
  shoulders: "Плечи",
  arms: "Руки",
  full_body: "Всё тело",
  cardio: "Кардио",
};

export const CATEGORY: Record<string, string> = { strength: "Сила", cardio: "Кардио", core: "Пресс", mobility: "Растяжка" };

export const DAYS: Day[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
export const DAY_SHORT: Record<Day, string> = { mon: "Пн", tue: "Вт", wed: "Ср", thu: "Чт", fri: "Пт", sat: "Сб", sun: "Вс" };
export const DAY_LONG: Record<Day, string> = {
  mon: "Понедельник", tue: "Вторник", wed: "Среда", thu: "Четверг", fri: "Пятница", sat: "Суббота", sun: "Воскресенье",
};

export function plural(n: number, one: string, few: string, many: string): string {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

export function fmtDuration(sec: number): string {
  const m = Math.floor(sec / 60), s = Math.round(sec % 60);
  return m ? `${m} мин${s ? ` ${s} с` : ""}` : `${s} с`;
}

export function fmtClock(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

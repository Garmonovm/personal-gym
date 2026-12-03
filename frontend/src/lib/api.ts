import { config } from "./config";
import { getToken, login } from "./auth";
import type { Day, Exercise, Item, Profile, Quiz, Session, Today, Workout } from "./types";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = await getToken();
  if (!token) {
    await login();
    throw new ApiError(401, "Нужно войти");
  }
  const res = await fetch(`${config().apiUrl}/api${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, ...(body !== undefined ? { "content-type": "application/json" } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || "Ошибка сети");
  return data as T;
}

export type AdjustValues = Partial<Pick<Item, "sets" | "reps" | "seconds" | "weightKg" | "restSec">>;

export const api = {
  me: () => call<Profile>("GET", "/me"),
  updateMe: (b: Partial<Profile>) => call<Profile>("PUT", "/me", b),
  customExercises: () => call<Exercise[]>("GET", "/exercises/custom"),
  createExercise: (b: Partial<Exercise>) => call<Exercise>("POST", "/exercises/custom", b),
  updateExercise: (id: string, b: Partial<Exercise>) => call<Exercise>("PUT", `/exercises/custom/${id}`, b),
  deleteExercise: (id: string) => call("DELETE", `/exercises/custom/${id}`),
  workouts: () => call<Workout[]>("GET", "/workouts"),
  workout: (id: string) => call<Workout>("GET", `/workouts/${id}`),
  createWorkout: (b: { name: string; items: Partial<Item>[] }) => call<Workout>("POST", "/workouts", b),
  updateWorkout: (id: string, b: { name?: string; items?: Partial<Item>[] }) => call<Workout>("PUT", `/workouts/${id}`, b),
  deleteWorkout: (id: string) => call("DELETE", `/workouts/${id}`),
  week: () => call<{ days: Record<Day, string | null> }>("GET", "/week"),
  setWeek: (days: Record<Day, string | null>) => call("PUT", "/week", { days }),
  generate: (answers: Quiz) => call<{ workouts: Workout[]; week: { days: Record<Day, string | null> } }>("POST", "/plan/generate", { answers }),
  today: (date: string) => call<Today>("GET", `/today?date=${date}`),
  adjust: (exerciseId: string, scope: "next" | "all", values: AdjustValues) => call("POST", "/adjust", { exerciseId, scope, values }),
  sessions: (exerciseId?: string) => call<Session[]>("GET", `/sessions${exerciseId ? `?exerciseId=${exerciseId}` : ""}`),
  saveSession: (b: object) => call<Session>("POST", "/sessions", b),
  wish: (text: string, photoKeys: string[]) => call("POST", "/wishes", { text, photoKeys }),
  async upload(kind: "exercise" | "wish", blob: Blob): Promise<{ key: string; publicUrl: string | null }> {
    const u = await call<{ key: string; uploadUrl: string; publicUrl: string | null }>("POST", "/uploads", { kind, contentType: blob.type });
    const res = await fetch(u.uploadUrl, { method: "PUT", headers: { "content-type": blob.type }, body: blob });
    if (!res.ok) throw new ApiError(res.status, "Не удалось загрузить фото");
    return { key: u.key, publicUrl: u.publicUrl };
  },
};

/** Downscales a photo on the phone before upload (fast to send, small email). */
export async function shrinkImage(file: File, max = 1600): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * k);
  canvas.height = Math.round(bitmap.height * k);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("image"))), "image/jpeg", 0.85));
}

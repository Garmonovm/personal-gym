import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "./api";
import type { Exercise, Profile } from "./types";

// --- hash router: #/today, #/workout/abc/edit ... --------------------------------
export function useRoute(): string[] {
  const parse = () => (location.hash.replace(/^#\/?/, "") || "today").split("/");
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const on = () => {
      setRoute(parse());
      window.scrollTo(0, 0);
    };
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  return route;
}

export const go = (path: string) => {
  location.hash = path.startsWith("/") ? path : `/${path}`;
};
export const back = (fallback = "/today") => (history.length > 1 ? history.back() : go(fallback));

// --- app data -------------------------------------------------------------------
interface Store {
  profile: Profile;
  setProfile: (p: Profile) => void;
  exercises: Record<string, Exercise>;
  reloadExercises: () => Promise<void>;
  toast: (text: string) => void;
}

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("no store");
  return s;
}

export function StoreProvider({ profile: initial, children }: { profile: Profile; children: ReactNode }) {
  const [profile, setProfile] = useState(initial);
  const [exercises, setExercises] = useState<Record<string, Exercise>>({});
  const [toastText, setToast] = useState<string | null>(null);

  const reloadExercises = useCallback(async () => {
    const [base, custom] = await Promise.all([fetch("/exercises.json").then((r) => r.json()), api.customExercises()]);
    const all: Record<string, Exercise> = {};
    for (const e of [...base.exercises, ...custom]) all[e.id] = e;
    setExercises(all);
  }, []);

  useEffect(() => {
    reloadExercises();
  }, [reloadExercises]);

  const toast = useCallback((text: string) => {
    setToast(text);
    setTimeout(() => setToast(null), 2600);
  }, []);

  return (
    <Ctx.Provider value={{ profile, setProfile, exercises, reloadExercises, toast }}>
      {Object.keys(exercises).length ? children : <div className="splash"><div className="spinner" /></div>}
      {toastText && <div className="toast">{toastText}</div>}
    </Ctx.Provider>
  );
}

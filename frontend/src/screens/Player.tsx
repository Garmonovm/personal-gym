import { useEffect, useRef, useState, type CSSProperties } from "react";
import { api, type AdjustValues } from "../lib/api";
import { fmtClock, localDate } from "../lib/dict";
import { go, useStore } from "../lib/store";
import { stripOverride, type Item, type SetLog, type Workout } from "../lib/types";
import { Icon, Loading, Media, Sheet } from "../components/ui";

const SAVE_KEY = "gym.play";

interface PlayState {
  workoutId: string;
  name: string;
  items: Item[]; // values as planned for today (after one-time overrides)
  current: Item[]; // values the person is actually doing
  logs: SetLog[][];
  i: number;
  set: number;
  startedAt: string;
  savedAt: number;
}

export function resumable(): PlayState | null {
  try {
    const s: PlayState = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
    return s && Date.now() - s.savedAt < 12 * 3600_000 ? s : null;
  } catch {
    return null;
  }
}

let audio: AudioContext | null = null;
function beep(times = 1) {
  try {
    audio ??= new AudioContext();
    for (let n = 0; n < times; n++) {
      const o = audio.createOscillator(), g = audio.createGain();
      const t = audio.currentTime + n * 0.22;
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g).connect(audio.destination);
      o.start(t);
      o.stop(t + 0.2);
    }
    navigator.vibrate?.(200);
  } catch {
    /* no audio */
  }
}

function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

function useWakeLock() {
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const get = () => (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<typeof lock> } }).wakeLock?.request("screen").then((l) => (lock = l)).catch(() => undefined);
    get();
    const onVis = () => document.visibilityState === "visible" && get();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      lock?.release().catch(() => undefined);
    };
  }, []);
}

export function Player({ workoutId }: { workoutId: string }) {
  const { exercises, toast } = useStore();
  const [st, setSt] = useState<PlayState | null>(null);
  const [phase, setPhase] = useState<"work" | "rest" | "ask">("work");
  const [restEnds, setRestEnds] = useState(0);
  const [timerEnds, setTimerEnds] = useState(0); // for timed sets
  const [exitOpen, setExitOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const askedFor = useRef<Set<number>>(new Set());
  useWakeLock();
  const now = useNow(true);

  useEffect(() => {
    const saved = resumable();
    if (saved && saved.workoutId === workoutId) return setSt(saved);
    api.workout(workoutId).then((w: Workout) => {
      const items = w.items.map(stripOverride);
      setSt({ workoutId, name: w.name, items, current: items.map((x) => ({ ...x })), logs: items.map(() => []), i: 0, set: 0, startedAt: new Date().toISOString(), savedAt: Date.now() });
    }).catch((e) => toast(e.message));
  }, [workoutId, toast]);

  useEffect(() => {
    if (st) localStorage.setItem(SAVE_KEY, JSON.stringify({ ...st, savedAt: Date.now() }));
  }, [st]);

  // rest countdown end
  useEffect(() => {
    if (phase === "rest" && restEnds && now >= restEnds) {
      beep(2);
      setPhase("work");
    }
  }, [now, phase, restEnds]);

  // timed set end
  useEffect(() => {
    if (timerEnds && now >= timerEnds) {
      setTimerEnds(0);
      beep(3);
      completeSet();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, timerEnds]);

  if (!st) return <Loading />;
  const item = st.current[st.i];
  const planned = st.items[st.i];
  const ex = exercises[item.exerciseId];
  const total = st.items.length;
  const elapsed = (now - Date.parse(st.startedAt)) / 1000;
  const timed = item.seconds !== null;
  const hasWeight = item.weightKg !== null || !![...(ex?.equipment ?? []), ...(ex?.optional ?? [])].some((e) => e === "dumbbells" || e === "ankle_weights" || e === "kettlebell");

  const patch = (p: Partial<Item>) => setSt({ ...st, current: st.current.map((x, n) => (n === st.i ? { ...x, ...p } : x)) });

  const changedValues = (): AdjustValues => {
    const v: AdjustValues = {};
    for (const k of ["sets", "reps", "seconds", "weightKg"] as const) if (item[k] !== planned[k]) v[k] = item[k] as never;
    return v;
  };

  const advance = (s: PlayState) => {
    const lastSet = s.set + 1 >= s.current[s.i].sets;
    if (!lastSet) {
      setSt({ ...s, set: s.set + 1 });
      startRest(s.current[s.i].restSec);
      return;
    }
    if (s.i + 1 >= s.current.length) return finish(s);
    setSt({ ...s, i: s.i + 1, set: 0 });
    startRest(s.current[s.i].restSec);
  };

  const startRest = (sec: number) => {
    if (sec <= 0) return setPhase("work");
    setRestEnds(Date.now() + sec * 1000);
    setPhase("rest");
  };

  function completeSet() {
    if (!st) return;
    const log: SetLog = timed ? { seconds: item.seconds, weightKg: item.weightKg } : { reps: item.reps, weightKg: item.weightKg };
    const s2 = { ...st, logs: st.logs.map((l, n) => (n === st.i ? [...l, log] : l)) };
    setSt(s2);
    const lastSet = s2.set + 1 >= item.sets;
    if (lastSet && Object.keys(changedValues()).length && !askedFor.current.has(st.i)) {
      askedFor.current.add(st.i);
      setPhase("ask");
      return;
    }
    advance(s2);
  }

  const applyScope = async (scope: "next" | "all" | "today") => {
    if (scope !== "today") {
      try {
        await api.adjust(item.exerciseId, scope, changedValues());
        toast(scope === "next" ? "Сохранено на следующий раз" : "Обновлено во всех планах");
      } catch (e) {
        toast((e as Error).message);
      }
    }
    setPhase("work");
    advance(st);
  };

  const skipExercise = () => {
    setTimerEnds(0);
    if (st.i + 1 >= total) return finish(st);
    setSt({ ...st, i: st.i + 1, set: 0 });
    setPhase("work");
  };

  async function finish(s: PlayState) {
    setSaving(true);
    const items = s.current.map((it, n) => ({ exerciseId: it.exerciseId, sets: s.logs[n] })).filter((x) => x.sets.length);
    try {
      const session = items.length
        ? await api.saveSession({ date: localDate(), workoutId: s.workoutId, workoutName: s.name, startedAt: s.startedAt, durationSec: Math.round((Date.now() - Date.parse(s.startedAt)) / 1000), items })
        : null;
      localStorage.removeItem(SAVE_KEY);
      sessionStorage.setItem("gym.lastSession", JSON.stringify(session));
      go(session ? "/done" : "/today");
    } catch (e) {
      toast((e as Error).message);
      setSaving(false);
    }
  }

  const progress = (st.i + (st.set / item.sets)) / total;
  const restLeft = Math.max(0, (restEnds - now) / 1000);
  const timerLeft = timerEnds ? Math.max(0, (timerEnds - now) / 1000) : item.seconds ?? 0;

  return (
    <div className="player">
      <header className="player-top">
        <button className="icon-btn" onClick={() => setExitOpen(true)} aria-label="Выйти"><Icon name="x" /></button>
        <div className="progress"><span style={{ width: `${progress * 100}%` }} /></div>
        <span className="clock">{fmtClock(elapsed)}</span>
      </header>

      {phase === "rest" ? (
        <div className="rest-phase">
          <p className="muted">Отдых</p>
          <div className="ring" style={{ "--p": `${(restLeft / Math.max(1, st.current[Math.max(0, st.set === 0 ? st.i - 1 : st.i)].restSec)) * 100}` } as CSSProperties}>
            <span>{fmtClock(restLeft)}</span>
          </div>
          <div className="row-buttons">
            <button className="btn" onClick={() => setRestEnds(restEnds + 15000)}>+15 с</button>
            <button className="btn primary" onClick={() => setPhase("work")}>Пропустить</button>
          </div>
          <div className="up-next">
            <small className="muted">Дальше</small>
            <div className="row">
              <Media ex={exercises[item.exerciseId]} />
              <span className="row-text"><b>{exercises[item.exerciseId]?.name}</b><small>Подход {st.set + 1} из {item.sets}</small></span>
            </div>
          </div>
        </div>
      ) : (
        <div className="work">
          <Media ex={ex} big />
          <div className="work-head">
            <small className="muted">Упражнение {st.i + 1} из {total}</small>
            <h1>{ex?.name}</h1>
            <div className="set-dots">
              {Array.from({ length: item.sets }, (_, n) => <i key={n} className={n < st.set ? "done" : n === st.set ? "cur" : ""} />)}
              <button className="mini" onClick={() => patch({ sets: Math.max(st.set + 1, item.sets - 1) })} aria-label="Меньше подходов">−</button>
              <button className="mini" onClick={() => patch({ sets: Math.min(10, item.sets + 1) })} aria-label="Больше подходов">+</button>
              <span className="muted small">Подход {st.set + 1} из {item.sets}</span>
            </div>
          </div>

          <div className="values">
            {timed ? (
              <div className="value">
                <button className="round" onClick={() => patch({ seconds: Math.max(5, (item.seconds ?? 0) - 5) })} disabled={!!timerEnds}><Icon name="minus" /></button>
                <span className="big-num">{fmtClock(timerLeft)}</span>
                <button className="round" onClick={() => patch({ seconds: (item.seconds ?? 0) + 5 })} disabled={!!timerEnds}><Icon name="plus" /></button>
              </div>
            ) : (
              <div className="value">
                <button className="round" onClick={() => patch({ reps: Math.max(1, (item.reps ?? 0) - 1) })}><Icon name="minus" /></button>
                <span className="big-num">{item.reps}<small>{ex?.unilateral ? " на сторону" : " повт."}</small></span>
                <button className="round" onClick={() => patch({ reps: (item.reps ?? 0) + 1 })}><Icon name="plus" /></button>
              </div>
            )}
            {hasWeight && (
              <div className="value small">
                <button className="round" onClick={() => patch({ weightKg: Math.max(0, Math.round(((item.weightKg ?? 0) - 0.5) * 10) / 10) || null })}><Icon name="minus" /></button>
                <span className="mid-num">{item.weightKg ?? 0}<small> кг</small></span>
                <button className="round" onClick={() => patch({ weightKg: Math.round(((item.weightKg ?? 0) + 0.5) * 10) / 10 })}><Icon name="plus" /></button>
              </div>
            )}
          </div>

          <div className="player-actions">
            <button className="btn ghost" onClick={skipExercise}><Icon name="skip" /> Пропустить</button>
            {timed && !timerEnds ? (
              <button className="btn primary big" onClick={() => { beep(1); setTimerEnds(Date.now() + (item.seconds ?? 0) * 1000); }}><Icon name="play" /> Старт</button>
            ) : (
              <button className="btn primary big" disabled={saving} onClick={() => { audio ??= new AudioContext(); setTimerEnds(0); completeSet(); }}>
                <Icon name="check" /> {timed ? "Готово" : "Сделано"}
              </button>
            )}
          </div>
          {ex?.steps?.length ? (
            <details className="technique"><summary>Техника</summary><ol className="steps">{ex.steps.map((s, n) => <li key={n}>{s}</li>)}</ol></details>
          ) : null}
        </div>
      )}

      <Sheet open={phase === "ask"} onClose={() => applyScope("today")} title="Применить изменения дальше?">
        <p className="muted">
          {ex?.name}: {Object.entries(changedValues()).map(([k, v]) => `${{ sets: "подходы", reps: "повторы", seconds: "время", weightKg: "вес" }[k]} ${planned[k as keyof Item] ?? 0} → ${v}`).join(", ")}
        </p>
        <div className="stack">
          <button className="btn primary" onClick={() => applyScope("next")}>Только в следующий раз</button>
          <button className="btn" onClick={() => applyScope("all")}>Во всех планах с этим упражнением</button>
          <button className="btn ghost" onClick={() => applyScope("today")}>Только сегодня</button>
        </div>
      </Sheet>

      <Sheet open={exitOpen} onClose={() => setExitOpen(false)} title="Закончить тренировку?">
        <div className="stack">
          <button className="btn primary" onClick={() => finish(st)}>Сохранить сделанное и закончить</button>
          <button className="btn" onClick={() => { setExitOpen(false); go("/today"); }}>Выйти и продолжить позже</button>
          <button className="btn ghost danger" onClick={() => { localStorage.removeItem(SAVE_KEY); go("/today"); }}>Выйти без сохранения</button>
        </div>
      </Sheet>
    </div>
  );
}

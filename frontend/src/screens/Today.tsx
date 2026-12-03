import { useState } from "react";
import { api } from "../lib/api";
import { DAY_LONG, DAY_SHORT, EQUIPMENT, localDate, plural } from "../lib/dict";
import { go, useStore } from "../lib/store";
import type { Exercise, Workout } from "../lib/types";
import { Icon, Loading, Media, useAsync } from "../components/ui";
import { resumable } from "./Player";

export function estimateMinutes(w: Workout, ex: Record<string, Exercise>): number {
  const sec = w.items.reduce((s, it) => {
    const work = it.seconds ?? (it.reps ?? 0) * 3;
    return s + it.sets * (work * (ex[it.exerciseId]?.unilateral ? 2 : 1) + it.restSec);
  }, 0);
  return Math.max(5, Math.round(sec / 60));
}

export function WorkoutCard({ w, onStart }: { w: Workout; onStart?: () => void }) {
  const { exercises } = useStore();
  const equipment = [...new Set(w.items.flatMap((i) => exercises[i.exerciseId]?.equipment ?? []))];
  return (
    <div className="workout-card">
      <div className="thumbs">
        {w.items.slice(1, 5).map((it) => <Media key={it.uid} ex={exercises[it.exerciseId]} />)}
      </div>
      <h3>{w.name}</h3>
      <p className="muted">
        {w.items.length} {plural(w.items.length, "упражнение", "упражнения", "упражнений")} · ~{estimateMinutes(w, exercises)} мин
      </p>
      <div className="tags">
        {equipment.length ? equipment.map((e) => <span key={e} className="tag">{EQUIPMENT[e]}</span>) : <span className="tag">Без инвентаря</span>}
      </div>
      {onStart && (
        <button className="btn primary big" onClick={onStart}>
          <Icon name="play" /> Начать тренировку
        </button>
      )}
    </div>
  );
}

function InstallHint() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone;
  const [hidden, setHidden] = useState(() => localStorage.getItem("gym.installHint") === "off");
  if (!ios || standalone || hidden) return null;
  return (
    <div className="note install">
      <Icon name="share" />
      <span>Установите приложение: нажмите «Поделиться» внизу Safari → «На экран „Домой“». Будет открываться иконкой, на весь экран.</span>
      <button className="icon-btn" onClick={() => { localStorage.setItem("gym.installHint", "off"); setHidden(true); }} aria-label="Скрыть"><Icon name="x" size={18} /></button>
    </div>
  );
}

export function Today() {
  const { profile } = useStore();
  const date = localDate();
  const { data, error } = useAsync(() => api.today(date), [date]);
  const workouts = useAsync(() => api.workouts(), []);
  const resume = resumable();
  const name = profile.name?.split(" ")[0];

  if (!data) return <Loading error={error} />;
  const others = (workouts.data ?? []).filter((w) => w.id !== data.workout?.id);

  return (
    <div className="screen">
      <div className="hello">
        <div>
          <p className="muted">{DAY_LONG[data.weekday]}, {new Date().toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}</p>
          <h1 className="display">{name ? `Привет, ${name}!` : "Привет!"}</h1>
        </div>
      </div>

      <InstallHint />

      <div className="week-strip">
        {data.week.map((d) => (
          <div key={d.day} className={`wday ${d.day === data.weekday ? "today" : ""} ${d.done ? "done" : ""} ${d.workoutId ? "planned" : ""}`}>
            <span>{DAY_SHORT[d.day]}</span>
            <b>{d.done ? <Icon name="check" size={16} stroke={3} /> : Number(d.date.slice(8))}</b>
            <i />
          </div>
        ))}
      </div>

      {resume && (
        <button className="note resume" onClick={() => go(`/play/${resume.workoutId}`)}>
          <Icon name="play" /> <span>Продолжить тренировку «{resume.name}»</span> <Icon name="chevron" />
        </button>
      )}

      {data.workout ? (
        <WorkoutCard w={data.workout} onStart={() => go(`/play/${data.workout!.id}`)} />
      ) : (
        <div className="rest-card">
          <span className="rest-emoji">🌸</span>
          <h3>Сегодня день отдыха</h3>
          <p className="muted">Восстановление — тоже часть прогресса. Но если хочется подвигаться — выберите любую тренировку ниже.</p>
          {!workouts.data?.length && <button className="btn" onClick={() => go("/plan")}>Составить план</button>}
        </div>
      )}

      <div className="stats">
        <div><b>{data.stats.thisWeek}/{data.stats.plannedThisWeek || "–"}</b><span>на этой неделе</span></div>
        <div><b>{data.stats.streakWeeks}</b><span>{plural(data.stats.streakWeeks, "неделя", "недели", "недель")} подряд</span></div>
        <div><b>{data.stats.total}</b><span>всего тренировок</span></div>
      </div>

      {others.length > 0 && (
        <>
          <h2 className="section">Другие тренировки</h2>
          <div className="list">
            {others.map((w) => (
              <button key={w.id} className="row" onClick={() => go(`/play/${w.id}`)}>
                <span className="row-text"><b>{w.name}</b><small>{w.items.length} упр.</small></span>
                <span className="row-action"><Icon name="play" size={18} /></span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

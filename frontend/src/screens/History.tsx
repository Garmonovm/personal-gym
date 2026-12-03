import { api } from "../lib/api";
import { fmtDuration } from "../lib/dict";
import { useStore } from "../lib/store";
import { Header, Loading, useAsync } from "../components/ui";

export function History() {
  const { exercises } = useStore();
  const { data, error } = useAsync(() => api.sessions(), []);
  if (!data) return <Loading error={error} />;
  return (
    <div className="screen">
      <Header title="История" onBack />
      {data.length === 0 && <div className="empty"><p>Здесь появятся завершённые тренировки.</p></div>}
      <div className="list">
        {data.map((s) => (
          <details key={s.id} className="row history">
            <summary>
              <span className="row-text">
                <b>{s.workoutName || "Тренировка"}</b>
                <small>{new Date(s.date).toLocaleDateString("ru-RU", { day: "numeric", month: "long", weekday: "short" })} · {fmtDuration(s.durationSec)} · {s.totals.sets} подх.{s.totals.volumeKg ? ` · ${s.totals.volumeKg} кг` : ""}</small>
              </span>
            </summary>
            <ul>
              {s.items.map((it) => (
                <li key={it.exerciseId}>
                  {exercises[it.exerciseId]?.name ?? it.exerciseId}:{" "}
                  {it.sets.map((x) => (x.seconds ? `${x.seconds}с` : `${x.reps}`) + (x.weightKg ? `×${x.weightKg}кг` : "")).join(", ")}
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
    </div>
  );
}

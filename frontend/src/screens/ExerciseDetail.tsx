import { useState } from "react";
import { api } from "../lib/api";
import { CATEGORY, EQUIPMENT, MUSCLES } from "../lib/dict";
import { go, useStore } from "../lib/store";
import { Header, Icon, Loading, Media, Sheet, useAsync } from "../components/ui";
import { newItem } from "./WorkoutEditor";

function WeightChart({ points }: { points: { date: string; kg: number }[] }) {
  if (points.length < 2) return null;
  const w = 320, h = 110, pad = 16;
  const max = Math.max(...points.map((p) => p.kg)), min = Math.min(...points.map((p) => p.kg));
  const x = (i: number) => pad + (i / (points.length - 1)) * (w - pad * 2);
  const y = (kg: number) => h - pad - ((kg - min) / (max - min || 1)) * (h - pad * 2);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="chart" role="img" aria-label="Вес по тренировкам">
      <polyline fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinejoin="round" points={points.map((p, i) => `${x(i)},${y(p.kg)}`).join(" ")} />
      {points.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.kg)} r="4" fill="var(--accent)" />)}
      <text x={pad} y={12} fontSize="11" fill="var(--muted)">{max} кг</text>
      <text x={pad} y={h - 2} fontSize="11" fill="var(--muted)">{min} кг</text>
    </svg>
  );
}

export function ExerciseDetail({ id }: { id: string }) {
  const { exercises, toast, reloadExercises, profile } = useStore();
  const ex = exercises[id];
  const history = useAsync(() => api.sessions(id), [id]);
  const workouts = useAsync(() => api.workouts(), []);
  const [addOpen, setAddOpen] = useState(false);
  if (!ex) return <Loading error="Упражнение не найдено" />;

  const points = (history.data ?? []).slice().reverse().flatMap((s) => {
    const kg = Math.max(0, ...s.items.filter((i) => i.exerciseId === id).flatMap((i) => i.sets.map((x) => x.weightKg ?? 0)));
    return kg ? [{ date: s.date, kg }] : [];
  });

  const addTo = async (wid: string) => {
    const w = workouts.data!.find((x) => x.id === wid)!;
    await api.updateWorkout(wid, { items: [...w.items, newItem(id, ex, profile.settings?.restSec ?? 45)] });
    setAddOpen(false);
    toast(`Добавлено в «${w.name}»`);
  };

  const remove = async () => {
    if (!confirm("Удалить упражнение? Из тренировок его тоже нужно будет убрать.")) return;
    await api.deleteExercise(id);
    await reloadExercises();
    go("/exercises");
  };

  return (
    <div className="screen">
      <Header title="" onBack right={ex.custom && (
        <>
          <button className="icon-btn" onClick={() => go(`/my-exercise/${id}`)} aria-label="Изменить"><Icon name="edit" size={20} /></button>
          <button className="icon-btn" onClick={remove} aria-label="Удалить"><Icon name="trash" size={20} /></button>
        </>
      )} />
      <Media ex={ex} big />
      <h1 className="display small">{ex.name}</h1>
      <div className="tags">
        <span className="tag strong">{CATEGORY[ex.category]}</span>
        {ex.muscles.map((m) => <span key={m} className="tag">{MUSCLES[m]}</span>)}
        {ex.equipment.length ? ex.equipment.map((e) => <span key={e} className="tag">{EQUIPMENT[e]}</span>) : <span className="tag">Без инвентаря</span>}
        {ex.optional.map((e) => <span key={e} className="tag ghost">+ {EQUIPMENT[e].toLowerCase()} по желанию</span>)}
        {ex.custom && <span className="tag strong">Моё</span>}
      </div>

      {ex.steps.length > 0 && (
        <>
          <h2 className="section">Техника</h2>
          <ol className="steps">{ex.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
        </>
      )}

      {points.length > 1 && (
        <>
          <h2 className="section">Прогресс веса</h2>
          <div className="card"><WeightChart points={points} /></div>
        </>
      )}

      <div className="bottom-bar">
        <button className="btn primary big" onClick={() => setAddOpen(true)}><Icon name="plus" /> Добавить в тренировку</button>
      </div>

      <Sheet open={addOpen} onClose={() => setAddOpen(false)} title="В какую тренировку?">
        <div className="list">
          {(workouts.data ?? []).map((w) => (
            <button key={w.id} className="row" onClick={() => addTo(w.id)}>
              <span className="row-text"><b>{w.name}</b><small>{w.items.length} упр.</small></span>
            </button>
          ))}
          {!workouts.data?.length && <p className="muted">Сначала создайте тренировку в разделе «План».</p>}
        </div>
      </Sheet>
    </div>
  );
}

import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { back, go, useStore } from "../lib/store";
import { stripOverride, type Item } from "../lib/types";
import { Header, Icon, itemLabel, Loading, Media, Sheet, Stepper } from "../components/ui";

export interface Draft {
  id: string;
  name: string;
  items: Item[];
}

const KEY = (id: string) => `gym.draft.${id}`;
export const readDraft = (id: string): Draft | null => JSON.parse(sessionStorage.getItem(KEY(id)) || "null");
export const writeDraft = (d: Draft) => sessionStorage.setItem(KEY(d.id), JSON.stringify(d));
const dropDraft = (id: string) => sessionStorage.removeItem(KEY(id));

export function newItem(exerciseId: string, ex: { mode: string; default: number }, restSec = 45): Item {
  return {
    uid: Math.random().toString(36).slice(2, 10), exerciseId, sets: 3,
    reps: ex.mode === "reps" ? ex.default : null, seconds: ex.mode === "time" ? ex.default : null, weightKg: null, restSec,
  };
}

export function WorkoutEditor({ id }: { id: string }) {
  const { exercises, toast } = useStore();
  const [draft, setDraft] = useState<Draft | null>(() => readDraft(id));
  const [edit, setEdit] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (draft) return;
    if (id === "new") setDraft({ id, name: "", items: [] });
    else api.workout(id).then((w) => setDraft({ id, name: w.name, items: w.items.map(stripOverride) }));
  }, [id, draft]);

  useEffect(() => {
    if (draft) writeDraft(draft);
  }, [draft]);

  if (!draft) return <Loading />;
  const update = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch });
  const setItem = (i: number, patch: Partial<Item>) => update({ items: draft.items.map((it, n) => (n === i ? { ...it, ...patch } : it)) });
  const move = (i: number, d: number) => {
    const items = [...draft.items];
    [items[i], items[i + d]] = [items[i + d], items[i]];
    update({ items });
    setEdit(i + d);
  };

  const save = async () => {
    setSaving(true);
    try {
      const body = { name: draft.name.trim() || "Моя тренировка", items: draft.items };
      if (id === "new") await api.createWorkout(body);
      else await api.updateWorkout(id, body);
      dropDraft(id);
      toast("Сохранено");
      go("/plan");
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!confirm("Удалить тренировку?")) return;
    await api.deleteWorkout(id);
    dropDraft(id);
    go("/plan");
  };

  const cur = edit !== null ? draft.items[edit] : null;
  const curEx = cur ? exercises[cur.exerciseId] : undefined;

  return (
    <div className="screen">
      <Header title={id === "new" ? "Новая тренировка" : "Тренировка"} onBack={() => { dropDraft(id); back("/plan"); }}
        right={id !== "new" && <button className="icon-btn" onClick={remove} aria-label="Удалить"><Icon name="trash" size={20} /></button>} />

      <input className="input title-input" placeholder="Название, например «Ягодицы и пресс»" value={draft.name} onChange={(e) => update({ name: e.target.value })} />

      <div className="list">
        {draft.items.map((it, i) => {
          const ex = exercises[it.exerciseId];
          return (
            <button key={it.uid} className="row ex-row" onClick={() => setEdit(i)}>
              <Media ex={ex} />
              <span className="row-text"><b>{ex?.name ?? it.exerciseId}</b><small>{itemLabel(it, ex)} · отдых {it.restSec} с</small></span>
              <Icon name="chevron" size={18} />
            </button>
          );
        })}
      </div>
      {draft.items.length === 0 && <div className="empty"><p>Добавьте упражнения из базы — потом можно настроить подходы, повторы и вес.</p></div>}

      <button className="btn" onClick={() => go(`/pick/${id}`)}><Icon name="plus" /> Добавить упражнения</button>

      <div className="bottom-bar">
        <button className="btn primary big" disabled={saving || draft.items.length === 0} onClick={save}>Сохранить</button>
      </div>

      <Sheet open={edit !== null} onClose={() => setEdit(null)} title={curEx?.name}>
        {cur && edit !== null && (
          <div className="stack">
            <div className="grid2">
              <Stepper label="Подходы" value={cur.sets} min={1} max={10} onChange={(v) => setItem(edit, { sets: v })} />
              {cur.seconds !== null ? (
                <Stepper label="Секунды" value={cur.seconds} step={5} min={5} max={600} onChange={(v) => setItem(edit, { seconds: v })} />
              ) : (
                <Stepper label={curEx?.unilateral ? "Повторы (на сторону)" : "Повторы"} value={cur.reps ?? 10} min={1} max={100} onChange={(v) => setItem(edit, { reps: v })} />
              )}
              <Stepper label="Вес" unit="кг" value={cur.weightKg ?? 0} step={0.5} min={0} max={100} decimals onChange={(v) => setItem(edit, { weightKg: v || null })} />
              <Stepper label="Отдых" unit="с" value={cur.restSec} step={5} min={0} max={300} onChange={(v) => setItem(edit, { restSec: v })} />
            </div>
            <div className="row-buttons">
              <button className="btn ghost" disabled={edit === 0} onClick={() => move(edit, -1)}><Icon name="up" /></button>
              <button className="btn ghost" disabled={edit === draft.items.length - 1} onClick={() => move(edit, 1)}><Icon name="down" /></button>
              <button className="btn ghost danger" onClick={() => { update({ items: draft.items.filter((_, n) => n !== edit) }); setEdit(null); }}><Icon name="trash" /> Убрать</button>
            </div>
            <button className="btn primary" onClick={() => setEdit(null)}>Готово</button>
          </div>
        )}
      </Sheet>
    </div>
  );
}

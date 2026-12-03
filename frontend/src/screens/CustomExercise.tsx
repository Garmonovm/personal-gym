import { useRef, useState } from "react";
import { api, shrinkImage } from "../lib/api";
import { EQUIPMENT, MUSCLES } from "../lib/dict";
import { back, go, useStore } from "../lib/store";
import type { Category, Equipment, Muscle } from "../lib/types";
import { Chip, Header, Icon, Stepper } from "../components/ui";

export function CustomExercise({ id }: { id: string }) {
  const { exercises, reloadExercises, toast } = useStore();
  const existing = id !== "new" ? exercises[id] : undefined;
  const [name, setName] = useState(existing?.name ?? "");
  const [mode, setMode] = useState<"reps" | "time">(existing?.mode ?? "reps");
  const [def, setDef] = useState(existing?.default ?? 12);
  const [equipment, setEquipment] = useState<Equipment[]>(existing?.equipment ?? []);
  const [muscles, setMuscles] = useState<Muscle[]>(existing?.muscles ?? []);
  const [category, setCategory] = useState<Category>(existing?.category ?? "strength");
  const [unilateral, setUnilateral] = useState(existing?.unilateral ?? false);
  const [steps, setSteps] = useState((existing?.steps ?? []).join("\n"));
  const [images, setImages] = useState<string[]>(existing?.images ?? []);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const addPhoto = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    try {
      const up = await api.upload("exercise", await shrinkImage(f, 1200));
      setImages((x) => [...x, up.publicUrl!].slice(-2));
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    setBusy(true);
    const body = { name, mode, default: def, equipment, muscles, category, unilateral, images, steps: steps.split("\n").map((s) => s.trim()).filter(Boolean) };
    try {
      const saved = existing ? await api.updateExercise(id, body) : await api.createExercise(body);
      await reloadExercises();
      toast("Упражнение сохранено");
      go(`/exercise/${saved.id}`);
    } catch (e) {
      toast((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="screen">
      <Header title={existing ? "Моё упражнение" : "Новое упражнение"} onBack={() => back("/exercises")} />

      <label className="field"><span>Название</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Например, «Мостик на фитболе»" />
      </label>

      <div className="field"><span>Фото или картинка (до 2 — будут сменяться как анимация)</span>
        <div className="photos">
          {images.map((src, i) => (
            <div key={src} className="photo">
              <img src={src} alt="" />
              <button className="icon-btn" onClick={() => setImages(images.filter((_, n) => n !== i))} aria-label="Убрать"><Icon name="x" size={16} /></button>
            </div>
          ))}
          {images.length < 2 && (
            <button className="photo add" onClick={() => file.current?.click()} disabled={busy}>
              <Icon name="camera" size={26} /><small>Добавить</small>
            </button>
          )}
        </div>
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => addPhoto(e.target.files?.[0])} />
      </div>

      <div className="field"><span>Как считать</span>
        <div className="segmented">
          <button className={mode === "reps" ? "on" : ""} onClick={() => { setMode("reps"); setDef(12); }}>Повторы</button>
          <button className={mode === "time" ? "on" : ""} onClick={() => { setMode("time"); setDef(30); }}>Время</button>
        </div>
      </div>
      <Stepper label={mode === "reps" ? "Повторов по умолчанию" : "Секунд по умолчанию"} value={def} step={mode === "reps" ? 1 : 5} min={1} max={600} onChange={setDef} />

      <div className="field"><span>Тип</span>
        <div className="chips">
          {(["strength", "core", "cardio", "mobility"] as Category[]).map((c) => (
            <Chip key={c} on={category === c} onClick={() => setCategory(c)}>{{ strength: "Сила", core: "Пресс", cardio: "Кардио", mobility: "Растяжка" }[c]}</Chip>
          ))}
        </div>
      </div>
      <div className="field"><span>Мышцы</span>
        <div className="chips">
          {(Object.keys(MUSCLES) as Muscle[]).map((m) => <Chip key={m} on={muscles.includes(m)} onClick={() => setMuscles(toggle(muscles, m))}>{MUSCLES[m]}</Chip>)}
        </div>
      </div>
      <div className="field"><span>Инвентарь</span>
        <div className="chips">
          {(Object.keys(EQUIPMENT) as Equipment[]).map((e) => <Chip key={e} on={equipment.includes(e)} onClick={() => setEquipment(toggle(equipment, e))}>{EQUIPMENT[e]}</Chip>)}
        </div>
      </div>
      <label className="toggle"><input type="checkbox" checked={unilateral} onChange={(e) => setUnilateral(e.target.checked)} /> На каждую сторону отдельно</label>
      <label className="field"><span>Техника — каждый шаг с новой строки</span>
        <textarea className="input" rows={4} value={steps} onChange={(e) => setSteps(e.target.value)} placeholder={"Лягте на спину…\nПоднимите таз…"} />
      </label>

      <div className="bottom-bar">
        <button className="btn primary big" disabled={busy || !name.trim()} onClick={save}>Сохранить</button>
      </div>
    </div>
  );
}

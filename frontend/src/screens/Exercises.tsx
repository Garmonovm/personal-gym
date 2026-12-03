import { useMemo, useState } from "react";
import { EQUIPMENT, MUSCLES } from "../lib/dict";
import { back, go, useStore } from "../lib/store";
import type { Equipment, Muscle } from "../lib/types";
import { Chip, Header, Icon, Media } from "../components/ui";
import { newItem, readDraft, writeDraft } from "./WorkoutEditor";

type EquipFilter = "all" | "none" | Equipment;

export function Exercises({ pickFor }: { pickFor?: string }) {
  const { exercises, profile } = useStore();
  const [query, setQuery] = useState("");
  const [equip, setEquip] = useState<EquipFilter>("all");
  const [muscle, setMuscle] = useState<Muscle | "all">("all");
  const [picked, setPicked] = useState<string[]>([]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(exercises)
      .filter((e) => !q || e.name.toLowerCase().includes(q))
      .filter((e) => equip === "all" || (equip === "none" ? e.equipment.length === 0 : e.equipment.includes(equip) || e.optional.includes(equip)))
      .filter((e) => muscle === "all" || e.muscles.includes(muscle))
      .sort((a, b) => Number(!!b.custom) - Number(!!a.custom) || a.name.localeCompare(b.name, "ru"));
  }, [exercises, query, equip, muscle]);

  const addPicked = () => {
    const draft = readDraft(pickFor!) ?? { id: pickFor!, name: "", items: [] };
    draft.items.push(...picked.map((id) => newItem(id, exercises[id], profile.settings?.restSec ?? 45)));
    writeDraft(draft);
    back(`/workout/${pickFor}`);
  };

  return (
    <div className="screen">
      <Header title={pickFor ? "Добавить упражнения" : "Упражнения"} onBack={pickFor ? true : undefined}
        right={!pickFor && <button className="icon-btn" onClick={() => go("/my-exercise/new")} aria-label="Своё упражнение"><Icon name="plus" /></button>} />

      <input className="input search" type="search" placeholder="Поиск" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="chips scroll">
        {(["all", "none", "dumbbells", "ankle_weights", "bands", "kettlebell", "jump_rope", "chair"] as EquipFilter[]).map((e) => (
          <Chip key={e} on={equip === e} onClick={() => setEquip(e)}>{e === "all" ? "Всё" : e === "none" ? "Без инвентаря" : EQUIPMENT[e]}</Chip>
        ))}
      </div>
      <div className="chips scroll">
        <Chip on={muscle === "all"} onClick={() => setMuscle("all")}>Все мышцы</Chip>
        {(Object.keys(MUSCLES) as Muscle[]).map((m) => (
          <Chip key={m} on={muscle === m} onClick={() => setMuscle(m)}>{MUSCLES[m]}</Chip>
        ))}
      </div>

      {!pickFor && (
        <button className="note add-own" onClick={() => go("/my-exercise/new")}>
          <Icon name="camera" /> <span><b>Своё упражнение</b><small>Название, описание и фото — появится в базе и в тренировках</small></span>
        </button>
      )}

      <div className="ex-grid">
        {list.map((e) => {
          const on = picked.includes(e.id);
          return (
            <button key={e.id} className={`ex-card ${on ? "on" : ""}`}
              onClick={() => (pickFor ? setPicked(on ? picked.filter((x) => x !== e.id) : [...picked, e.id]) : go(`/exercise/${e.id}`))}>
              <Media ex={e} />
              <b>{e.name}</b>
              <small>{e.custom ? "Моё · " : ""}{e.muscles.slice(0, 2).map((m) => MUSCLES[m]).join(", ")}</small>
              {pickFor && <span className="pick-tick">{on && <Icon name="check" size={16} stroke={3} />}</span>}
            </button>
          );
        })}
      </div>
      {list.length === 0 && <div className="empty"><p>Ничего не нашлось. Можно добавить своё упражнение или попросить в окне пожеланий.</p></div>}

      {pickFor && (
        <div className="bottom-bar">
          <button className="btn primary big" disabled={!picked.length} onClick={addPicked}>Добавить{picked.length ? ` (${picked.length})` : ""}</button>
        </div>
      )}
    </div>
  );
}

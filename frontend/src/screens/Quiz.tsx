import { useState } from "react";
import { api } from "../lib/api";
import { DAY_SHORT, DAYS } from "../lib/dict";
import { back, go, useStore } from "../lib/store";
import type { Equipment, Quiz as QuizT, Workout } from "../lib/types";
import { Header, Icon, Stepper } from "../components/ui";

type Opt = { id: string; label: string; hint?: string; emoji?: string };

const GOALS: Opt[] = [
  { id: "lose_weight", label: "Похудеть", hint: "Больше движения, короткий отдых, кардио в конце", emoji: "🔥" },
  { id: "tone", label: "Подтянуть тело", hint: "Упругие мышцы и красивый силуэт", emoji: "✨" },
  { id: "strength", label: "Стать сильнее", hint: "Меньше повторов, больше вес", emoji: "💪" },
  { id: "endurance", label: "Выносливость", hint: "Много повторов в хорошем темпе", emoji: "⚡" },
  { id: "mobility", label: "Здоровье и гибкость", hint: "Мягкие тренировки, спина и осанка", emoji: "🌿" },
];
const LEVELS: Opt[] = [
  { id: "1", label: "Новичок", hint: "Только начинаю или долгий перерыв" },
  { id: "2", label: "Занимаюсь иногда", hint: "Пару раз в неделю, базу знаю" },
  { id: "3", label: "Тренируюсь регулярно", hint: "Хочу нагрузку посерьёзнее" },
];
const EQUIP: Opt[] = [
  { id: "none", label: "Только коврик", emoji: "🧘" },
  { id: "dumbbells", label: "Гантели", emoji: "🏋️" },
  { id: "ankle_weights", label: "Утяжелители на ноги", emoji: "🦵" },
  { id: "bands", label: "Фитнес-резинки", emoji: "🎀" },
  { id: "kettlebell", label: "Гиря", emoji: "🔔" },
  { id: "jump_rope", label: "Скакалка", emoji: "🪢" },
  { id: "chair", label: "Устойчивый стул", emoji: "🪑" },
];
const FOCUS: Opt[] = [
  { id: "glutes", label: "Ягодицы и ноги" },
  { id: "core", label: "Пресс и талия" },
  { id: "arms_back", label: "Руки и спина" },
  { id: "balanced", label: "Всё тело равномерно" },
];
const LIMITS: Opt[] = [
  { id: "knees", label: "Берегу колени" },
  { id: "back", label: "Берегу спину" },
  { id: "no_jumps", label: "Без прыжков", hint: "Соседи снизу скажут спасибо" },
  { id: "none", label: "Нет ограничений" },
];

const DEFAULT: QuizT = { goal: "", level: 1, equipment: [], weights: {}, daysPerWeek: 3, minutes: 30, focus: [], limits: [] };

export function Quiz() {
  const { profile, setProfile } = useStore();
  const [q, setQ] = useState<QuizT>({ ...DEFAULT, ...(profile.quiz ?? {}), weights: profile.quiz?.weights ?? {} });
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ workouts: Workout[]; days: Record<string, string | null> } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const hasWeights = q.equipment.some((e) => e === "dumbbells" || e === "ankle_weights" || e === "kettlebell");
  const steps = ["goal", "level", "equipment", ...(hasWeights ? ["weights"] : []), "days", "minutes", "focus", "limits"];
  const cur = steps[step];
  const set = (patch: Partial<QuizT>) => setQ((x) => ({ ...x, ...patch }));
  const toggle = (list: string[], id: string, exclusive = "none") =>
    id === exclusive ? [] : list.includes(id) ? list.filter((x) => x !== id) : [...list.filter((x) => x !== exclusive), id];

  const canNext = cur !== "goal" || !!q.goal;
  const next = () => (step < steps.length - 1 ? setStep(step + 1) : submit());
  const prev = () => (step ? setStep(step - 1) : back("/start"));

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const started = Date.now();
      const res = await api.generate({ ...q, focus: q.focus.filter((f) => f !== "balanced") });
      await new Promise((r) => setTimeout(r, Math.max(0, 1400 - (Date.now() - started)))); // let the animation breathe
      setProfile(await api.me());
      setResult({ workouts: res.workouts, days: res.week.days });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (busy)
    return (
      <div className="screen center">
        <div className="building"><span /><span /><span /></div>
        <h2>Собираем ваш план…</h2>
        <p className="muted">Подбираем упражнения под инвентарь и цель</p>
      </div>
    );

  if (result)
    return (
      <div className="screen">
        <Header title="Ваш план готов" />
        <p className="lead">{result.workouts.length} тренировки в неделю. Любое упражнение, подходы и вес можно поменять в разделе «План».</p>
        <div className="week-summary">
          {DAYS.map((d) => {
            const w = result.workouts.find((x) => x.id === result.days[d]);
            return (
              <div key={d} className={`week-row ${w ? "" : "rest"}`}>
                <span className="day">{DAY_SHORT[d]}</span>
                <span>{w ? `${w.name} · ${w.items.length} упр.` : "Отдых"}</span>
              </div>
            );
          })}
        </div>
        <button className="btn primary big" onClick={() => go("/today")}>Поехали!</button>
      </div>
    );

  const Choice = ({ opts, value, onPick, multi }: { opts: Opt[]; value: string[]; onPick: (id: string) => void; multi?: boolean }) => (
    <div className="options">
      {opts.map((o) => (
        <button key={o.id} className={`option ${value.includes(o.id) ? "on" : ""}`} onClick={() => onPick(o.id)}>
          {o.emoji && <span className="emoji">{o.emoji}</span>}
          <span className="option-text"><b>{o.label}</b>{o.hint && <small>{o.hint}</small>}</span>
          <span className={`tick ${multi ? "square" : ""}`}>{value.includes(o.id) && <Icon name="check" size={16} stroke={3} />}</span>
        </button>
      ))}
    </div>
  );

  const titles: Record<string, [string, string?]> = {
    goal: ["Какая главная цель?"],
    level: ["Какой у вас опыт?"],
    equipment: ["Что есть дома для тренировок?", "Можно выбрать несколько"],
    weights: ["Какой вес у снарядов?", "Если гантели разные — укажите самые ходовые. Потом можно менять в каждом упражнении."],
    days: ["Сколько дней в неделю тренироваться?"],
    minutes: ["Сколько времени на одну тренировку?"],
    focus: ["На что сделать акцент?", "Необязательно, можно несколько"],
    limits: ["Есть ограничения?", "Уберём упражнения, которые могут навредить"],
  };

  return (
    <div className="screen quiz">
      <header className="header">
        <button className="icon-btn" onClick={prev} aria-label="Назад"><Icon name="back" /></button>
        <div className="progress"><span style={{ width: `${((step + 1) / steps.length) * 100}%` }} /></div>
        <span className="muted small">{step + 1}/{steps.length}</span>
      </header>
      <h2 className="q-title">{titles[cur][0]}</h2>
      {titles[cur][1] && <p className="muted">{titles[cur][1]}</p>}

      {cur === "goal" && <Choice opts={GOALS} value={[q.goal]} onPick={(id) => set({ goal: id })} />}
      {cur === "level" && <Choice opts={LEVELS} value={[String(q.level)]} onPick={(id) => set({ level: Number(id) })} />}
      {cur === "equipment" && (
        <Choice multi opts={EQUIP} value={q.equipment.length ? q.equipment : ["none"]} onPick={(id) => set({ equipment: toggle(q.equipment, id) as Equipment[] })} />
      )}
      {cur === "weights" && (
        <div className="card stack">
          {q.equipment.includes("dumbbells") && (
            <Stepper label="Гантель, кг" value={q.weights.dumbbells ?? 3} step={0.5} min={0.5} max={40} decimals onChange={(v) => set({ weights: { ...q.weights, dumbbells: v } })} />
          )}
          {q.equipment.includes("ankle_weights") && (
            <Stepper label="Утяжелитель, кг" value={q.weights.ankle_weights ?? 1} step={0.5} min={0.5} max={10} decimals onChange={(v) => set({ weights: { ...q.weights, ankle_weights: v } })} />
          )}
          {q.equipment.includes("kettlebell") && (
            <Stepper label="Гиря, кг" value={q.weights.kettlebell ?? 8} step={2} min={2} max={40} onChange={(v) => set({ weights: { ...q.weights, kettlebell: v } })} />
          )}
        </div>
      )}
      {cur === "days" && (
        <div className="big-picks">
          {[2, 3, 4, 5, 6].map((n) => (
            <button key={n} className={`big-pick ${q.daysPerWeek === n ? "on" : ""}`} onClick={() => set({ daysPerWeek: n })}>{n}</button>
          ))}
        </div>
      )}
      {cur === "minutes" && (
        <div className="big-picks">
          {[20, 30, 45].map((n) => (
            <button key={n} className={`big-pick wide ${q.minutes === n ? "on" : ""}`} onClick={() => set({ minutes: n })}>{n}<small>мин</small></button>
          ))}
        </div>
      )}
      {cur === "focus" && <Choice multi opts={FOCUS} value={q.focus.length ? q.focus : ["balanced"]} onPick={(id) => set({ focus: toggle(q.focus, id, "balanced") })} />}
      {cur === "limits" && <Choice multi opts={LIMITS} value={q.limits.length ? q.limits : ["none"]} onPick={(id) => set({ limits: toggle(q.limits, id) })} />}

      {error && <div className="note warn">{error}</div>}
      <div className="bottom-bar">
        <button className="btn primary big" disabled={!canNext} onClick={next}>
          {step === steps.length - 1 ? "Собрать план" : "Дальше"}
        </button>
      </div>
    </div>
  );
}

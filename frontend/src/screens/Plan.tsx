import { useState } from "react";
import { api } from "../lib/api";
import { DAY_LONG, DAYS } from "../lib/dict";
import { go, useStore } from "../lib/store";
import type { Day } from "../lib/types";
import { Header, Icon, Loading, Sheet, useAsync } from "../components/ui";
import { estimateMinutes } from "./Today";

export function Plan() {
  const { exercises, toast } = useStore();
  const week = useAsync(() => api.week(), []);
  const workouts = useAsync(() => api.workouts(), []);
  const [pickDay, setPickDay] = useState<Day | null>(null);

  if (!week.data || !workouts.data) return <Loading error={week.error || workouts.error} />;
  const byId = Object.fromEntries(workouts.data.map((w) => [w.id, w]));

  const assign = async (day: Day, id: string | null) => {
    setPickDay(null);
    await api.setWeek({ ...week.data!.days, [day]: id });
    week.reload();
  };

  return (
    <div className="screen">
      <Header title="План" right={<button className="icon-btn" onClick={() => go("/workout/new")} aria-label="Новая тренировка"><Icon name="plus" /></button>} />

      <h2 className="section">Неделя</h2>
      <div className="list">
        {DAYS.map((d) => {
          const w = byId[week.data!.days[d] ?? ""];
          return (
            <button key={d} className={`row ${w ? "" : "rest"}`} onClick={() => setPickDay(d)}>
              <span className="row-text"><small>{DAY_LONG[d]}</small><b>{w ? w.name : "Отдых"}</b></span>
              <Icon name="chevron" size={18} />
            </button>
          );
        })}
      </div>

      <h2 className="section">Тренировки</h2>
      {workouts.data.length === 0 && (
        <div className="empty">
          <p>Пока нет тренировок. Создайте свою из базы упражнений или соберите план по опросу.</p>
        </div>
      )}
      <div className="list">
        {workouts.data.map((w) => (
          <div key={w.id} className="row">
            <button className="row-text" onClick={() => go(`/workout/${w.id}`)}>
              <b>{w.name}</b>
              <small>{w.items.length} упр. · ~{estimateMinutes(w, exercises)} мин{w.source === "auto" ? " · по опросу" : ""}</small>
            </button>
            <button className="icon-btn" onClick={() => go(`/workout/${w.id}`)} aria-label="Изменить"><Icon name="edit" size={18} /></button>
            <button className="icon-btn accent" onClick={() => go(`/play/${w.id}`)} aria-label="Начать"><Icon name="play" size={18} /></button>
          </div>
        ))}
      </div>

      <div className="stack gap">
        <button className="btn" onClick={() => go("/workout/new")}><Icon name="plus" /> Новая тренировка</button>
        <button className="btn ghost" onClick={() => go("/quiz")}><Icon name="spark" /> Собрать план по опросу</button>
      </div>

      <Sheet open={!!pickDay} onClose={() => setPickDay(null)} title={pickDay ? DAY_LONG[pickDay] : ""}>
        <div className="list">
          <button className="row" onClick={() => assign(pickDay!, null)}><span className="row-text"><b>Отдых</b></span></button>
          {workouts.data.map((w) => (
            <button key={w.id} className="row" onClick={() => { assign(pickDay!, w.id); toast("План обновлён"); }}>
              <span className="row-text"><b>{w.name}</b><small>{w.items.length} упр.</small></span>
              {week.data!.days[pickDay!] === w.id && <Icon name="check" />}
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  );
}

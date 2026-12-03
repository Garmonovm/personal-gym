import { api } from "../lib/api";
import { fmtDuration, localDate, plural } from "../lib/dict";
import { go } from "../lib/store";
import type { Session } from "../lib/types";
import { Confetti, useAsync } from "../components/ui";

const CHEERS = ["Молодец!", "Ты супер!", "Так держать!", "Огонь!", "Красота!"];

export function Done() {
  const session: Session | null = JSON.parse(sessionStorage.getItem("gym.lastSession") || "null");
  const today = useAsync(() => api.today(localDate()), []);
  const cheer = CHEERS[new Date().getDate() % CHEERS.length];
  const exercisesDone = session?.items.length ?? 0;

  return (
    <div className="screen center done">
      <Confetti />
      <div className="medal">🏆</div>
      <h1 className="display">{cheer}</h1>
      <p className="lead">Тренировка «{session?.workoutName}» завершена</p>
      {session && (
        <div className="stats big">
          <div><b>{fmtDuration(session.durationSec)}</b><span>время</span></div>
          <div><b>{exercisesDone}</b><span>{plural(exercisesDone, "упражнение", "упражнения", "упражнений")}</span></div>
          <div><b>{session.totals.sets}</b><span>{plural(session.totals.sets, "подход", "подхода", "подходов")}</span></div>
          {session.totals.volumeKg > 0 && <div><b>{session.totals.volumeKg} кг</b><span>поднято за тренировку</span></div>}
        </div>
      )}
      {today.data && (
        <p className="muted">
          На этой неделе: {today.data.stats.thisWeek} из {today.data.stats.plannedThisWeek || today.data.stats.thisWeek}
          {today.data.stats.streakWeeks > 1 && ` · ${today.data.stats.streakWeeks} недели подряд`}
        </p>
      )}
      <div className="bottom-bar">
        <button className="btn primary big" onClick={() => go("/today")}>На главную</button>
      </div>
    </div>
  );
}

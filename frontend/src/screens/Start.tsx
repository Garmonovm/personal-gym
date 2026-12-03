import { api } from "../lib/api";
import { go, useStore } from "../lib/store";
import { Icon } from "../components/ui";

export function Logo({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" aria-hidden>
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FF9A8B" />
          <stop offset="1" stopColor="#FF6F61" />
        </linearGradient>
      </defs>
      <rect width="96" height="96" rx="28" fill="url(#lg)" />
      <g stroke="#fff" strokeWidth="7" strokeLinecap="round">
        <path d="M30 34v28M20 41v14M66 34v28M76 41v14M30 48h36" />
      </g>
      <circle cx="74" cy="22" r="7" fill="#FFE3DE" />
    </svg>
  );
}

export function Start() {
  const { profile, setProfile } = useStore();
  const name = profile.name?.split(" ")[0];

  const custom = async () => {
    setProfile(await api.updateMe({ onboarded: true, planMode: "custom" }));
    go("/plan");
  };

  return (
    <div className="screen start">
      <div className="start-hero">
        <Logo size={72} />
        <h1 className="display">{name ? `Привет, ${name}!` : "Привет!"}</h1>
        <p className="lead">Как будем строить тренировки? Выбор не окончательный — всё можно поменять в любой момент.</p>
      </div>

      <button className="choice auto" onClick={() => go("/quiz")}>
        <span className="choice-icon"><Icon name="spark" size={28} /></span>
        <span className="choice-text">
          <b>Автоматический план</b>
          <span>Ответьте на несколько вопросов — цель, инвентарь дома, сколько времени есть. Соберём план на неделю, как в популярных фитнес-приложениях.</span>
        </span>
        <Icon name="chevron" />
      </button>

      <button className="choice" onClick={custom}>
        <span className="choice-icon"><Icon name="edit" size={26} /></span>
        <span className="choice-text">
          <b>Свой план</b>
          <span>Соберите тренировки сами из базы упражнений, добавьте свои и расставьте по дням недели.</span>
        </span>
        <Icon name="chevron" />
      </button>
    </div>
  );
}

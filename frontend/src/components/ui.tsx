import { useEffect, useRef, useState, type ReactNode } from "react";
import { back } from "../lib/store";
import type { Exercise } from "../lib/types";

const PATHS: Record<string, string> = {
  home: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  dumbbell: "M6 8v8M3 10v4M18 8v8M21 10v4M6 12h12",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1.5-4 4.5-6 8-6s6.5 2 8 6",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  check: "M5 12.5l4.5 4.5L19 7.5",
  x: "M6 6l12 12M18 6L6 18",
  back: "M15 5l-7 7 7 7",
  chevron: "M9 6l6 6-6 6",
  play: "M8 5.5v13l11-6.5z",
  camera: "M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  trash: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13",
  edit: "M4 20h4L19 9l-4-4L4 16zM14 6l4 4",
  up: "M12 19V5M6 11l6-6 6 6",
  down: "M12 5v14M6 13l6 6 6-6",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  flame: "M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.5 2-5 1 1.5 2 2 3 2-1-3 0-5 0-7z",
  spark: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z",
  heart: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z",
  skip: "M6 6l8 6-8 6zM17 6v12",
  mail: "M4 6h16v12H4zM4 7l8 6 8-6",
  share: "M12 3v12M8 7l4-4 4 4M5 12v8h14v-8",
  refresh: "M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6",
};

export function Icon({ name, size = 22, stroke = 2 }: { name: keyof typeof PATHS | string; size?: number; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={PATHS[name] ?? ""} />
    </svg>
  );
}

const TINTS = ["var(--pink)", "var(--lilac)", "var(--mint)", "var(--peach)"];

/** Two frames alternate like a GIF; without frames a soft animated placeholder is shown. */
export function Media({ ex, big = false }: { ex: Exercise | undefined; big?: boolean }) {
  if (!ex) return <div className={`media ${big ? "big" : ""}`} />;
  const tint = TINTS[ex.id.length % TINTS.length];
  if (ex.images.length >= 2)
    return (
      <div className={`media ${big ? "big" : ""}`} style={{ background: tint }}>
        <img src={ex.images[0]} alt="" loading="lazy" />
        <img src={ex.images[1]} alt="" loading="lazy" className="frame2" />
      </div>
    );
  if (ex.images.length === 1)
    return (
      <div className={`media ${big ? "big" : ""}`} style={{ background: tint }}>
        <img src={ex.images[0]} alt="" loading="lazy" className="breathe" />
      </div>
    );
  return (
    <div className={`media placeholder ${big ? "big" : ""}`} style={{ background: tint }}>
      <span className="pulse">
        <Icon name={ex.category === "cardio" ? "flame" : ex.category === "mobility" ? "heart" : ex.category === "core" ? "spark" : "dumbbell"} size={big ? 64 : 30} stroke={1.6} />
      </span>
    </div>
  );
}

export function Header({ title, onBack, right }: { title: string; onBack?: (() => void) | true; right?: ReactNode }) {
  return (
    <header className="header">
      {onBack ? (
        <button className="icon-btn" onClick={onBack === true ? () => back() : onBack} aria-label="Назад">
          <Icon name="back" />
        </button>
      ) : (
        <span />
      )}
      <h1>{title}</h1>
      <div className="header-right">{right}</div>
    </header>
  );
}

export function Stepper({ label, value, step = 1, min = 0, max = 999, unit, onChange, decimals = false }: {
  label: string; value: number; step?: number; min?: number; max?: number; unit?: string; onChange: (v: number) => void; decimals?: boolean;
}) {
  const set = (v: number) => onChange(Math.min(max, Math.max(min, decimals ? Math.round(v * 10) / 10 : Math.round(v))));
  return (
    <div className="stepper">
      <span className="stepper-label">{label}</span>
      <div className="stepper-row">
        <button className="round" onClick={() => set(value - step)} aria-label="Меньше"><Icon name="minus" /></button>
        <span className="stepper-value">{value}{unit && <small> {unit}</small>}</span>
        <button className="round" onClick={() => set(value + step)} aria-label="Больше"><Icon name="plus" /></button>
      </div>
    </div>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  if (!open) return null;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog">
        <div className="sheet-handle" />
        {title && <h2 className="sheet-title">{title}</h2>}
        {children}
      </div>
    </div>
  );
}

export function Chip({ on, onClick, children }: { on?: boolean; onClick?: () => void; children: ReactNode }) {
  return (
    <button className={`chip ${on ? "on" : ""}`} onClick={onClick}>
      {children}
    </button>
  );
}

export function TabBar({ active }: { active: string }) {
  const tabs = [
    ["today", "home", "Сегодня"],
    ["plan", "calendar", "План"],
    ["exercises", "dumbbell", "Упражнения"],
    ["profile", "user", "Профиль"],
  ];
  return (
    <nav className="tabbar">
      {tabs.map(([id, icon, label]) => (
        <a key={id} href={`#/${id}`} className={active === id ? "on" : ""}>
          <Icon name={icon} />
          <span>{label}</span>
        </a>
      ))}
    </nav>
  );
}

export function Confetti() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext("2d")!;
    const dpr = devicePixelRatio || 1;
    c.width = innerWidth * dpr;
    c.height = innerHeight * dpr;
    ctx.scale(dpr, dpr);
    const colors = ["#FF6F61", "#FFB4A8", "#B9A7FF", "#7ED3B2", "#FFD166"];
    const bits = Array.from({ length: 140 }, () => ({
      x: innerWidth / 2 + (Math.random() - 0.5) * 80, y: innerHeight * 0.35,
      vx: (Math.random() - 0.5) * 12, vy: -Math.random() * 14 - 4,
      r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
      w: 6 + Math.random() * 6, h: 4 + Math.random() * 4, c: colors[Math.floor(Math.random() * colors.length)],
    }));
    let frame = 0, raf = 0;
    const tick = () => {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      for (const b of bits) {
        b.vy += 0.32; b.vx *= 0.99; b.x += b.vx; b.y += b.vy; b.r += b.vr;
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.fillStyle = b.c;
        ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); ctx.restore();
      }
      if (++frame < 220) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="confetti" />;
}

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []): { data: T | null; error: string | null; reload: () => void } {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    setError(null);
    fn().then((d) => alive && setData(d)).catch((e) => alive && setError(e.message || "Ошибка"));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  return { data, error, reload: () => setN((x) => x + 1) };
}

export function Loading({ error }: { error?: string | null }) {
  return <div className="loading">{error ? <p className="muted">{error}</p> : <div className="spinner" />}</div>;
}

export function itemLabel(it: { sets: number; reps: number | null; seconds: number | null; weightKg: number | null }, ex?: Exercise): string {
  const main = it.seconds ? `${it.sets} × ${it.seconds} с` : `${it.sets} × ${it.reps}${ex?.unilateral ? " на сторону" : ""}`;
  return it.weightKg ? `${main} · ${it.weightKg} кг` : main;
}

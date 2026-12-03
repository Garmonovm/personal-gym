import { api } from "../lib/api";
import { currentUser, logout } from "../lib/auth";
import { go, useStore } from "../lib/store";
import { Header, Icon, Stepper } from "../components/ui";

export function Profile() {
  const { profile, setProfile, toast } = useStore();
  const me = currentUser();
  const rest = profile.settings?.restSec ?? 45;

  const setRest = async (v: number) => {
    setProfile({ ...profile, settings: { ...profile.settings, restSec: v } });
    await api.updateMe({ settings: { ...profile.settings, restSec: v } }).catch((e) => toast(e.message));
  };

  return (
    <div className="screen">
      <Header title="Профиль" />
      <div className="profile-card">
        {me?.picture ? <img src={me.picture} alt="" className="avatar" referrerPolicy="no-referrer" /> : <div className="avatar">{(profile.name || me?.name || "?")[0]}</div>}
        <div>
          <b>{profile.name || me?.name}</b>
          <small className="muted">{profile.email || me?.email}</small>
        </div>
      </div>

      <button className="note wish-cta" onClick={() => go("/wish")}>
        <Icon name="mail" />
        <span><b>Окно пожеланий</b><small>Напишите, что добавить или изменить. Можно приложить фото упражнений.</small></span>
        <Icon name="chevron" />
      </button>

      <div className="list">
        <button className="row" onClick={() => go("/history")}><span className="row-text"><b>История тренировок</b></span><Icon name="chevron" size={18} /></button>
        <button className="row" onClick={() => go("/quiz")}><span className="row-text"><b>Собрать план по опросу заново</b><small>Тренировки по опросу заменятся, свои останутся</small></span><Icon name="chevron" size={18} /></button>
        <button className="row" onClick={() => go("/my-exercise/new")}><span className="row-text"><b>Добавить своё упражнение</b></span><Icon name="chevron" size={18} /></button>
      </div>

      <h2 className="section">Настройки</h2>
      <div className="card">
        <Stepper label="Отдых по умолчанию для новых упражнений" unit="с" value={rest} step={5} min={0} max={300} onChange={setRest} />
      </div>

      <button className="btn ghost danger" onClick={logout}>Выйти</button>
    </div>
  );
}

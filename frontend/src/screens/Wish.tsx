import { useRef, useState } from "react";
import { api, shrinkImage } from "../lib/api";
import { useStore } from "../lib/store";
import { Header, Icon } from "../components/ui";

const MAX_PHOTOS = 5;

export function Wish() {
  const { toast } = useStore();
  const [text, setText] = useState("");
  const [photos, setPhotos] = useState<{ key: string; preview: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const addPhotos = async (files: FileList | null) => {
    if (!files) return;
    setBusy(true);
    try {
      for (const f of Array.from(files).slice(0, MAX_PHOTOS - photos.length)) {
        const blob = await shrinkImage(f);
        const up = await api.upload("wish", blob);
        setPhotos((p) => [...p, { key: up.key, preview: URL.createObjectURL(blob) }]);
      }
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
      if (file.current) file.current.value = "";
    }
  };

  const send = async () => {
    setBusy(true);
    try {
      await api.wish(text, photos.map((p) => p.key));
      setSent(true);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (sent)
    return (
      <div className="screen center">
        <div className="medal">💌</div>
        <h1 className="display small">Пожелание отправлено!</h1>
        <p className="lead">Спасибо! Изменения обычно появляются в приложении в течение пары дней.</p>
        <button className="btn primary big" onClick={() => { setSent(false); setText(""); setPhotos([]); }}>Написать ещё</button>
      </div>
    );

  return (
    <div className="screen">
      <Header title="Окно пожеланий" onBack />
      <p className="lead">Чего не хватает? Новое упражнение, другая программа, кнопка, цвет — напишите своими словами.</p>

      <textarea className="input wish-text" rows={6} value={text} onChange={(e) => setText(e.target.value)} maxLength={4000}
        placeholder="Например: добавь упражнение «мостик на одной ноге с резинкой» и сделай отдых по умолчанию 30 секунд" />

      <div className="photo-hint">
        <Icon name="camera" size={28} />
        <div>
          <b>Можно прикрепить картинки упражнений</b>
          <small>Фото, скриншот из другого приложения или из Instagram — так проще понять, какое упражнение добавить. До {MAX_PHOTOS} штук.</small>
        </div>
      </div>

      <div className="photos">
        {photos.map((p, i) => (
          <div key={p.key} className="photo">
            <img src={p.preview} alt="" />
            <button className="icon-btn" onClick={() => setPhotos(photos.filter((_, n) => n !== i))} aria-label="Убрать"><Icon name="x" size={16} /></button>
          </div>
        ))}
        {photos.length < MAX_PHOTOS && (
          <button className="photo add" onClick={() => file.current?.click()} disabled={busy}>
            <Icon name="plus" size={26} /><small>Фото</small>
          </button>
        )}
      </div>
      <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => addPhotos(e.target.files)} />

      <div className="bottom-bar">
        <button className="btn primary big" disabled={busy || (!text.trim() && !photos.length)} onClick={send}>
          {busy ? "Секунду…" : "Отправить"}
        </button>
      </div>
    </div>
  );
}

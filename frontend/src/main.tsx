import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { loadConfig } from "./lib/config";
import { completeLogin, getToken, type AuthResult } from "./lib/auth";
import { api } from "./lib/api";
import { StoreProvider } from "./lib/store";
import type { Profile } from "./lib/types";
import { App } from "./App";
import { Login } from "./screens/Login";

function Boot() {
  const [state, setState] = useState<{ profile?: Profile; login?: AuthResult | null; error?: string }>({});

  useEffect(() => {
    (async () => {
      await loadConfig();
      const result = await completeLogin();
      if (!(await getToken())) return setState({ login: result });
      try {
        setState({ profile: await api.me() });
      } catch (e) {
        setState({ error: (e as Error).message, login: { ok: false, error: (e as { status?: number }).status === 403 ? "invite" : "failed" } });
      }
    })();
  }, []);

  if (state.profile)
    return (
      <StoreProvider profile={state.profile}>
        <App />
      </StoreProvider>
    );
  if ("login" in state) return <Login result={state.login ?? null} />;
  return <div className="splash"><div className="spinner" /></div>;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Boot />
  </StrictMode>,
);

if ("serviceWorker" in navigator && location.hostname !== "localhost") {
  navigator.serviceWorker.register("/sw.js").catch(() => undefined);
}

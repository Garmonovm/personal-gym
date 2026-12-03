// Runtime config written by the deploy workflow from Terraform outputs (public/config.json).
// Missing file = local dev: no sign-in, API proxied to backend/devserver.py.
export interface Config {
  apiUrl: string;
  cognitoDomain?: string;
  clientId?: string;
  devAuth: boolean;
}

let cached: Config | null = null;

export async function loadConfig(): Promise<Config> {
  if (cached) return cached;
  try {
    const res = await fetch("/config.json", { cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    const c = await res.json();
    cached = { apiUrl: c.apiUrl, cognitoDomain: c.cognitoDomain, clientId: c.clientId, devAuth: false };
  } catch {
    cached = { apiUrl: "", devAuth: true };
  }
  return cached;
}

export function config(): Config {
  if (!cached) throw new Error("config not loaded");
  return cached;
}

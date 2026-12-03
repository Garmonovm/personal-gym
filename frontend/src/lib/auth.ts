// Cognito hosted UI + Google, authorization code flow with PKCE. No SDK needed.
import { config } from "./config";

const KEY = "gym.tokens";
const PKCE = "gym.pkce";

interface Tokens {
  idToken: string;
  refreshToken: string;
  expiresAt: number;
}

export interface Me {
  email: string;
  name: string;
  picture?: string;
}

const redirectUri = () => `${location.origin}/`;

function read(): Tokens | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "null");
  } catch {
    return null;
  }
}

function write(t: Tokens | null) {
  try {
    if (t) localStorage.setItem(KEY, JSON.stringify(t));
    else localStorage.removeItem(KEY);
  } catch {
    /* private mode */
  }
}

function b64url(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return btoa(String.fromCharCode(...arr)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decode(jwt: string): Record<string, unknown> {
  const part = jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part), (ch) => ch.charCodeAt(0))));
}

async function tokenRequest(params: Record<string, string>): Promise<Tokens> {
  const c = config();
  const res = await fetch(`${c.cognitoDomain}/oauth2/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: c.clientId!, ...params }),
  });
  if (!res.ok) throw new Error("token " + res.status);
  const j = await res.json();
  return { idToken: j.id_token, refreshToken: j.refresh_token ?? params.refresh_token, expiresAt: Date.now() + j.expires_in * 1000 };
}

export async function login(): Promise<void> {
  const c = config();
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
  const state = b64url(crypto.getRandomValues(new Uint8Array(16)));
  const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  sessionStorage.setItem(PKCE, JSON.stringify({ verifier, state }));
  const q = new URLSearchParams({
    response_type: "code",
    client_id: c.clientId!,
    redirect_uri: redirectUri(),
    identity_provider: "Google",
    scope: "openid email profile",
    code_challenge_method: "S256",
    code_challenge: challenge,
    state,
  });
  location.assign(`${c.cognitoDomain}/oauth2/authorize?${q}`);
}

export type AuthResult = { ok: true } | { ok: false; error?: "invite" | "failed" };

/** Call once on start: finishes a redirect from Cognito if there is one. */
export async function completeLogin(): Promise<AuthResult | null> {
  const url = new URL(location.href);
  const err = url.searchParams.get("error_description") || url.searchParams.get("error");
  const code = url.searchParams.get("code");
  if (!err && !code) return null;
  history.replaceState(null, "", "/");
  if (err) return { ok: false, error: /INVITE_ONLY/.test(err) ? "invite" : "failed" };
  const saved = JSON.parse(sessionStorage.getItem(PKCE) || "{}");
  sessionStorage.removeItem(PKCE);
  if (!saved.verifier || saved.state !== url.searchParams.get("state")) return { ok: false, error: "failed" };
  try {
    write(await tokenRequest({ grant_type: "authorization_code", code: code!, redirect_uri: redirectUri(), code_verifier: saved.verifier }));
    return { ok: true };
  } catch {
    return { ok: false, error: "failed" };
  }
}

export async function getToken(): Promise<string | null> {
  if (config().devAuth) return "dev";
  const t = read();
  if (!t) return null;
  if (t.expiresAt - 60_000 > Date.now()) return t.idToken;
  try {
    const fresh = await tokenRequest({ grant_type: "refresh_token", refresh_token: t.refreshToken });
    write(fresh);
    return fresh.idToken;
  } catch {
    write(null);
    return null;
  }
}

export function currentUser(): Me | null {
  if (config().devAuth) return { email: "dev@example.com", name: "Тест" };
  const t = read();
  if (!t) return null;
  const c = decode(t.idToken);
  return { email: String(c.email ?? ""), name: String(c.given_name ?? c.name ?? ""), picture: c.picture as string | undefined };
}

export function logout(): void {
  write(null);
  const c = config();
  if (c.devAuth) return location.reload();
  location.assign(`${c.cognitoDomain}/logout?${new URLSearchParams({ client_id: c.clientId!, logout_uri: redirectUri() })}`);
}

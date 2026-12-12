const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "https://vzpzvohochefsmkkkkda.supabase.co";
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_xBklysne1MEmJSzSeusE_w_00fAYDt0";
const STORAGE_KEY = "sgc-cin-data-auth-v1";

type SupabaseSession = {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  user: { id: string; email?: string };
};
export type SgcRole = "Gestor" | "Encarregado" | "Técnico" | "Consulta";
export type SgcIdentity = { email: string; fullName: string; role: SgcRole };

function persistSession(session: SupabaseSession) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}
function clearSession() {
  window.localStorage.removeItem(STORAGE_KEY);
}
function headers(accessToken?: string) {
  return {
    apikey: SUPABASE_KEY,
    "Content-Type": "application/json",
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
  };
}
async function readError(response: Response) {
  const body = await response.json().catch(() => ({})) as { msg?: string; message?: string; error_description?: string };
  const message = body.msg || body.message || body.error_description || "Não foi possível concluir a autenticação.";
  if (/invalid login credentials/i.test(message)) return "E-mail ou senha incorretos.";
  if (/email not confirmed/i.test(message)) return "O e-mail ainda não foi confirmado no Supabase.";
  return message;
}
async function refreshIfNeeded(session: SupabaseSession): Promise<SupabaseSession> {
  if (session.expires_at * 1000 - Date.now() > 60_000) return session;
  const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ refresh_token: session.refresh_token }),
  });
  if (!response.ok) throw new Error(await readError(response));
  const data = await response.json();
  const refreshed: SupabaseSession = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: data.expires_at || Math.floor(Date.now() / 1000) + data.expires_in,
    user: data.user,
  };
  persistSession(refreshed);
  return refreshed;
}
async function loadIdentity(session: SupabaseSession): Promise<SgcIdentity> {
  const userResponse = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: headers(session.access_token) });
  if (!userResponse.ok) throw new Error("Sua sessão expirou. Entre novamente.");
  const user = await userResponse.json();
  const profileResponse = await fetch(
    `${SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=email,full_name,role,active`,
    { headers: { ...headers(session.access_token), Accept: "application/json" } },
  );
  if (!profileResponse.ok) throw new Error("Não foi possível consultar seu perfil de acesso.");
  const profiles = await profileResponse.json();
  const profile = profiles[0] as { email?: string; full_name?: string | null; role?: string; active?: boolean } | undefined;
  if (!profile) throw new Error("Usuário autenticado, mas sem perfil cadastrado. Solicite ao gestor a regularização do acesso.");
  if (!profile.active) throw new Error("Acesso desativado. Procure o gestor do sistema.");
  const roles: Record<string, SgcRole> = {
    gestor: "Gestor",
    supervisor: "Encarregado",
    tecnico: "Técnico",
    operador: "Consulta",
  };
  if (!profile.role || !roles[profile.role]) throw new Error("Perfil de acesso inválido. Procure o gestor do sistema.");
  return {
    email: profile.email || user.email || "",
    fullName: profile.full_name || profile.email || user.email || "Usuário SGC",
    role: roles[profile.role],
  };
}
export async function signInSgc(email: string, password: string): Promise<SgcIdentity> {
  const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
  });
  if (!response.ok) throw new Error(await readError(response));
  const data = await response.json();
  const session: SupabaseSession = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: data.expires_at || Math.floor(Date.now() / 1000) + data.expires_in,
    user: data.user,
  };
  persistSession(session);
  try {
    return await loadIdentity(session);
  } catch (error) {
    clearSession();
    throw error;
  }
}
export async function restoreSgcSession(): Promise<SgcIdentity | null> {
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (!stored) return null;
  try {
    const session = await refreshIfNeeded(JSON.parse(stored) as SupabaseSession);
    persistSession(session);
    return await loadIdentity(session);
  } catch {
    clearSession();
    return null;
  }
}
export async function signOutSgc() {
  const stored = window.localStorage.getItem(STORAGE_KEY);
  clearSession();
  if (!stored) return;
  try {
    const session = JSON.parse(stored) as SupabaseSession;
    await fetch(`${SUPABASE_URL}/auth/v1/logout`, {
      method: "POST",
      headers: headers(session.access_token),
    });
  } catch {
    // A sessão local já foi encerrada; falhas de rede não impedem o logout local.
  }
}

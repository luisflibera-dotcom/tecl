import { z } from "zod";

const SUPABASE_URL =
  import.meta.env["VITE_SUPABASE_URL"] || "https://vzpzvohochefsmkkkkda.supabase.co";
const SUPABASE_KEY =
  import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
  "sb_publishable_xBklysne1MEmJSzSeusE_w_00fAYDt0";

export const SGC_SESSION_STORAGE_KEY = "sgc-cin-data-auth-v1";
const SESSION_PREFERENCE_KEY = "sgc-cin-session-preference-v1";
const REQUEST_TIMEOUT_MS = 15_000;

const sessionUserSchema = z.object({
  id: z.string().min(1),
  email: z.string().email().optional(),
});
const sessionSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  expires_at: z.number().finite().positive(),
  user: sessionUserSchema,
});
const tokenResponseSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1).optional(),
  expires_at: z.number().finite().positive().optional(),
  expires_in: z.number().finite().positive().optional(),
  user: sessionUserSchema,
});
const profileSchema = z.object({
  email: z.string().email().nullish(),
  full_name: z.string().nullish(),
  role: z.string().nullish(),
  active: z.boolean(),
});

type SupabaseSession = z.infer<typeof sessionSchema>;
type SessionStorageKind = "local" | "session";
type StoredSession = { session: SupabaseSession; storageKind: SessionStorageKind };
type AuthErrorKind = "credentials" | "session" | "network" | "profile" | "access" | "service";

export type SgcRole = "Gestor" | "Encarregado" | "Técnico" | "Consulta";
export type SgcIdentity = { email: string; fullName: string; role: SgcRole };

export class SgcAuthError extends Error {
  readonly kind: AuthErrorKind;

  constructor(message: string, kind: AuthErrorKind, options?: ErrorOptions) {
    super(message, options);
    this.name = "SgcAuthError";
    this.kind = kind;
  }
}

const roleMap: Record<string, SgcRole> = {
  gestor: "Gestor",
  supervisor: "Encarregado",
  tecnico: "Técnico",
  operador: "Consulta",
};

function storage(kind: SessionStorageKind): Storage {
  return kind === "local" ? window.localStorage : window.sessionStorage;
}

function persistSession(session: SupabaseSession, storageKind: SessionStorageKind) {
  const otherKind: SessionStorageKind = storageKind === "local" ? "session" : "local";
  storage(otherKind).removeItem(SGC_SESSION_STORAGE_KEY);
  storage(storageKind).setItem(SGC_SESSION_STORAGE_KEY, JSON.stringify(session));
  window.localStorage.setItem(SESSION_PREFERENCE_KEY, storageKind);
}

function clearSessions() {
  window.localStorage.removeItem(SGC_SESSION_STORAGE_KEY);
  window.sessionStorage.removeItem(SGC_SESSION_STORAGE_KEY);
}

export function shouldRememberSgcSession() {
  return window.localStorage.getItem(SESSION_PREFERENCE_KEY) !== "session";
}

function readStoredSession(): StoredSession | null {
  for (const storageKind of ["local", "session"] as const) {
    const raw = storage(storageKind).getItem(SGC_SESSION_STORAGE_KEY);
    if (!raw) continue;
    try {
      const parsed = sessionSchema.safeParse(JSON.parse(raw));
      if (parsed.success) return { session: parsed.data, storageKind };
    } catch {
      // Um valor inválido é removido abaixo; os demais armazenamentos ainda são verificados.
    }
    storage(storageKind).removeItem(SGC_SESSION_STORAGE_KEY);
  }
  return null;
}

function headers(accessToken?: string) {
  return {
    apikey: SUPABASE_KEY,
    "Content-Type": "application/json",
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
  };
}

async function fetchSupabase(path: string, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timeout = globalThis.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(`${SUPABASE_URL}${path}`, { ...init, signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted) {
      throw new SgcAuthError(
        "O serviço de autenticação demorou para responder. Verifique sua conexão e tente novamente.",
        "network",
      );
    }
    throw new SgcAuthError(
      "Não foi possível conectar ao serviço de autenticação. Verifique sua conexão e tente novamente.",
      "network",
      { cause: error },
    );
  } finally {
    globalThis.clearTimeout(timeout);
  }
}

async function readError(response: Response, fallback: string) {
  const body = (await response.json().catch(() => ({}))) as {
    msg?: string;
    message?: string;
    error_description?: string;
  };
  const message = body.msg || body.message || body.error_description || fallback;
  if (response.status === 429)
    return "Muitas tentativas em pouco tempo. Aguarde e tente novamente.";
  if (/invalid login credentials/i.test(message)) return "E-mail ou senha incorretos.";
  if (/email not confirmed/i.test(message)) return "O e-mail ainda não foi confirmado.";
  if (/refresh token|refresh_token|invalid grant/i.test(message)) {
    return "Sua sessão expirou. Entre novamente.";
  }
  return fallback;
}

function sessionFromToken(payload: unknown, previousRefreshToken = ""): SupabaseSession {
  const parsed = tokenResponseSchema.safeParse(payload);
  if (!parsed.success) {
    throw new SgcAuthError("O serviço retornou uma sessão inválida.", "service");
  }
  const data = parsed.data;
  const expiresAt =
    data.expires_at ??
    (data.expires_in ? Math.floor(Date.now() / 1000) + data.expires_in : Number.NaN);
  const candidate = {
    access_token: data.access_token,
    refresh_token: data.refresh_token || previousRefreshToken,
    expires_at: expiresAt,
    user: data.user,
  };
  const session = sessionSchema.safeParse(candidate);
  if (!session.success) {
    throw new SgcAuthError("O serviço retornou uma sessão incompleta.", "service");
  }
  return session.data;
}

async function refreshIfNeeded(session: SupabaseSession): Promise<SupabaseSession> {
  if (session.expires_at * 1000 - Date.now() > 60_000) return session;
  const response = await fetchSupabase("/auth/v1/token?grant_type=refresh_token", {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ refresh_token: session.refresh_token }),
  });
  if (!response.ok) {
    const expired = [400, 401, 403].includes(response.status);
    throw new SgcAuthError(
      await readError(
        response,
        expired
          ? "Sua sessão expirou. Entre novamente."
          : "Não foi possível renovar sua sessão. Tente novamente.",
      ),
      expired ? "session" : "service",
    );
  }
  return sessionFromToken(await response.json(), session.refresh_token);
}

async function loadIdentity(session: SupabaseSession): Promise<SgcIdentity> {
  const userResponse = await fetchSupabase("/auth/v1/user", {
    headers: headers(session.access_token),
  });
  if (!userResponse.ok) {
    const expired = [401, 403].includes(userResponse.status);
    throw new SgcAuthError(
      expired ? "Sua sessão expirou. Entre novamente." : "Não foi possível validar sua sessão.",
      expired ? "session" : "service",
    );
  }
  const user = sessionUserSchema.safeParse(await userResponse.json());
  if (!user.success) {
    throw new SgcAuthError("O serviço retornou um usuário inválido.", "service");
  }

  const profileResponse = await fetchSupabase(
    `/rest/v1/profiles?id=eq.${encodeURIComponent(user.data.id)}&select=email,full_name,role,active`,
    { headers: { ...headers(session.access_token), Accept: "application/json" } },
  );
  if (!profileResponse.ok) {
    throw new SgcAuthError(
      "Não foi possível consultar seu perfil de acesso. Tente novamente sem perder sua sessão.",
      "profile",
    );
  }
  const profiles = z.array(profileSchema).safeParse(await profileResponse.json());
  const profile = profiles.success ? profiles.data[0] : undefined;
  if (!profile) {
    throw new SgcAuthError(
      "Usuário autenticado, mas sem perfil cadastrado. Solicite ao gestor a regularização do acesso.",
      "access",
    );
  }
  if (!profile.active) {
    throw new SgcAuthError("Acesso desativado. Procure o gestor do sistema.", "access");
  }
  const role = profile.role ? roleMap[profile.role] : undefined;
  if (!role) {
    throw new SgcAuthError("Perfil de acesso inválido. Procure o gestor do sistema.", "access");
  }
  return {
    email: profile.email || user.data.email || "",
    fullName: profile.full_name || profile.email || user.data.email || "Usuário SGC",
    role,
  };
}

export async function signInSgc(
  email: string,
  password: string,
  remember = true,
): Promise<SgcIdentity> {
  const parsedEmail = z.string().trim().toLowerCase().email().safeParse(email);
  if (!parsedEmail.success) throw new SgcAuthError("Informe um e-mail válido.", "credentials");
  if (!password) throw new SgcAuthError("Informe sua senha.", "credentials");

  const response = await fetchSupabase("/auth/v1/token?grant_type=password", {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ email: parsedEmail.data, password }),
  });
  if (!response.ok) {
    throw new SgcAuthError(
      await readError(
        response,
        response.status === 400 || response.status === 401
          ? "E-mail ou senha incorretos."
          : "Não foi possível concluir a autenticação. Tente novamente.",
      ),
      response.status === 400 || response.status === 401 ? "credentials" : "service",
    );
  }

  const session = sessionFromToken(await response.json());
  const storageKind: SessionStorageKind = remember ? "local" : "session";
  persistSession(session, storageKind);
  try {
    return await loadIdentity(session);
  } catch (error) {
    clearSessions();
    throw error;
  }
}

export async function restoreSgcSession(): Promise<SgcIdentity | null> {
  const stored = readStoredSession();
  if (!stored) return null;
  try {
    const session = await refreshIfNeeded(stored.session);
    persistSession(session, stored.storageKind);
    return await loadIdentity(session);
  } catch (error) {
    if (error instanceof SgcAuthError && (error.kind === "session" || error.kind === "access")) {
      clearSessions();
      return null;
    }
    // Falhas de rede, do serviço ou de leitura do perfil não apagam uma sessão possivelmente válida.
    throw error;
  }
}

export async function signOutSgc() {
  const stored = readStoredSession();
  clearSessions();
  if (!stored) return;
  try {
    await fetchSupabase("/auth/v1/logout", {
      method: "POST",
      headers: headers(stored.session.access_token),
    });
  } catch {
    // A sessão local já foi encerrada; uma falha de rede não impede o logout no dispositivo.
  }
}

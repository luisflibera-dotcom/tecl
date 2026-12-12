import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  restoreSgcSession,
  SGC_SESSION_STORAGE_KEY,
  shouldRememberSgcSession,
  signInSgc,
  signOutSgc,
  SgcAuthError,
} from "@/lib/supabase-auth";

const user = { id: "11111111-1111-4111-8111-111111111111", email: "gestor@fab.mil.br" };
const profile = {
  email: "gestor@fab.mil.br",
  full_name: "Gestor TECL",
  role: "gestor",
  active: true,
};
const tokenPayload = {
  access_token: "token-de-acesso",
  refresh_token: "token-de-renovacao",
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user,
};

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function mockSuccessfulSignIn() {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(jsonResponse(tokenPayload))
    .mockResolvedValueOnce(jsonResponse(user))
    .mockResolvedValueOnce(jsonResponse([profile]));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("autenticação SGC", () => {
  it("rejeita e-mail inválido antes de chamar o serviço", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(signInSgc("email-invalido", "senha")).rejects.toThrow("Informe um e-mail válido.");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("valida o perfil gestor e mantém a sessão persistente quando solicitado", async () => {
    mockSuccessfulSignIn();

    const identity = await signInSgc(" GESTOR@FAB.MIL.BR ", "senha", true);

    expect(identity).toEqual({
      email: "gestor@fab.mil.br",
      fullName: "Gestor TECL",
      role: "Gestor",
    });
    expect(window.localStorage.getItem(SGC_SESSION_STORAGE_KEY)).not.toBeNull();
    expect(window.sessionStorage.getItem(SGC_SESSION_STORAGE_KEY)).toBeNull();
    expect(shouldRememberSgcSession()).toBe(true);
  });

  it("limita a sessão à aba quando manter conectado está desmarcado", async () => {
    mockSuccessfulSignIn();

    await signInSgc("gestor@fab.mil.br", "senha", false);

    expect(window.localStorage.getItem(SGC_SESSION_STORAGE_KEY)).toBeNull();
    expect(window.sessionStorage.getItem(SGC_SESSION_STORAGE_KEY)).not.toBeNull();
    expect(shouldRememberSgcSession()).toBe(false);
  });

  it("não apaga a sessão quando uma falha de rede impede a revalidação", async () => {
    window.localStorage.setItem(SGC_SESSION_STORAGE_KEY, JSON.stringify(tokenPayload));
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("NetworkError")));

    await expect(restoreSgcSession()).rejects.toMatchObject({ kind: "network" });
    expect(window.localStorage.getItem(SGC_SESSION_STORAGE_KEY)).not.toBeNull();
  });

  it("encerra uma sessão expirada cuja renovação foi recusada", async () => {
    window.localStorage.setItem(
      SGC_SESSION_STORAGE_KEY,
      JSON.stringify({ ...tokenPayload, expires_at: Math.floor(Date.now() / 1000) - 60 }),
    );
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse({ message: "Invalid Refresh Token" }, 400)),
    );

    await expect(restoreSgcSession()).resolves.toBeNull();
    expect(window.localStorage.getItem(SGC_SESSION_STORAGE_KEY)).toBeNull();
  });

  it("recusa perfil desativado e não mantém a nova sessão", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(tokenPayload))
      .mockResolvedValueOnce(jsonResponse(user))
      .mockResolvedValueOnce(jsonResponse([{ ...profile, active: false }]));
    vi.stubGlobal("fetch", fetchMock);

    await expect(signInSgc("gestor@fab.mil.br", "senha")).rejects.toMatchObject({
      kind: "access",
      message: "Acesso desativado. Procure o gestor do sistema.",
    });
    expect(window.localStorage.getItem(SGC_SESSION_STORAGE_KEY)).toBeNull();
  });

  it("encerra a sessão restaurada quando o perfil foi desativado", async () => {
    window.localStorage.setItem(SGC_SESSION_STORAGE_KEY, JSON.stringify(tokenPayload));
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(user))
      .mockResolvedValueOnce(jsonResponse([{ ...profile, active: false }]));
    vi.stubGlobal("fetch", fetchMock);

    await expect(restoreSgcSession()).resolves.toBeNull();
    expect(window.localStorage.getItem(SGC_SESSION_STORAGE_KEY)).toBeNull();
  });

  it("recusa papel desconhecido em vez de aplicar autorização presumida", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(tokenPayload))
      .mockResolvedValueOnce(jsonResponse(user))
      .mockResolvedValueOnce(jsonResponse([{ ...profile, role: "administrador" }]));
    vi.stubGlobal("fetch", fetchMock);

    await expect(signInSgc("gestor@fab.mil.br", "senha")).rejects.toThrow(
      "Perfil de acesso inválido. Procure o gestor do sistema.",
    );
  });

  it("remove a sessão local mesmo se o logout remoto falhar", async () => {
    window.localStorage.setItem(SGC_SESSION_STORAGE_KEY, JSON.stringify(tokenPayload));
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("NetworkError")));

    await expect(signOutSgc()).resolves.toBeUndefined();
    expect(window.localStorage.getItem(SGC_SESSION_STORAGE_KEY)).toBeNull();
  });

  it("classifica indisponibilidade do serviço sem tratá-la como senha incorreta", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({}, 503)));

    const attempt = signInSgc("gestor@fab.mil.br", "senha");
    await expect(attempt).rejects.toBeInstanceOf(SgcAuthError);
    await expect(attempt).rejects.toMatchObject({ kind: "service" });
  });
});

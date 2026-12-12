import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Index } from "@/routes/index";
import type { SgcIdentity } from "@/lib/supabase-auth";

const identity: SgcIdentity = {
  email: "gestor@fab.mil.br",
  fullName: "Gestor TECL",
  role: "Gestor",
};

const restoreMock = vi.fn();
const signInMock = vi.fn();
const signOutMock = vi.fn();

vi.mock("@/lib/supabase-auth", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/supabase-auth")>();
  return {
    ...original,
    restoreSgcSession: (...args: unknown[]) => restoreMock(...args),
    signInSgc: (...args: unknown[]) => signInMock(...args),
    signOutSgc: (...args: unknown[]) => signOutMock(...args),
  };
});

beforeEach(() => {
  restoreMock.mockReset();
  signInMock.mockReset();
  signOutMock.mockReset();
});

describe("conteúdo funcional do SGC", () => {
  it("apresenta o portal público sem placeholder de brasão", async () => {
    restoreMock.mockResolvedValue(null);
    render(<Index />);

    expect(await screen.findByRole("button", { name: "Acessar sistema" })).toBeEnabled();
    expect(screen.getByRole("heading", { name: "Identificação" })).toBeInTheDocument();
    expect(screen.queryByText(/brasão/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/brasão/i)).not.toBeInTheDocument();
  });

  it("mostra estados vazios sem números, fornecedores e ocorrências fictícias", async () => {
    restoreMock.mockResolvedValue(identity);
    render(<Index />);

    expect(
      await screen.findByRole("heading", { name: "Nenhum dado operacional disponível" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Nenhum alerta disponível")).toBeInTheDocument();
    expect(screen.getByText("Sem dados cadastrados")).toBeInTheDocument();
    expect(screen.queryByText(/DADOS FICTÍCIOS/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/ClimaTech/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/2026NE/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Chiller 03/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Exportar/i })).not.toBeInTheDocument();
  });

  it("informa indisponibilidade ao abrir um módulo e permite voltar ao painel", async () => {
    restoreMock.mockResolvedValue(identity);
    render(<Index />);
    await screen.findByRole("heading", { name: "Nenhum dado operacional disponível" });

    fireEvent.click(screen.getByRole("button", { name: "Chamados SAU" }));

    expect(screen.getByRole("heading", { name: "Módulo indisponível" })).toBeInTheDocument();
    expect(screen.getByText("EM IMPLANTAÇÃO")).toBeInTheDocument();
    expect(screen.getByText(/nenhum registro pode ser incluído/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Voltar ao painel" }));
    expect(
      screen.getByRole("heading", { name: "Nenhum dado operacional disponível" }),
    ).toBeInTheDocument();
  });

  it("exibe controles móveis e de sessão com nomes acessíveis", async () => {
    restoreMock.mockResolvedValue(identity);
    render(<Index />);

    expect(await screen.findByRole("button", { name: "Abrir navegação" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Encerrar sessão" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ativar tema claro" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Notificações" })).not.toBeInTheDocument();
  });
});

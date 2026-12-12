import { useEffect, useRef, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Activity,
  AirVent,
  AlertTriangle,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  Database,
  Gauge,
  Inbox,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Menu,
  Moon,
  Package,
  Plane,
  Settings2,
  ShieldCheck,
  Sun,
  Users,
  Wallet,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";

import {
  restoreSgcSession,
  shouldRememberSgcSession,
  signInSgc,
  signOutSgc,
  type SgcIdentity,
} from "../lib/supabase-auth";

const APP_VERSION = "0.2.0";
const DASHBOARD_LABEL = "Painel do Gestor";

type ModuleItem = {
  label: string;
  icon: LucideIcon;
  description: string;
};

type NavigationGroup = { title: string; items: ModuleItem[] };

const navigation: NavigationGroup[] = [
  {
    title: "VISÃO GERAL",
    items: [
      {
        label: DASHBOARD_LABEL,
        icon: LayoutDashboard,
        description: "Visão geral da Seção de Sistemas de Climatização.",
      },
    ],
  },
  {
    title: "OPERAÇÕES",
    items: [
      {
        label: "Empenhos e Materiais",
        icon: Wallet,
        description: "Controle de empenhos, aquisições e materiais.",
      },
      {
        label: "Chamados SAU",
        icon: ClipboardList,
        description: "Acompanhamento de solicitações e chamados do SAU.",
      },
      {
        label: "Missões",
        icon: Plane,
        description: "Gestão de missões e deslocamentos da equipe.",
      },
      {
        label: "Férias e Afastamentos",
        icon: CalendarDays,
        description: "Controle de férias e afastamentos do efetivo.",
      },
    ],
  },
  {
    title: "GESTÃO TÉCNICA",
    items: [
      {
        label: "Estoque e Ferramental",
        icon: Package,
        description: "Gestão de estoque, ferramentas e materiais técnicos.",
      },
      {
        label: "Equipamentos / PMOC",
        icon: AirVent,
        description: "Cadastro de equipamentos e acompanhamento do PMOC.",
      },
      {
        label: "Equipe e Capacitação",
        icon: Users,
        description: "Gestão da equipe, treinamentos e certificações.",
      },
    ],
  },
  {
    title: "ADMINISTRAÇÃO",
    items: [
      {
        label: "Contratos e Orçamento",
        icon: Wrench,
        description: "Acompanhamento de contratos e orçamento.",
      },
      {
        label: "Relatórios",
        icon: Activity,
        description: "Consolidação de relatórios a partir de dados operacionais.",
      },
      {
        label: "Configurações",
        icon: Settings2,
        description: "Administração das configurações do sistema.",
      },
    ],
  },
];

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SGC | TECL — CINDACTA III" },
      {
        name: "description",
        content:
          "Sistema de Gestão da Climatização da Seção de Sistemas de Climatização (TECL) do CINDACTA III.",
      },
      { property: "og:title", content: "SGC | TECL — CINDACTA III" },
      {
        property: "og:description",
        content: "Portal institucional da Seção de Sistemas de Climatização do CINDACTA III.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function formatDate(value: Date | null) {
  if (!value) return "Data em atualização";
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "full",
    timeZone: "America/Recife",
  }).format(value);
}

function formatTime(value: Date | null) {
  if (!value) return "--:--";
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Recife",
  }).format(value);
}

function initials(identity: SgcIdentity) {
  const parts = identity.fullName.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] || identity.email[0] || "S";
  const last = parts.length > 1 ? parts.at(-1)?.[0] : parts[0]?.[1];
  return `${first}${last || ""}`.toLocaleUpperCase("pt-BR");
}

function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`brand-mark ${compact ? "brand-mark-small" : ""}`} aria-hidden="true">
      <strong>SGC</strong>
      <span>TECL</span>
    </div>
  );
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="empty-state">
      <span className="empty-icon" aria-hidden="true">
        <Inbox size={21} />
      </span>
      <div>
        <h4>{title}</h4>
        <p>{description}</p>
      </div>
    </div>
  );
}

function ModuleUnavailable({ item, onBack }: { item: ModuleItem; onBack: () => void }) {
  const Icon = item.icon;
  return (
    <section className="module-unavailable" aria-labelledby="module-unavailable-title">
      <div className="module-symbol" aria-hidden="true">
        <Icon size={28} />
      </div>
      <span className="implementation-badge">EM IMPLANTAÇÃO</span>
      <h2 id="module-unavailable-title">Módulo indisponível</h2>
      <p className="module-description">{item.description}</p>
      <div className="module-notice">
        <Database size={18} aria-hidden="true" />
        <p>
          Não há estrutura de dados ou integração validada para este módulo. Nenhuma informação
          operacional é exibida e nenhum registro pode ser incluído, alterado ou salvo.
        </p>
      </div>
      <button className="outline-button module-back" type="button" onClick={onBack}>
        Voltar ao painel
      </button>
    </section>
  );
}

export function Index() {
  const [identity, setIdentity] = useState<SgcIdentity | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [sessionWarning, setSessionWarning] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [active, setActive] = useState(DASHBOARD_LABEL);
  const [dark, setDark] = useState(true);
  const [effects, setEffects] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileCloseRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const update = () => setNow(new Date());
    update();
    const id = window.setInterval(update, 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let mounted = true;
    setRemember(shouldRememberSgcSession());
    restoreSgcSession()
      .then((restoredIdentity) => {
        if (mounted) setIdentity(restoredIdentity);
      })
      .catch((error: unknown) => {
        if (!mounted) return;
        setAuthError(
          error instanceof Error
            ? error.message
            : "Não foi possível restaurar sua sessão. Tente novamente.",
        );
      })
      .finally(() => {
        if (mounted) setAuthReady(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!identity) return;
    let mounted = true;
    const validateSession = () => {
      restoreSgcSession()
        .then((restoredIdentity) => {
          if (!mounted) return;
          setIdentity(restoredIdentity);
          setSessionWarning("");
          if (!restoredIdentity) setActive(DASHBOARD_LABEL);
        })
        .catch((error: unknown) => {
          if (!mounted) return;
          setSessionWarning(
            error instanceof Error
              ? `${error.message} Sua sessão local foi preservada.`
              : "Não foi possível revalidar a sessão. Sua sessão local foi preservada.",
          );
        });
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") validateSession();
    };
    const id = window.setInterval(validateSession, 5 * 60 * 1000);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      mounted = false;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [identity]);

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    mobileCloseRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  const closeMobileNavigation = () => {
    setMobileOpen(false);
    if (window.innerWidth <= 800) menuButtonRef.current?.focus();
  };

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAuthError("");
    setAuthLoading(true);
    try {
      const signedInIdentity = await signInSgc(email, password, remember);
      setIdentity(signedInIdentity);
      setPassword("");
      setActive(DASHBOARD_LABEL);
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : "Falha ao autenticar. Tente novamente.",
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    setLogoutLoading(true);
    await signOutSgc();
    setIdentity(null);
    setPassword("");
    setEmail("");
    setAuthError("");
    setSessionWarning("");
    setActive(DASHBOARD_LABEL);
    setMobileOpen(false);
    setLogoutLoading(false);
  };

  if (!identity) {
    return (
      <main
        className={`login-screen ${dark ? "theme-dark" : "theme-light"} ${effects ? "" : "effects-off"}`}
      >
        <div className="radar-grid" aria-hidden="true" />
        <div className="radar-orbit orbit-one" aria-hidden="true" />
        <div className="radar-orbit orbit-two" aria-hidden="true" />
        <div className="radar-sweep" aria-hidden="true" />
        <div className="login-top">
          <div className="brand-lockup">
            <BrandMark />
            <div>
              <strong>CINDACTA III</strong>
              <span>SEÇÃO DE SISTEMAS DE CLIMATIZAÇÃO · TECL</span>
            </div>
          </div>
          <div className="secure-label">
            <LockKeyhole size={13} /> ACESSO INSTITUCIONAL
          </div>
        </div>
        <div className="login-content">
          <section className="login-copy">
            <div className="eyebrow">
              <span /> SISTEMA DE GESTÃO DA CLIMATIZAÇÃO
            </div>
            <h1>
              Controle, disponibilidade
              <br />
              <em>e prontidão operacional.</em>
            </h1>
            <p>
              Portal da Seção de Sistemas de Climatização (TECL) do CINDACTA III. Os módulos
              operacionais serão disponibilizados após a validação de suas estruturas de dados.
            </p>
            <div className="login-meta">
              <span>
                <ShieldCheck size={15} /> ACESSO RESTRITO
              </span>
              <span>
                <Activity size={15} /> PERFIL VERIFICADO
              </span>
            </div>
            <div className="globe-wrap" aria-hidden="true">
              <div className="globe">
                <div className="globe-lat lat-a" />
                <div className="globe-lat lat-b" />
                <div className="globe-long long-a" />
                <div className="globe-long long-b" />
                <div className="northeast-mark" />
              </div>
              <div className="route route-a" />
              <div className="route route-b" />
              <span className="globe-caption">NORDESTE · BRASIL</span>
            </div>
          </section>
          <section className="login-card" aria-labelledby="login-title">
            <div className="card-kicker">
              PORTAL DE ACESSO <span>SGC / TECL</span>
            </div>
            <h2 id="login-title">Identificação</h2>
            <p className="muted">Entre com suas credenciais institucionais.</p>
            <form onSubmit={handleLogin} noValidate>
              <label htmlFor="email">E-MAIL INSTITUCIONAL</label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                inputMode="email"
                placeholder="nome@fab.mil.br"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={Boolean(authError)}
                aria-describedby={authError ? "auth-error" : undefined}
                required
              />
              <label htmlFor="password">SENHA</label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="Digite sua senha"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={Boolean(authError)}
                aria-describedby={authError ? "auth-error" : undefined}
                required
              />
              <div className="login-options">
                <label className="remember" htmlFor="remember-session">
                  <input
                    id="remember-session"
                    type="checkbox"
                    checked={remember}
                    onChange={(event) => setRemember(event.target.checked)}
                  />
                  Manter conectado
                </label>
                <span>SESSÃO PROTEGIDA</span>
              </div>
              {authError && (
                <div className="auth-error" id="auth-error" role="alert">
                  {authError}
                </div>
              )}
              <button className="primary-button" type="submit" disabled={authLoading || !authReady}>
                {authLoading
                  ? "Validando acesso..."
                  : !authReady
                    ? "Verificando sessão..."
                    : "Acessar sistema"}
                <ChevronRight size={17} aria-hidden="true" />
              </button>
            </form>
            <div className="auth-note">
              <ShieldCheck size={15} aria-hidden="true" />
              <span>
                <b>Acesso autenticado.</b> A sessão e o perfil ativo são validados no serviço
                institucional configurado.
              </span>
            </div>
            <div className="login-footer">
              <span>SGC · TECL · CINDACTA III</span>
              <span>VERSÃO {APP_VERSION}</span>
            </div>
          </section>
        </div>
        <div className="login-bottom">
          <span>DEPARTAMENTO DE CONTROLE DO ESPAÇO AÉREO</span>
          <span>
            RECIFE · PE <i /> {formatTime(now)}
          </span>
        </div>
        <button
          className="login-theme"
          type="button"
          onClick={() => setDark((value) => !value)}
          aria-label={dark ? "Ativar tema claro" : "Ativar tema escuro"}
        >
          {dark ? <Sun size={17} /> : <Moon size={17} />}
        </button>
      </main>
    );
  }

  const activeItem = navigation
    .flatMap((group) => group.items)
    .find((item) => item.label === active && item.label !== DASHBOARD_LABEL);
  const avatarInitials = initials(identity);

  return (
    <main
      className={`app-shell ${dark ? "theme-dark" : "theme-light"} ${effects ? "" : "effects-off"}`}
    >
      {mobileOpen && (
        <button
          className="mobile-scrim"
          type="button"
          aria-label="Fechar menu"
          onClick={closeMobileNavigation}
        />
      )}
      <aside
        className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}
        id="main-navigation"
        aria-label="Navegação principal"
        role={mobileOpen ? "dialog" : undefined}
        aria-modal={mobileOpen ? true : undefined}
      >
        <div className="sidebar-brand">
          <BrandMark compact />
          <div>
            <b>CINDACTA III</b>
            <span>SISTEMA DE CLIMATIZAÇÃO · TECL</span>
          </div>
          <button
            className="mobile-close"
            type="button"
            ref={mobileCloseRef}
            onClick={closeMobileNavigation}
            aria-label="Fechar navegação"
          >
            <X size={18} />
          </button>
        </div>
        <div className="system-label">
          <span className="live-dot" /> ACESSO AUTENTICADO
          <span className="version">v{APP_VERSION}</span>
        </div>
        <nav aria-label="Módulos do sistema">
          {navigation.map((group) => (
            <div className="nav-group" key={group.title}>
              <div className="nav-heading">{group.title}</div>
              {group.items.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    setActive(item.label);
                    closeMobileNavigation();
                  }}
                  className={`nav-item ${active === item.label ? "nav-active" : ""}`}
                  aria-current={active === item.label ? "page" : undefined}
                >
                  <item.icon size={17} aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="support-card">
            <div className="support-icon">
              <Gauge size={18} />
            </div>
            <div>
              <b>Seção de Climatização</b>
              <span>Área institucional restrita</span>
            </div>
          </div>
          <div className="user-row">
            <div className="user-avatar" aria-hidden="true">
              {avatarInitials}
            </div>
            <div className="user-info">
              <b>{identity.fullName || identity.email}</b>
              <span>{identity.role} · CINDACTA III</span>
            </div>
            <button
              type="button"
              title="Encerrar sessão"
              aria-label="Encerrar sessão"
              disabled={logoutLoading}
              onClick={() => void handleLogout()}
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
      <section className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="menu-trigger"
              type="button"
              ref={menuButtonRef}
              onClick={() => setMobileOpen(true)}
              aria-label="Abrir navegação"
              aria-controls="main-navigation"
              aria-expanded={mobileOpen}
            >
              <Menu size={20} />
            </button>
            <div className="breadcrumb">
              SGC <ChevronRight size={13} aria-hidden="true" /> <b>{active}</b>
            </div>
          </div>
          <div className="topbar-actions">
            <div className="clock-chip">
              <CalendarDays size={15} aria-hidden="true" />
              <span>{formatDate(now)}</span>
              <b>{formatTime(now)}</b>
            </div>
            <button
              className="icon-button"
              type="button"
              onClick={() => setDark((value) => !value)}
              aria-label={dark ? "Ativar tema claro" : "Ativar tema escuro"}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <div className="top-user">
              <div className="user-avatar" aria-hidden="true">
                {avatarInitials}
              </div>
              <div>
                <b>{identity.fullName || identity.email}</b>
                <span>{identity.role}</span>
              </div>
            </div>
          </div>
        </header>
        <div className="page-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                <span /> SGC · TECL · CINDACTA III
              </div>
              <h1>{active}</h1>
              <p>Acesso institucional da Seção de Sistemas de Climatização.</p>
            </div>
            <div className="heading-actions">
              <button
                className="outline-button"
                type="button"
                aria-pressed={effects}
                onClick={() => setEffects((value) => !value)}
              >
                <Activity size={15} />
                {effects ? "Desativar efeitos" : "Ativar efeitos"}
              </button>
            </div>
          </div>

          {sessionWarning && (
            <div className="session-warning" role="status">
              <AlertTriangle size={16} aria-hidden="true" />
              <span>{sessionWarning} Uma nova verificação ocorrerá automaticamente.</span>
            </div>
          )}

          {activeItem ? (
            <ModuleUnavailable item={activeItem} onBack={() => setActive(DASHBOARD_LABEL)} />
          ) : (
            <>
              <div className="section-title">
                <span>INDICADORES OPERACIONAIS</span>
                <small>NENHUMA FONTE DE DADOS CONECTADA</small>
              </div>
              <section className="panel dashboard-empty" aria-labelledby="dashboard-empty-title">
                <div className="empty-state empty-state-main">
                  <span className="empty-icon" aria-hidden="true">
                    <Database size={24} />
                  </span>
                  <div>
                    <h2 id="dashboard-empty-title">Nenhum dado operacional disponível</h2>
                    <p>
                      Não há estruturas de dados validadas para calcular indicadores. O painel não
                      apresenta números, alertas ou ocorrências estimadas.
                    </p>
                  </div>
                </div>
              </section>

              <div className="dashboard-grid">
                <section className="panel">
                  <div className="section-title">
                    <span>PENDÊNCIAS E ALERTAS</span>
                    <small>SEM DADOS PARA ANÁLISE</small>
                  </div>
                  <h3>Pontos de atenção</h3>
                  <EmptyState
                    title="Nenhum alerta disponível"
                    description="Alertas serão exibidos somente quando forem calculados a partir de registros reais."
                  />
                </section>
                <section className="panel">
                  <div className="section-title">
                    <span>EFETIVO</span>
                    <small>DISPONIBILIDADE</small>
                  </div>
                  <h3>Disponibilidade da equipe</h3>
                  <EmptyState
                    title="Sem dados cadastrados"
                    description="Não há dados de efetivo, missões ou afastamentos conectados a este painel."
                  />
                </section>
              </div>

              <div className="bottom-grid">
                <section className="panel import-panel">
                  <div className="section-title">
                    <span>FONTES E INTEGRAÇÕES</span>
                    <small>MÓDULOS EM IMPLANTAÇÃO</small>
                  </div>
                  <h3>Fontes operacionais</h3>
                  {[
                    { label: "Chamados SAU", icon: ClipboardList },
                    { label: "Empenhos e materiais", icon: Wallet },
                    { label: "Efetivo e afastamentos", icon: Users },
                  ].map((source) => (
                    <div className="import-row" key={source.label}>
                      <div className="import-icon">
                        <source.icon size={17} aria-hidden="true" />
                      </div>
                      <div>
                        <b>{source.label}</b>
                        <small>Nenhuma fonte conectada</small>
                      </div>
                      <span className="status-pill implementation">EM IMPLANTAÇÃO</span>
                    </div>
                  ))}
                </section>
                <section className="panel system-panel">
                  <div className="section-title">
                    <span>CONTA E AMBIENTE</span>
                    <small>SESSÃO ATUAL</small>
                  </div>
                  <h3>Acesso verificado</h3>
                  <div className="system-state">
                    <span className="system-state-icon">
                      <ShieldCheck size={19} aria-hidden="true" />
                    </span>
                    <div>
                      <b>Perfil ativo</b>
                      <small>{identity.email}</small>
                    </div>
                    <span className="status-pill verified">AUTENTICADO</span>
                  </div>
                  <div className="system-foot">
                    <span>Perfil de acesso</span>
                    <b>{identity.role}</b>
                  </div>
                  <div className="system-foot">
                    <span>Fuso horário</span>
                    <b>America/Recife (UTC−03)</b>
                  </div>
                  <div className="system-foot">
                    <span>Versão da interface</span>
                    <b>{APP_VERSION}</b>
                  </div>
                </section>
              </div>
            </>
          )}
          <footer className="app-footer">
            <span>SGC · SISTEMA DE GESTÃO DA CLIMATIZAÇÃO</span>
            <span>
              CINDACTA III · DECEA <i /> USO INSTITUCIONAL
            </span>
          </footer>
        </div>
      </section>
    </main>
  );
}

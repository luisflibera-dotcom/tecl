import { useEffect, useMemo, useState, type FormEvent } from "react";
import { restoreSgcSession, signInSgc, signOutSgc, type SgcRole } from "../lib/supabase-auth";
import { Activity, AirVent, AlertTriangle, ArrowDownToLine, Bell, CalendarDays, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, ClipboardList, Clock3, Command, Gauge, LayoutDashboard, LogOut, Menu, Moon, Package, Plane, Search, Settings2, Shield, Sun, Users, Wallet, Wrench, X } from "lucide-react";

type Role = SgcRole;
const navigation = [
  { title: "VISÃO GERAL", items: [{ label: "Painel do Gestor", icon: LayoutDashboard }] },
  { title: "OPERAÇÕES", items: [{ label: "Empenhos e Materiais", icon: Wallet }, { label: "Chamados SAU", icon: ClipboardList }, { label: "Missões", icon: Plane }, { label: "Férias e Afastamentos", icon: CalendarDays }] },
  { title: "GESTÃO TÉCNICA", items: [{ label: "Estoque e Ferramental", icon: Package }, { label: "Equipamentos / PMOC", icon: AirVent }, { label: "Equipe e Capacitação", icon: Users }] },
  { title: "ADMINISTRAÇÃO", items: [{ label: "Contratos e Orçamento", icon: Command }, { label: "Relatórios", icon: Activity }, { label: "Configurações", icon: Settings2 }] },
];
const stats = [
  { label: "Empenhos em aberto", value: "12", detail: "R$ 184.650,00 em saldo", icon: Wallet, tone: "blue" },
  { label: "Empenhos atrasados", value: "03", detail: "Exigem acompanhamento", icon: AlertTriangle, tone: "red" },
  { label: "Chamados abertos", value: "28", detail: "06 com prioridade alta", icon: ClipboardList, tone: "cyan" },
  { label: "Sem tratativa +7 dias", value: "04", detail: "Verificar atualização", icon: Clock3, tone: "amber" },
  { label: "Militares em missão", value: "05", detail: "02 equipes mobilizadas", icon: Plane, tone: "violet" },
  { label: "Militares em férias", value: "03", detail: "Efetivo em afastamento", icon: CalendarDays, tone: "green" },
  { label: "Preventivas vencidas", value: "07", detail: "02 em áreas críticas", icon: Wrench, tone: "red" },
];
const alerts = [
  { level: "critical", title: "Empenho 2026NE000184 — prazo vencido", desc: "Fornecedor: ClimaTech Serviços · 4 dias em atraso", time: "Há 2 horas", tag: "EMPENHOS" },
  { level: "critical", title: "Chamado SAU #48291 sem tratativa", desc: "DTCEA-NT · Sala técnica · 9 dias sem atualização", time: "Há 4 horas", tag: "SAU" },
  { level: "warning", title: "Preventiva vencida — Chiller 03", desc: "CINDACTA III · Casa de máquinas", time: "Ontem", tag: "PMOC" },
  { level: "info", title: "Certificação NR-10 próxima do vencimento", desc: "2 militares · vencimento em até 60 dias", time: "Hoje", tag: "EQUIPE" },
];
const formatDate = () => new Intl.DateTimeFormat("pt-BR", { dateStyle: "full", timeZone: "America/Recife" }).format(new Date());
const formatTime = () => new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Recife" }).format(new Date());

function Crest({ compact = false }: { compact?: boolean }) {
  return <div className={`crest-placeholder ${compact ? "crest-small" : ""}`} aria-label="Espaço reservado para o brasão oficial do CINDACTA III"><Shield size={compact ? 19 : 27} strokeWidth={1.25}/><span>Brasão</span></div>;
}

export default function Index() {
  const [authenticated, setAuthenticated] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [currentEmail, setCurrentEmail] = useState("");
  const [currentName, setCurrentName] = useState("");
  const [role, setRole] = useState<Role>("Consulta");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [active, setActive] = useState("Painel do Gestor");
  const [dark, setDark] = useState(true);
  const [effects, setEffects] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [clock, setClock] = useState(formatTime());


  useEffect(() => { const id = window.setInterval(() => setClock(formatTime()), 30000); return () => window.clearInterval(id); }, []);
  useEffect(() => {
    let mounted = true;
    restoreSgcSession().then(identity => {
      if (!mounted || !identity) return;
      setCurrentEmail(identity.email);
      setCurrentName(identity.fullName);
      setRole(identity.role);
      setAuthenticated(true);
    }).finally(() => { if (mounted) setAuthReady(true); });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (!authenticated) return;
    const id = window.setInterval(() => {
      restoreSgcSession().then(identity => {
        if (!identity) {
          setAuthenticated(false);
          setCurrentEmail("");
          setCurrentName("");
          setRole("Consulta");
          return;
        }
        setCurrentEmail(identity.email);
        setCurrentName(identity.fullName);
        setRole(identity.role);
      });
    }, 5 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [authenticated]);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAuthError("");
    setAuthLoading(true);
    try {
      const identity = await signInSgc(email, password);
      setCurrentEmail(identity.email);
      setCurrentName(identity.fullName);
      setRole(identity.role);
      setAuthenticated(true);
      setPassword("");
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Falha ao autenticar. Tente novamente.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await signOutSgc();
    setAuthenticated(false);
    setCurrentEmail("");
    setCurrentName("");
    setRole("Consulta");
    setPassword("");
  };

  const visibleNavigation = useMemo(() => navigation.map(group => ({ ...group, items: group.items.filter(item => role === "Gestor" || role === "Encarregado" || (role === "Técnico" && ["Painel do Gestor", "Chamados SAU", "Missões", "Férias e Afastamentos", "Equipamentos / PMOC"].includes(item.label)) || (role === "Consulta" && item.label !== "Configurações")) })).filter(group => group.items.length), [role]);

  if (!authenticated) return (
    <main className={`login-screen ${dark ? "theme-dark" : "theme-light"} ${effects ? "" : "effects-off"}`}>
      <div className="radar-grid"/><div className="radar-orbit orbit-one"/><div className="radar-orbit orbit-two"/><div className="radar-sweep"/>
      <div className="login-top"><div className="brand-lockup"><Crest/><div><strong>CINDACTA III</strong><span>SEÇÃO DE SISTEMAS DE CLIMATIZAÇÃO</span></div></div><div className="secure-label"><span className="live-dot"/> AMBIENTE OPERACIONAL</div></div>
      <div className="login-content">
        <section className="login-copy"><div className="eyebrow"><span/> SISTEMA DE GESTÃO DA CLIMATIZAÇÃO</div><h1>Controle, disponibilidade<br/><em>e prontidão operacional.</em></h1><p>Plataforma integrada para gestão de recursos, manutenção e efetivo da Seção de Climatização do CINDACTA III.</p><div className="login-meta"><span><Shield size={15}/> ACESSO RESTRITO</span><span><Activity size={15}/> CONTROLE OPERACIONAL</span></div><div className="globe-wrap"><div className="globe"><div className="globe-lat lat-a"/><div className="globe-lat lat-b"/><div className="globe-long long-a"/><div className="globe-long long-b"/><div className="northeast-mark"/></div><div className="route route-a"/><div className="route route-b"/><span className="globe-caption">NORDESTE · BRASIL</span></div></section>
        <section className="login-card"><div className="card-kicker">PORTAL DE ACESSO <span>SGC / 01</span></div><h2>Identificação</h2><p className="muted">Entre com suas credenciais institucionais.</p><form onSubmit={handleLogin}><label htmlFor="email">E-MAIL INSTITUCIONAL</label><input id="email" type="email" placeholder="nome@fab.mil.br" value={email} onChange={e => setEmail(e.target.value)} required/><label htmlFor="password">SENHA</label><input id="password" type="password" placeholder="Digite sua senha" value={password} onChange={e => setPassword(e.target.value)} required/><div className="login-options"><label className="remember"><input type="checkbox"/> Manter conectado</label><span>SESSÃO PROTEGIDA</span></div>{authError && <div className="auth-error" role="alert">{authError}</div>}<button className="primary-button" type="submit" disabled={authLoading || !authReady}>{authLoading ? "Validando acesso..." : !authReady ? "Verificando sessão..." : "Acessar sistema"} <ChevronRight size={17}/></button></form><div className="demo-note"><Shield size={15}/><span><b>Acesso autenticado.</b> Credenciais e permissões validadas pelo Supabase do CINDACTA III.</span></div><div className="login-footer"><span>SGC · CINDACTA III</span><span>VERSÃO 0.1.0</span></div></section>
      </div>
      <div className="login-bottom"><span>DEPARTAMENTO DE CONTROLE DO ESPAÇO AÉREO</span><span>RECIFE · PE <i/> {clock}</span></div>
      <button className="login-theme" onClick={() => setDark(!dark)} aria-label="Alternar tema">{dark ? <Sun size={17}/> : <Moon size={17}/>}</button>
    </main>
  );

  return (
    <main className={`app-shell ${dark ? "theme-dark" : "theme-light"} ${effects ? "" : "effects-off"}`}>
      {mobileOpen && <button className="mobile-scrim" aria-label="Fechar menu" onClick={() => setMobileOpen(false)}/>}
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand"><Crest compact/><div><b>CINDACTA III</b><span>SISTEMA DE CLIMATIZAÇÃO</span></div><button className="mobile-close" onClick={() => setMobileOpen(false)}><X size={18}/></button></div>
        <div className="system-label"><span className="live-dot"/> SISTEMA OPERACIONAL <span className="version">v0.1</span></div>
        <nav>{visibleNavigation.map(group => <div className="nav-group" key={group.title}><div className="nav-heading">{group.title}</div>{group.items.map(item => <button key={item.label} onClick={() => { setActive(item.label); setMobileOpen(false); }} className={`nav-item ${active === item.label ? "nav-active" : ""}`}><item.icon size={17}/><span>{item.label}</span>{item.label === "Chamados SAU" && <i className="nav-count">28</i>}</button>)}</div>)}</nav>
        <div className="sidebar-bottom"><div className="support-card"><div className="support-icon"><Gauge size={18}/></div><div><b>Central de operação</b><span>Seção de Climatização</span></div><span className="online-dot"/></div><div className="user-row"><div className="user-avatar">LF</div><div className="user-info"><b>{currentName || currentEmail}</b><span>{role} · CINDACTA III</span></div><button title="Encerrar sessão" onClick={() => void handleLogout()}><LogOut size={17}/></button></div></div>
      </aside>
      <section className="main-area">
        <header className="topbar"><div className="topbar-left"><button className="menu-trigger" onClick={() => setMobileOpen(true)}><Menu size={20}/></button><div className="breadcrumb">SGC <ChevronRight size={13}/> <b>{active}</b></div></div><div className="topbar-actions"><div className="clock-chip"><CalendarDays size={15}/><span>{formatDate()}</span><b>{clock}</b></div><button className="icon-button notification-button" aria-label="Notificações"><Bell size={18}/><i/></button><button className="icon-button" onClick={() => setDark(!dark)} aria-label="Alternar tema">{dark ? <Sun size={18}/> : <Moon size={18}/>}</button><div className="top-user"><div className="user-avatar">LF</div><div><b>{currentName || currentEmail}</b><span>{role}</span></div><ChevronDown size={14}/></div></div></header>
        <div className="page-content"><div className="page-heading"><div><div className="eyebrow"><span/> CENTRO DE CONTROLE · CINDACTA III</div><h1>{active === "Painel do Gestor" ? "Painel do Gestor" : active}</h1><p>Acompanhamento integrado da Seção de Sistemas de Climatização.</p></div><div className="heading-actions"><button className="outline-button" onClick={() => setEffects(!effects)}><Activity size={15}/>{effects ? "Desativar efeitos" : "Ativar efeitos"}</button><button className="primary-button compact-button"><ArrowDownToLine size={15}/> Exportar</button></div></div>
          <div className="demo-banner"><AlertTriangle size={16}/><span><b>DADOS FICTÍCIOS — AMBIENTE DE DEMONSTRAÇÃO.</b> Nenhuma informação operacional real está sendo exibida.</span><button onClick={() => window.alert("Os dados desta prévia são estáticos e fictícios. Não há registros persistidos para excluir.")}>Limpar demonstração</button></div>
          <div className="section-title"><span>INDICADORES OPERACIONAIS</span><small>ATUALIZAÇÃO SIMULADA · {clock}</small></div>
          <div className="stats-grid">{stats.map((stat, i) => <article className={`stat-card tone-${stat.tone}`} key={stat.label}><div className="stat-top"><span>{stat.label}</span><div className="stat-icon"><stat.icon size={17}/></div></div><div className="stat-value">{stat.value}</div><div className="stat-detail"><span className="stat-line"/>{stat.detail}</div><div className="card-index">0{i + 1}</div></article>)}</div>
          <div className="dashboard-grid"><section className="panel alerts-panel"><div className="panel-heading"><div><div className="section-title"><span>AÇÕES DE HOJE</span><small>PRIORIZADAS POR GRAVIDADE</small></div><h3>Pontos de atenção</h3></div><span className="alert-total">04 ALERTAS</span></div><div className="alert-list">{alerts.map((alert, i) => <button className="alert-row" key={alert.title} onClick={() => setActive(alert.tag === "SAU" ? "Chamados SAU" : alert.tag === "PMOC" ? "Equipamentos / PMOC" : alert.tag === "EQUIPE" ? "Equipe e Capacitação" : "Empenhos e Materiais")}><span className={`alert-indicator ${alert.level}`}>{alert.level === "critical" ? <AlertTriangle size={16}/> : alert.level === "warning" ? <Clock3 size={16}/> : <Users size={16}/>}</span><span className="alert-copy"><b>{alert.title}</b><small>{alert.desc}</small></span><span className="alert-meta"><small>{alert.time}</small><i>{alert.tag}</i></span><ChevronRight size={16} className="alert-arrow"/></button>)}</div><button className="text-link" onClick={() => setActive("Relatórios")}>Ver central de pendências <ChevronRight size={15}/></button></section>
            <section className="panel readiness-panel"><div className="section-title"><span>EFETIVO</span><small>DISPONIBILIDADE</small></div><h3>Disponibilidade da equipe</h3><p className="muted">Distribuição do efetivo no período atual.</p><div className="readiness-number"><strong>18</strong><span>de 26 militares disponíveis</span></div><div className="readiness-bar"><span style={{width:"69%"}}/></div><div className="readiness-legend"><span><i className="green-dot"/> Disponíveis <b>18</b></span><span><i className="amber-dot"/> Em missão <b>05</b></span><span><i className="blue-dot"/> Em férias <b>03</b></span></div><div className="readiness-footer"><CalendarDays size={15}/><span>Previsão dos próximos 30 dias</span><b>Consultar agenda <ChevronRight size={13}/></b></div></section>
          </div>
          <div className="bottom-grid"><section className="panel import-panel"><div className="section-title"><span>INTEGRAÇÃO DE DADOS</span><small>STATUS DAS IMPORTAÇÕES</small></div><h3>Última atualização das planilhas</h3><div className="import-row"><div className="import-icon"><ClipboardList size={17}/></div><div><b>Chamados SAU</b><small>Planilha operacional</small></div><span className="import-date">Aguardando integração</span><span className="status-pill pending">PENDENTE</span></div><div className="import-row"><div className="import-icon"><Wallet size={17}/></div><div><b>Empenhos e materiais</b><small>Controle de aquisições</small></div><span className="import-date">Aguardando integração</span><span className="status-pill pending">PENDENTE</span></div><div className="import-row"><div className="import-icon"><Users size={17}/></div><div><b>Efetivo e afastamentos</b><small>Disponibilidade da equipe</small></div><span className="import-date">Aguardando integração</span><span className="status-pill pending">PENDENTE</span></div></section><section className="panel system-panel"><div className="section-title"><span>INFRAESTRUTURA</span><small>AMBIENTE</small></div><h3>Integridade do sistema</h3><div className="system-state"><span className="system-state-icon"><Activity size={19}/></span><div><b>Interface disponível</b><small>Modo de demonstração local</small></div><span className="status-pill demo">PREVIEW</span></div><div className="system-foot"><span>Fuso horário</span><b>America/Recife (UTC−03)</b></div><div className="system-foot"><span>Efeitos visuais</span><b>{effects ? "Ativados" : "Reduzidos"}</b></div><div className="system-foot"><span>Perfil ativo</span><b>{role}</b></div></section></div>
          <footer className="app-footer"><span>SGC · SISTEMA DE GESTÃO DA CLIMATIZAÇÃO</span><span>CINDACTA III · DECEA <i/> USO INSTITUCIONAL</span></footer>
        </div>
      </section>
    </main>
  );
}

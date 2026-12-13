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
  Plus,
  RefreshCw,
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
        label: "Parque de Equipamentos",
        icon: Database,
        description: "Inventário e consulta de equipamentos por DTCEA, EACEA e sede.",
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



type SauStatus = "aberto" | "pendente" | "finalizado";
type SauTicket = { id:string; ticket_number:string; opened_at:string|null; subject:string; status:SauStatus; assigned_to:string|null; finalized_at:string|null; source_data?:Record<string,unknown> };
function sauNorm(v:string){return v.replace(/^\uFEFF/,"").trim().toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[_-]+/g," ").replace(/\s+/g," ");}
function sauParseCsv(input:string):string[][] {
 const first=input.split(/\r?\n/,1)[0]||"",sep=(first.match(/;/g)||[]).length>(first.match(/,/g)||[]).length?";":",";
 const rows:string[][]=[];let row:string[]=[],cell="",quote=false;
 for(let i=0;i<input.length;i++){const ch=input[i];if(ch==='"'){if(quote&&input[i+1]==='"'){cell+='"';i++;}else quote=!quote;}else if(ch===sep&&!quote){row.push(cell.trim());cell="";}else if((ch==="\n"||ch==="\r")&&!quote){if(ch==="\r"&&input[i+1]==="\n")i++;row.push(cell.trim());cell="";if(row.some(x=>x))rows.push(row);row=[];}else cell+=ch;}
 row.push(cell.trim());if(row.some(x=>x))rows.push(row);return rows;
}
function sauDate2026(v:string):string|null {
 if(!v.trim())return null;
 const value=v.trim(),m=value.match(/^(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{2,4}))?(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
 if(m){const month=Number(m[2]),day=Number(m[1]),hour=Number(m[4]||0),minute=Number(m[5]||0),second=Number(m[6]||0);const d=new Date(Date.UTC(2026,month-1,day,hour+3,minute,second));if(d.getUTCFullYear()!==2026||d.getUTCMonth()!==month-1||d.getUTCDate()!==day)return null;return d.toISOString();}
 const iso=value.match(/^\d{4}-(\d{2})-(\d{2})(.*)$/);
 if(iso){const d=new Date("2026-"+iso[1]+"-"+iso[2]+iso[3]);return Number.isNaN(d.getTime())?null:d.toISOString();}
 return null;
}
function sauStatus(v:string):SauStatus {const s=sauNorm(v);if(/conclu|finaliz|resolvid|fechad|encerrad/.test(s))return "finalizado";if(/penden|aguard|espera|analise|andamento parcial/.test(s))return "pendente";return "aberto";}
function sauResolvedWithinSevenDays(t:SauTicket):boolean {if(t.status!=="finalizado"||!t.opened_at||!t.finalized_at)return false;const days=(new Date(t.finalized_at).getTime()-new Date(t.opened_at).getTime())/86400000;return days>=0&&days<=7;}
function SauModule({role}:{role:SgcIdentity["role"]}) {
 const canImport=role==="Gestor"||role==="Encarregado";
 const [tickets,setTickets]=useState<SauTicket[]>([]),[loading,setLoading]=useState(true),[importing,setImporting]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[filter,setFilter]=useState<"todos"|SauStatus>("todos"),[showResolved,setShowResolved]=useState(false),[refresh,setRefresh]=useState(0);
 useEffect(()=>{let live=true;setLoading(true);setError("");missionRequest("sau_tickets?select=id,ticket_number,opened_at,subject,status,assigned_to,finalized_at,source_data&order=opened_at.desc.nullslast&limit=5000").then(r=>r.json()).then((data:SauTicket[])=>{if(live)setTickets(data);}).catch((e:unknown)=>{if(live)setError(e instanceof Error?e.message:"Falha ao carregar chamados SAU.");}).finally(()=>{if(live)setLoading(false);});return()=>{live=false;};},[refresh]);
 const importCsv=async(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();const input=event.currentTarget.elements.namedItem("sau-csv") as HTMLInputElement|null,file=input?.files?.[0];if(!file){setError("Selecione um arquivo CSV.");return;}setImporting(true);setError("");setNotice("");
 try{const rows=sauParseCsv(await file.text());if(rows.length<2)throw new Error("O CSV está vazio ou contém apenas o cabeçalho.");const session=getMissionSession(),now=new Date().toISOString();
 const records=rows.slice(1).map((values,index)=>{const get=(col:number)=>(values[col]||"").trim(),number=get(0),object=get(1),rawStatus=get(5),openedRaw=get(6),modifiedRaw=get(7),solver=get(8);if(!number)return null;const opened=sauDate2026(openedRaw),modified=sauDate2026(modifiedRaw),status=sauStatus(rawStatus);return{ticket_number:number,opened_at:opened,requester:null,unit:null,subject:object||"SAU "+number,description:null,status,priority:null,assigned_to:solver||null,finalized_at:status==="finalizado"?modified:null,source_data:{ano_referencia:2026,linha_csv:index+2,coluna_A_numero_sau:number,coluna_B_objeto_sau:object,coluna_F_status:rawStatus,coluna_G_data_abertura:openedRaw,coluna_H_data_modificacao:modifiedRaw,coluna_I_solucionador:solver},imported_at:now,created_by:session.user?.id,updated_at:now};}).filter((x):x is NonNullable<typeof x>=>x!==null);
 if(!records.length)throw new Error("Nenhuma linha com número SAU foi encontrada na coluna A.");if(records.some(x=>!x.opened_at))throw new Error("Há registro sem data de abertura válida na coluna G. Confira o formato DD/MM ou DD/MM/AAAA.");
 for(let i=0;i<records.length;i+=250){const response=await missionRequest("sau_tickets?on_conflict=ticket_number",{method:"POST",headers:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify(records.slice(i,i+250))});if(!response.ok)throw new Error("Falha ao gravar chamados SAU: "+await response.text());}
 setNotice(records.length+" chamado(s) importado(s)/atualizado(s) como base de 2026. Colunas A, B, F, G, H e I aplicadas.");setRefresh(v=>v+1);if(input)input.value="";
 }catch(e){setError(e instanceof Error?e.message:"Não foi possível importar o CSV.");}finally{setImporting(false);}};
 const counts={aberto:tickets.filter(t=>t.status==="aberto").length,pendente:tickets.filter(t=>t.status==="pendente").length,finalizado:tickets.filter(t=>t.status==="finalizado").length,fast:tickets.filter(sauResolvedWithinSevenDays).length};
 const mainTickets=tickets.filter(t=>t.status!=="finalizado"),resolvedTickets=tickets.filter(t=>t.status==="finalizado"),visible=filter==="todos"?mainTickets:mainTickets.filter(t=>t.status===filter);
 const dateLabel=(v:string|null)=>v?new Intl.DateTimeFormat("pt-BR",{dateStyle:"short",timeZone:"America/Recife"}).format(new Date(v)):"—";
 const renderTable=(rows:SauTicket[],resolved=false)=><div className="sau-table-wrap"><table className="sau-table"><thead><tr><th>Nº SAU</th><th>Objeto do SAU</th><th>Data de abertura</th><th>Status</th><th>Data de modificação</th><th>Solucionador</th>{resolved&&<th>Prazo</th>}</tr></thead><tbody>{rows.map(t=><tr key={t.id} className={sauResolvedWithinSevenDays(t)?"sau-resolved-fast":""}><td>{t.ticket_number}</td><td><b>{t.subject}</b></td><td>{dateLabel(t.opened_at)}</td><td><span className={"sau-status "+t.status}>{t.status==="finalizado"?"Resolvido":t.status==="pendente"?"Pendente":"Aberto"}</span></td><td>{dateLabel(t.finalized_at||(typeof t.source_data?.coluna_H_data_modificacao==="string"?sauDate2026(t.source_data.coluna_H_data_modificacao):null))}</td><td>{t.assigned_to||"—"}</td>{resolved&&<td>{sauResolvedWithinSevenDays(t)?<span className="sau-fast-badge">Resolvido em até 7 dias</span>:t.opened_at&&t.finalized_at?(Math.ceil((new Date(t.finalized_at).getTime()-new Date(t.opened_at).getTime())/86400000)+" dia(s)"):"Prazo não calculável"}</td>}</tr>)}</tbody></table></div>;
 return <section className="sau-module" aria-labelledby="sau-title">
 <div className="sau-toolbar"><div><h2 id="sau-title">Acompanhamento de chamados SAU — 2026</h2><p>Importação padronizada pelas colunas A, B, F, G, H e I do arquivo CSV.</p></div><button className="outline-button" type="button" disabled={loading} onClick={()=>setRefresh(v=>v+1)}><RefreshCw size={15}/> Atualizar painel</button></div>
 <div className="sau-stats" aria-live="polite">
 <button type="button" className={"sau-stat open "+(filter==="aberto"?"selected":"")} onClick={()=>{setShowResolved(false);setFilter(filter==="aberto"?"todos":"aberto");}}><span>ABERTOS</span><strong>{loading?"—":counts.aberto}</strong><small>Lista principal</small></button>
 <button type="button" className={"sau-stat pending "+(filter==="pendente"?"selected":"")} onClick={()=>{setShowResolved(false);setFilter(filter==="pendente"?"todos":"pendente");}}><span>PENDENTES</span><strong>{loading?"—":counts.pendente}</strong><small>Aguardando providência</small></button>
 <button type="button" className={"sau-stat done "+(showResolved?"selected":"")} onClick={()=>{setShowResolved(v=>!v);setFilter("todos");}}><span>RESOLVIDOS</span><strong>{loading?"—":counts.finalizado}</strong><small>Lista separada</small></button>
 <button type="button" className="sau-stat fast" onClick={()=>{setShowResolved(true);setFilter("todos");}}><span>RESOLVIDOS EM ATÉ 7 DIAS</span><strong>{loading?"—":counts.fast}</strong><small>Destacados em verde</small></button>
 </div>
 {canImport&&<form className="panel sau-import" onSubmit={importCsv}><div><h3><Database size={17}/> Importar / atualizar dados do SAU</h3><p>Todo arquivo importado será tratado como base do ano de 2026. O mapeamento é fixo, independente do cabeçalho.</p></div><div className="sau-import-controls"><input type="file" name="sau-csv" accept=".csv,text/csv" required aria-label="Arquivo CSV de chamados SAU"/><button className="primary-button" type="submit" disabled={importing}>{importing?"Importando...":"Importar CSV"}</button></div><small>A = Número SAU; B = Objeto; F = Status; G = Data de abertura; H = Data de modificação; I = Solucionador.</small></form>}
 {notice&&<div className="mission-success" role="status">{notice}</div>}{error&&<div className="auth-error mission-error" role="alert">{error}</div>}
 {showResolved?<><div className="sau-list-heading"><h3>Chamados resolvidos — lista separada</h3><span>{resolvedTickets.length} registro(s)</span><button type="button" className="text-link" onClick={()=>setShowResolved(false)}>Voltar à lista principal</button></div>{loading?<div className="panel"><EmptyState title="Carregando chamados" description="Consultando registros SAU."/></div>:resolvedTickets.length?renderTable(resolvedTickets,true):<div className="panel"><EmptyState title="Nenhum chamado resolvido" description="Os chamados resolvidos aparecem nesta lista separada."/></div>}</>:<><div className="sau-list-heading"><h3>Lista principal — abertos e pendentes</h3><span>{visible.length} registro(s)</span><button type="button" className="text-link" onClick={()=>setFilter("todos")}>Limpar filtro</button></div>{loading?<div className="panel"><EmptyState title="Carregando chamados" description="Consultando registros SAU."/></div>:visible.length?renderTable(visible):<div className="panel"><EmptyState title="Nenhum chamado pendente" description={tickets.length===0?(canImport?"Importe o CSV do SAU para preencher o painel.":"Ainda não há chamados importados."):"Não há chamados em aberto ou pendentes nesta situação."}/></div>}</>}
 {!canImport&&<p className="mission-readonly">Perfil de consulta: somente Gestor e Encarregado podem importar ou atualizar chamados.</p>}
 </section>;
}


type EquipmentLocation = { id:string; code:string; name:string; location_type:"SEDE"|"DTCEA"|"EACEA"; city:string|null; state:string|null; active:boolean };
type ClimateEquipment = { id:string; location_id:string; category:string; manufacturer:string|null; model:string|null; capacity:number|null; capacity_unit:string|null; quantity:number; asset_tag:string|null; serial_number:string|null; served_area:string|null; detailed_location:string|null; refrigerant:string|null; voltage:string|null; installation_date:string|null; operational_status:string; notes:string|null };
const emptyEquipment = { location_id:"", category:"Split", manufacturer:"", model:"", capacity:"", capacity_unit:"BTU/h", quantity:"1", asset_tag:"", serial_number:"", served_area:"", detailed_location:"", refrigerant:"Não aplicável", voltage:"", installation_date:"", operational_status:"Operacional", notes:"" };
function EquipmentModule({role}:{role:SgcIdentity["role"]}) {
 const canManage=role==="Gestor"||role==="Encarregado";
 const [locations,setLocations]=useState<EquipmentLocation[]>([]);
 const [items,setItems]=useState<ClimateEquipment[]>([]);
 const [selected,setSelected]=useState("todos");
 const [category,setCategory]=useState("todos");
 const [status,setStatus]=useState("todos");
 const [search,setSearch]=useState("");
 const [form,setForm]=useState<typeof emptyEquipment>(emptyEquipment);
 const [editing,setEditing]=useState<string|null>(null);
 const [showForm,setShowForm]=useState(false);
 const [loading,setLoading]=useState(true);
 const [saving,setSaving]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [refresh,setRefresh]=useState(0);
 const [expanded,setExpanded]=useState<Set<string>>(new Set());
 const [bestView,setBestView]=useState(false);
 const load=async()=>{setLoading(true);setError("");try{
  const [lr,er]=await Promise.all([
   missionRequest("equipment_locations?select=id,code,name,location_type,city,state,active&active=eq.true&order=location_type,code"),
   missionRequest("climate_equipment?select=*&order=category,manufacturer,model")
  ]);
  const ls=await lr.json() as EquipmentLocation[], es=await er.json() as ClimateEquipment[];setLocations(ls);setItems(es);setExpanded(prev=>prev.size?prev:new Set(ls.map(l=>"loc:"+l.id)));
 }catch(e){setError(e instanceof Error?e.message:"Falha ao consultar inventário.");}finally{setLoading(false);}};
 useEffect(()=>{void load();},[refresh]);
 const visible=items.filter(x=>(selected==="todos"||x.location_id===selected)&&(category==="todos"||x.category===category)&&(status==="todos"||x.operational_status===status)&&[x.category,x.manufacturer,x.model,x.asset_tag,x.serial_number,x.served_area,x.detailed_location].some(v=>(v||"").toLocaleLowerCase("pt-BR").includes(search.toLocaleLowerCase("pt-BR"))));
 const total=items.reduce((n,x)=>n+x.quantity,0),operational=items.filter(x=>x.operational_status==="Operacional").reduce((n,x)=>n+x.quantity,0),maintenance=items.filter(x=>x.operational_status==="Em manutenção").reduce((n,x)=>n+x.quantity,0),down=items.filter(x=>["Inoperante","Baixado"].includes(x.operational_status)).reduce((n,x)=>n+x.quantity,0);
 const locationName=(id:string)=>locations.find(l=>l.id===id)?.code||"Local não identificado";
 const reset=()=>{setForm(emptyEquipment);setEditing(null);setShowForm(false);};
 const save=async(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();setSaving(true);setError("");setNotice("");try{
  if(!form.location_id)throw new Error("Selecione a localidade.");
  const currentUser=getMissionSession().user?.id;const payload={...form,capacity:form.capacity?Number(form.capacity):null,quantity:Number(form.quantity),installation_date:form.installation_date||null,manufacturer:form.manufacturer||null,model:form.model||null,asset_tag:form.asset_tag||null,serial_number:form.serial_number||null,served_area:form.served_area||null,detailed_location:form.detailed_location||null,voltage:form.voltage||null,notes:form.notes||null,created_by:editing?undefined:currentUser,updated_by:currentUser};
  await missionRequest(editing?"climate_equipment?id=eq."+editing:"climate_equipment",{method:editing?"PATCH":"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify(payload)});
  setNotice(editing?"Equipamento atualizado.":"Equipamento cadastrado.");reset();setRefresh(v=>v+1);
 }catch(e){setError(e instanceof Error?e.message:"Não foi possível salvar o equipamento.");}finally{setSaving(false);}};
 const edit=(x:ClimateEquipment)=>{setEditing(x.id);setForm({location_id:x.location_id,category:x.category,manufacturer:x.manufacturer||"",model:x.model||"",capacity:x.capacity?.toString()||"",capacity_unit:x.capacity_unit||"BTU/h",quantity:String(x.quantity),asset_tag:x.asset_tag||"",serial_number:x.serial_number||"",served_area:x.served_area||"",detailed_location:x.detailed_location||"",refrigerant:x.refrigerant||"Não aplicável",voltage:x.voltage||"",installation_date:x.installation_date||"",operational_status:x.operational_status,notes:x.notes||""});setShowForm(true);};
 const remove=async(x:ClimateEquipment)=>{if(!window.confirm("Excluir este equipamento do inventário?"))return;try{await missionRequest("climate_equipment?id=eq."+x.id,{method:"DELETE"});setNotice("Equipamento excluído.");setRefresh(v=>v+1);}catch(e){setError(e instanceof Error?e.message:"Falha ao excluir.");}};
 const exportCsv=()=>{const cols=["Local","Categoria","Fabricante","Modelo","Capacidade","Unidade","Quantidade","Patrimônio","Série","Ambiente","Localização","Fluido","Tensão","Instalação","Situação","Observações"];const rows=visible.map(x=>[locationName(x.location_id),x.category,x.manufacturer,x.model,x.capacity,x.capacity_unit,x.quantity,x.asset_tag,x.serial_number,x.served_area,x.detailed_location,x.refrigerant,x.voltage,x.installation_date,x.operational_status,x.notes]);const csv=[cols,...rows].map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(";")).join("\\r\\n");const url=URL.createObjectURL(new Blob(["\\uFEFF"+csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="inventario_climatizacao.csv";a.click();URL.revokeObjectURL(url);};
 const field=(label:string,key:keyof typeof emptyEquipment,placeholder="")=><label className="equipment-field"><span>{label}</span><input value={form[key]} placeholder={placeholder} onChange={e=>setForm(v=>({...v,[key]:e.target.value}))}/></label>;
 const toggle=(key:string)=>setExpanded(prev=>{const next=new Set(prev);if(next.has(key))next.delete(key);else next.add(key);return next;});
 const allKeys=visible.flatMap(x=>{const a="area:"+x.location_id+":"+(x.served_area||x.detailed_location||"Ambiente não informado");return["loc:"+x.location_id,a,a+":cat:"+x.category];});
 const expandAll=()=>setExpanded(new Set(allKeys)),collapseAll=()=>setExpanded(new Set());
 const tree=locations.filter(l=>selected==="todos"||l.id===selected).map(location=>{
  const localItems=visible.filter(x=>x.location_id===location.id),lk="loc:"+location.id,areas=[...new Set(localItems.map(x=>x.served_area||x.detailed_location||"Ambiente não informado"))];
  return <div className="equipment-tree-location" key={location.id}>
   <button type="button" className="equipment-tree-node equipment-tree-site" onClick={()=>toggle(lk)} aria-expanded={expanded.has(lk)}><span>{expanded.has(lk)?"▾":"▸"}</span><b>{location.code} — {location.name}</b><small>{localItems.reduce((n,x)=>n+x.quantity,0)} unidade(s)</small></button>
   {expanded.has(lk)&&<div className="equipment-tree-children">{areas.length===0?<p className="equipment-tree-empty">Nenhum equipamento cadastrado nesta unidade.</p>:areas.map(area=>{
    const ak="area:"+location.id+":"+area,areaItems=localItems.filter(x=>(x.served_area||x.detailed_location||"Ambiente não informado")===area),cats=[...new Set(areaItems.map(x=>x.category))];
    return <div key={ak}><button type="button" className="equipment-tree-node equipment-tree-area-node" onClick={()=>toggle(ak)} aria-expanded={expanded.has(ak)}><span>{expanded.has(ak)?"▾":"▸"}</span><b>{area}</b><small>{areaItems.reduce((n,x)=>n+x.quantity,0)} unidade(s)</small></button>
    {expanded.has(ak)&&<div className="equipment-tree-children">{cats.map(cat=>{const ck=ak+":cat:"+cat,catItems=areaItems.filter(x=>x.category===cat);return <div key={ck}><button type="button" className="equipment-tree-node equipment-tree-category-node" onClick={()=>toggle(ck)} aria-expanded={expanded.has(ck)}><span>{expanded.has(ck)?"▾":"▸"}</span><b>{cat}</b><small>{catItems.length} registro(s)</small></button>
    {expanded.has(ck)&&<div className="equipment-tree-leaves">{catItems.map(x=><div className="equipment-tree-leaf" key={x.id}><div><b>{[x.manufacturer,x.model].filter(Boolean).join(" · ")||x.category}</b><small>{x.capacity?x.capacity.toLocaleString("pt-BR")+" "+x.capacity_unit:"Capacidade não informada"} · Qtd.: {x.quantity} · {x.operational_status}</small><small>Patrimônio: {x.asset_tag||"—"} · Série: {x.serial_number||"—"}</small></div>{canManage&&<div><button type="button" className="text-link" onClick={()=>edit(x)}>Editar</button> <button type="button" className="text-link" onClick={()=>void remove(x)}>Excluir</button></div>}</div>)}</div>}</div>;})}</div>}</div>;
   })}</div>}
  </div>;
 });
 return <section className={"equipment-module "+(bestView?"equipment-best-view":"")}>
  <div className="sau-toolbar"><div><h2>Parque de equipamentos de climatização</h2><p>Inventário por localidade — DTCEAs, EACEAs e sede do CINDACTA III.</p></div><div className="equipment-actions"><button className="outline-button" type="button" onClick={()=>setRefresh(v=>v+1)} disabled={loading}><RefreshCw size={15}/> Atualizar</button><button className="outline-button" type="button" onClick={()=>setBestView(v=>!v)}>{bestView?"Sair da melhor visualização":"Melhor visualização"}</button>{canManage&&<button className="primary-button" onClick={()=>{setForm({...emptyEquipment,location_id:selected==="todos"?"":selected});setEditing(null);setShowForm(true);}}><Plus size={15}/> Novo equipamento</button>}</div></div>
  <div className="sau-stats"><div className="sau-stat"><span>UNIDADES NO INVENTÁRIO</span><strong>{loading?"—":total}</strong><small>Quantidade física cadastrada</small></div><div className="sau-stat done"><span>OPERACIONAIS</span><strong>{loading?"—":operational}</strong><small>Em funcionamento</small></div><div className="sau-stat pending"><span>EM MANUTENÇÃO</span><strong>{loading?"—":maintenance}</strong><small>Intervenção em andamento</small></div><div className="sau-stat open"><span>INOPERANTES / BAIXADOS</span><strong>{loading?"—":down}</strong><small>Fora de operação</small></div></div>
  {error&&<div className="auth-error mission-error" role="alert">{error}</div>}{notice&&<div className="mission-success" role="status">{notice}</div>}
  <div className="panel equipment-filters"><label><span>Localidade</span><select value={selected} onChange={e=>setSelected(e.target.value)}><option value="todos">Todas as localidades</option>{locations.map(l=><option key={l.id} value={l.id}>{l.code} — {l.name}</option>)}</select></label><label><span>Categoria</span><select value={category} onChange={e=>setCategory(e.target.value)}><option value="todos">Todas</option>{["Split","Splitão","Piso-Teto","ACJ","Chiller","Fan Coil","Self-contained","Outro"].map(v=><option key={v}>{v}</option>)}</select></label><label><span>Situação</span><select value={status} onChange={e=>setStatus(e.target.value)}><option value="todos">Todas</option>{["Operacional","Operacional com restrição","Em manutenção","Inoperante","Baixado"].map(v=><option key={v}>{v}</option>)}</select></label><label><span>Busca</span><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Modelo, patrimônio, ambiente..."/></label><button className="outline-button" type="button" onClick={exportCsv}>Exportar CSV</button></div>
  {showForm&&canManage&&<form className="panel equipment-form" onSubmit={save}><div className="sau-list-heading"><h3>{editing?"Editar equipamento":"Cadastrar equipamento"}</h3><button type="button" className="text-link" onClick={reset}>Fechar</button></div><div className="equipment-form-grid">
   <label className="equipment-field"><span>Localidade *</span><select required value={form.location_id} onChange={e=>setForm(v=>({...v,location_id:e.target.value}))}><option value="">Selecione...</option>{locations.map(l=><option key={l.id} value={l.id}>{l.code}</option>)}</select></label>
   <label className="equipment-field"><span>Categoria *</span><select value={form.category} onChange={e=>setForm(v=>({...v,category:e.target.value}))}>{["Split","Splitão","Piso-Teto","ACJ","Chiller","Fan Coil","Self-contained","Outro"].map(v=><option key={v}>{v}</option>)}</select></label>
   {field("Fabricante","manufacturer")}{field("Modelo","model")}{field("Capacidade","capacity","Ex.: 60000") }
   <label className="equipment-field"><span>Unidade</span><select value={form.capacity_unit} onChange={e=>setForm(v=>({...v,capacity_unit:e.target.value}))}><option>BTU/h</option><option>TR</option></select></label>
   {field("Quantidade *","quantity","1")}{field("Patrimônio","asset_tag")}{field("Número de série","serial_number")}{field("Ambiente atendido","served_area")}{field("Localização detalhada","detailed_location")}
   <label className="equipment-field"><span>Fluido refrigerante</span><select value={form.refrigerant} onChange={e=>setForm(v=>({...v,refrigerant:e.target.value}))}>{["Não aplicável","R22","R32","R410A","R134a","Outro"].map(v=><option key={v}>{v}</option>)}</select></label>
   {field("Tensão","voltage")}<label className="equipment-field"><span>Data de instalação</span><input type="date" value={form.installation_date} onChange={e=>setForm(v=>({...v,installation_date:e.target.value}))}/></label>
   <label className="equipment-field"><span>Situação operacional</span><select value={form.operational_status} onChange={e=>setForm(v=>({...v,operational_status:e.target.value}))}>{["Operacional","Operacional com restrição","Em manutenção","Inoperante","Baixado"].map(v=><option key={v}>{v}</option>)}</select></label>
   <label className="equipment-field equipment-wide"><span>Observações</span><textarea value={form.notes} onChange={e=>setForm(v=>({...v,notes:e.target.value}))}/></label>
  </div><div className="equipment-actions"><button className="primary-button" disabled={saving}>{saving?"Salvando...":"Salvar equipamento"}</button><button type="button" className="outline-button" onClick={reset}>Cancelar</button></div></form>}
  <div className="equipment-tree-toolbar"><div><b>Árvore do parque de climatização</b><span>Unidade → Ambiente / setor → Tipo → Equipamento</span></div><div><button type="button" className="text-link" onClick={expandAll}>Expandir tudo</button><button type="button" className="text-link" onClick={collapseAll}>Recolher tudo</button></div></div>
  {loading?<div className="panel"><EmptyState title="Carregando inventário" description="Consultando os equipamentos no banco de dados."/></div>:visible.length===0?<div className="panel"><EmptyState title="Nenhum equipamento cadastrado" description="Não há equipamentos registrados com os filtros selecionados. O inventário não contém dados presumidos."/></div>:<div className="equipment-tree">{tree}</div>}
  <p className="mission-readonly">{canManage?"Gestor e Encarregado podem cadastrar, editar e excluir.":"Perfil de consulta: alterações restritas ao Gestor e Encarregado."} Os 12 DTCEAs foram pré-cadastrados conforme relação do DECEA; as EACEAs são cadastros operacionais TECL ajustáveis pelo gestor.</p>
 </section>;
}

type Mission = {
  id: string;
  title: string;
  destination: string;
  purpose: string;
  start_date: string;
  end_date: string;
  personnel: string[];
  status: "planejada" | "em_andamento" | "concluida" | "cancelada";
  notes: string | null;
};

const SUPABASE_URL = import.meta.env["VITE_SUPABASE_URL"] || "https://vzpzvohochefsmkkkkda.supabase.co";
const SUPABASE_KEY = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] || "sb_publishable_xBklysne1MEmJSzSeusE_w_00fAYDt0";

function getMissionSession() {
  for (const kind of ["localStorage", "sessionStorage"] as const) {
    const raw = window[kind].getItem("sgc-cin-data-auth-v1");
    if (!raw) continue;
    try {
      const session = JSON.parse(raw) as { access_token?: string; user?: { id?: string } };
      if (session.access_token && session.user?.id) return session;
    } catch { /* Sessão inválida: a autenticação principal fará a validação. */ }
  }
  throw new Error("Sessão não encontrada. Entre novamente no sistema.");
}

async function missionRequest(path: string, init: RequestInit = {}) {
  const session = getMissionSession();
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${session.access_token}`,
      "Content-Type": "application/json",
      ...((init.headers || {}) as Record<string, string>),
    },
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({})) as { message?: string; details?: string };
    throw new Error(payload.message || payload.details || "Não foi possível acessar os registros de missões.");
  }
  return response;
}

function MissionsModule({ role }: { role: SgcIdentity["role"] }) {
  const canManage = role === "Gestor" || role === "Encarregado";
  const [missions, setMissions] = useState<Mission[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [title, setTitle] = useState("");
  const [destination, setDestination] = useState("");
  const [purpose, setPurpose] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [personnel, setPersonnel] = useState("");
  const [notes, setNotes] = useState("");

  const loadMissions = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await missionRequest("missions?select=id,title,destination,purpose,start_date,end_date,personnel,status,notes&order=start_date.desc");
      setMissions(await response.json() as Mission[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao carregar missões.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void loadMissions(); }, []);

  const submitMission = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (endDate < startDate) {
      setError("A data de término não pode ser anterior à data de início.");
      return;
    }
    setSaving(true);
    try {
      const session = getMissionSession();
      const response = await missionRequest("missions", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          title: title.trim(),
          destination: destination.trim(),
          purpose: purpose.trim(),
          start_date: startDate,
          end_date: endDate,
          personnel: personnel.split(/[;,\\n]/).map((name) => name.trim()).filter(Boolean),
          notes: notes.trim() || null,
          created_by: session.user?.id,
        }),
      });
      if (response.status !== 201 && response.status !== 204) throw new Error("O registro não foi confirmado pelo banco de dados.");
      setTitle(""); setDestination(""); setPurpose(""); setStartDate(""); setEndDate(""); setPersonnel(""); setNotes("");
      setShowForm(false);
      setSuccess("Missão cadastrada com sucesso.");
      await loadMissions();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível cadastrar a missão.");
    } finally {
      setSaving(false);
    }
  };

  const statusLabel: Record<Mission["status"], string> = {
    planejada: "Planejada", em_andamento: "Em andamento", concluida: "Concluída", cancelada: "Cancelada",
  };

  return (
    <section className="missions-module" aria-labelledby="missions-title">
      <div className="missions-toolbar">
        <div><h2 id="missions-title">Missões cadastradas</h2><p>Registre e acompanhe os deslocamentos e atividades externas da equipe TECL.</p></div>
        <div className="missions-actions">
          <button className="outline-button" type="button" onClick={() => void loadMissions()} disabled={loading}><RefreshCw size={15}/> Atualizar</button>
          {canManage && <button className="primary-button mission-add" type="button" onClick={() => { setShowForm((v) => !v); setError(""); }}><Plus size={16}/> Cadastrar missão</button>}
        </div>
      </div>
      {success && <div className="mission-success" role="status">{success}</div>}
      {error && <div className="auth-error mission-error" role="alert">{error}</div>}
      {showForm && canManage && (
        <form className="panel mission-form" onSubmit={submitMission}>
          <div className="mission-form-heading"><h3>Nova missão</h3><span>Campos obrigatórios marcados com *</span></div>
          <div className="mission-form-grid">
            <label>Título da missão *<input required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Manutenção no DTCEA-MO"/></label>
            <label>Local / Destino *<input required maxLength={160} value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="Cidade, unidade ou destacamento"/></label>
            <label className="mission-wide">Finalidade / Atividade *<textarea required maxLength={2000} rows={3} value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="Descreva o objetivo e as atividades previstas."/></label>
            <label>Data de início *<input required type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)}/></label>
            <label>Data de término *<input required type="date" min={startDate || undefined} value={endDate} onChange={(e) => setEndDate(e.target.value)}/></label>
            <label className="mission-wide">Militares / Integrantes (separar por vírgula)<input value={personnel} onChange={(e) => setPersonnel(e.target.value)} placeholder="Nome completo, Nome completo"/></label>
            <label className="mission-wide">Observações<textarea rows={2} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Informações complementares (opcional)."/></label>
          </div>
          <div className="mission-form-actions"><button className="outline-button" type="button" onClick={() => setShowForm(false)}>Cancelar</button><button className="primary-button" type="submit" disabled={saving}>{saving ? "Salvando..." : "Salvar missão"}</button></div>
        </form>
      )}
      {loading ? <div className="panel"><EmptyState title="Carregando missões" description="Consultando os registros no banco de dados."/></div>
      : missions.length === 0 ? <div className="panel"><EmptyState title="Nenhuma missão cadastrada" description={canManage ? "Use o botão “Cadastrar missão” para registrar a primeira missão da equipe." : "Ainda não há missões registradas para consulta."}/></div>
      : <div className="missions-list">{missions.map((mission) => (
        <article className="panel mission-card" key={mission.id}>
          <div className="mission-card-top"><div><span className="mission-status">{statusLabel[mission.status]}</span><h3>{mission.title}</h3></div><span className="mission-period">{new Intl.DateTimeFormat("pt-BR", {timeZone:"UTC"}).format(new Date(mission.start_date + "T12:00:00"))} – {new Intl.DateTimeFormat("pt-BR", {timeZone:"UTC"}).format(new Date(mission.end_date + "T12:00:00"))}</span></div>
          <p className="mission-destination">{mission.destination}</p><p>{mission.purpose}</p>
          {mission.personnel.length > 0 && <div className="mission-detail"><b>Efetivo:</b> {mission.personnel.join(", ")}</div>}
          {mission.notes && <div className="mission-detail"><b>Observações:</b> {mission.notes}</div>}
        </article>
      ))}</div>}
      {!canManage && <p className="mission-readonly">Perfil de consulta: somente usuários Gestor e Encarregado podem cadastrar missões.</p>}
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

          {active === "Missões" ? (
            <MissionsModule role={identity.role} />
          ) : active === "Chamados SAU" ? (
            <SauModule role={identity.role} />
          ) : active === "Parque de Equipamentos" ? (
            <EquipmentModule role={identity.role} />
          ) : activeItem ? (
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

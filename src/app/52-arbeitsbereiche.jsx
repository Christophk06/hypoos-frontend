// ============================================================ Arbeitsbereiche: 8 Bereiche in der Seitenleiste, Reiter oben
// Statt aller Menüpunkte zeigt die Seitenleiste nur noch die Arbeitsbereiche. Welche Reiter jemand sieht, bestimmt weiter
// navFor() (Rolle, Abteilungen, ausgeschaltete Module) – hier wird nur gruppiert. Nur Funktions-Deklarationen (gehoben),
// weil diese Datei nach 21-app.jsx eingebunden wird.

function wsList(hotel){
  const list = [
    {key:"today", label:"Heute", icon:"sun", tabs:["dashboard","mine","frontdesk","logbook","checklists","chat","emergency"]},
    {key:"opening", label:"Eröffnung", icon:"flag", tabs:["tasks","timeline","milestones","risks","budget","staff","equipment","permits","simulator","waitlist","season"]},
    {key:"team", label:"Team", icon:"users", tabs:["roster","time","sick","recruiting","probation","apprentices","trainings","academy","instructions","staffdocs","myself","housing","uniforms","staffmeals","pulse","wagecheck","network","firstaid"]},
    {key:"house", label:"Haus & Technik", icon:"wrench", tabs:["rooms","tickets","patrols","keys","assets","incidents","lostfound","laundry","minibar","energy","peaks","sustainability","capex"]},
    {key:"guests", label:"Gäste", icon:"concierge", tabs:["arrivals","guestchat","feedback","reviews","guest-protection","queue","accessibility","letters","events","cityevents"]},
    {key:"fnb", label:"Spa & Restaurant", icon:"drop", tabs:["spa","dining","menu","breakfast","vouchers"]},
    {key:"finance", label:"Finanzen & Einkauf", icon:"euro", tabs:["kpis","rates","invoices","payables","dunning","cash","pos","tourismtax","procurement","quotes","stock","pricewatch","shrinkage"]},
    {key:"admin", label:"Verwaltung", icon:"clipboard", tabs:["team","integrations","memory","docs","group","billing","account","help","wishes","platform"]},
  ];
  // Im laufenden Betrieb rückt die Eröffnung nach unten (bleibt aber erreichbar, z. B. für Saison-Übergabe)
  if(hotel && preOpeningOff(hotel)){ const o = list.splice(1,1)[0]; list.splice(list.length-1, 0, o); }
  return list;
}

// Arbeitsbereiche mit den Reitern, die diese Person wirklich sieht; unbekannte Menüpunkte landen in „Verwaltung“
function wsGroups(nav, hotel){
  const groups = wsList(hotel).map(w=>({...w, items:[]}));
  const byKey = {}; groups.forEach(g=>g.tabs.forEach(k=>{ byKey[k] = g; }));
  const admin = groups.find(g=>g.key==="admin");
  nav.forEach(n=>(byKey[n.key] || admin).items.push(n));
  groups.forEach(g=>g.items.sort((a,b)=>{ const ia = g.tabs.indexOf(a.key), ib = g.tabs.indexOf(b.key); return (ia<0?99:ia)-(ib<0?99:ib); }));
  return groups.filter(g=>g.items.length);
}

const LS_WS_LAST = "ouv_ws_last_v1";
function wsRemember(wsKey, tab){
  try { const m = JSON.parse(window.localStorage.getItem(LS_WS_LAST) || "{}"); m[wsKey] = tab; window.localStorage.setItem(LS_WS_LAST, JSON.stringify(m)); } catch(e){}
}
function wsLastTab(g){
  try { const k = JSON.parse(window.localStorage.getItem(LS_WS_LAST) || "{}")[g.key]; if(g.items.some(n=>n.key===k)) return k; } catch(e){}
  return g.items[0].key;
}

// Seitenleiste: Arbeitsbereiche, darunter die eigenen Favoriten
function WorkspaceNav({nav, tab, onOpen, accent, hotel}){
  const [favs] = useStoredList(LS_NAV_FAVS);
  const groups = wsGroups(nav, hotel);
  const current = groups.find(g=>g.items.some(n=>n.key===tab));
  const favItems = favs.map(k=>nav.find(n=>n.key===k)).filter(Boolean);
  const row = (key, active, label, icon, open, small) => (
    <div key={key} className="nav-item ws-item" role="link" aria-current={active ? "page" : undefined} {...pressable(open)}
      style={{display:"flex",alignItems:"center",gap:10,padding:small?"6px 10px":"9px 10px",marginBottom:2,borderRadius:7,cursor:"pointer",
        fontSize:small?13:14,color:active?"#fff":"rgba(255,255,255,0.72)",background:active?"rgba(201,166,107,0.14)":"transparent",
        borderInlineStart:"2px solid "+(active?accent:"transparent")}}>
      {icon && <span style={{color:active?accent:"rgba(255,255,255,0.55)",display:"inline-flex",width:18,justifyContent:"center"}}><Icon n={icon} size={17} /></span>}
      <span style={{flex:1,minWidth:0}}>{label}</span>
    </div>
  );
  return (
    <div className="ws-nav">
      {groups.map(g=>row(g.key, current===g, tf(g.label), g.icon, ()=>onOpen(wsLastTab(g))))}
      {favItems.length>0 && <div className="ws-favs" style={{marginTop:14,paddingTop:10,borderTop:"1px solid rgba(255,255,255,0.12)"}}>
        <div style={{fontSize:11.5,letterSpacing:0.8,textTransform:"uppercase",color:"rgba(255,255,255,0.6)",margin:"0 0 4px 12px"}}><span aria-hidden="true">★ </span>{tf("Favoriten")}</div>
        {favItems.map(n=>row("f-"+n.key, n.key===tab, n.label, null, ()=>onOpen(n.key), true))}
      </div>}
    </div>
  );
}

// Reiter des aktuellen Arbeitsbereichs oben auf der Seite, mit Stern für die Favoriten
function WorkspaceTabs({nav, tab, onOpen, hotel}){
  const [favs,setFavs] = useStoredList(LS_NAV_FAVS);
  const g = wsGroups(nav, hotel).find(x=>x.items.some(n=>n.key===tab));
  useEffect(()=>{ if(g) wsRemember(g.key, tab); }, [g && g.key, tab]);
  if(!g) return null;
  const isFav = favs.includes(tab), cur = g.items.find(n=>n.key===tab);
  return (
    <div className="ws-tabs no-print" style={{display:"flex",alignItems:"stretch",gap:4,borderBottom:`1px solid ${BORDER}`,margin:"-6px 0 18px"}}>
      <div role="tablist" aria-label={tf(g.label)} style={{display:"flex",gap:2,overflowX:"auto",overflowY:"hidden",scrollbarWidth:"thin",flex:1,minWidth:0,WebkitOverflowScrolling:"touch"}}>
        {g.items.map(n=>{ const on = n.key===tab; return (
          <button key={n.key} type="button" role="tab" aria-selected={on} onClick={()=>onOpen(n.key)}
            style={{background:"none",border:"none",borderBottom:"2px solid "+(on?BRASS:"transparent"),padding:"9px 12px 8px",fontSize:13.5,whiteSpace:"nowrap",cursor:"pointer",
              color:on?INK:INK_MUTED,fontWeight:on?600:400,marginBottom:-1}}>{n.label}</button>); })}
      </div>
      {g.items.length>1 && cur && <button type="button" aria-pressed={isFav} onClick={()=>setFavs(isFav ? favs.filter(k=>k!==tab) : [...favs, tab])}
        title={isFav ? tf("Aus Favoriten entfernen") : tf("Zu Favoriten")} aria-label={tf("{0} zu Favoriten", cur.label)}
        style={{background:"none",border:"none",cursor:"pointer",fontSize:15,color:isFav?BRASS:INK_MUTED,padding:"0 6px",flexShrink:0}}>{isFav?"★":"☆"}</button>}
    </div>
  );
}

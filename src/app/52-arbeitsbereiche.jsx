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
    {key:"guests", label:"Gäste", icon:"concierge", tabs:["pmsplan","reservations","groups","journey","guestprofiles","arrivals","guestchat","feedback","reviews","guest-protection","queue","accessibility","letters","events","cityevents","roomcats"]},
    {key:"fnb", label:"Spa & Restaurant", icon:"drop", tabs:["spa","dining","menu","recipes","breakfast","vouchers"]},
    {key:"finance", label:"Finanzen & Einkauf", icon:"euro", tabs:["cockpit","kpis","rates","invoices","payables","dunning","cash","closing","pos","tourismtax","procurement","quotes","stock","pricewatch","shrinkage"]},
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
            style={{background:"none",border:"none",borderBottom:"2px solid "+(on?BRASS:"transparent"),padding:"9px 12px 8px",fontSize:13.5,whiteSpace:"nowrap",flexShrink:0,cursor:"pointer",
              color:on?INK:INK_MUTED,fontWeight:on?600:400,marginBottom:-1}}>{n.label}</button>); })}
      </div>
      {g.items.length>1 && cur && <button type="button" aria-pressed={isFav} onClick={()=>setFavs(isFav ? favs.filter(k=>k!==tab) : [...favs, tab])}
        title={isFav ? tf("Aus Favoriten entfernen") : tf("Zu Favoriten")} aria-label={tf("{0} zu Favoriten", cur.label)}
        style={{background:"none",border:"none",cursor:"pointer",fontSize:15,color:isFav?BRASS:INK_MUTED,padding:"0 6px",flexShrink:0}}>{isFav?"★":"☆"}</button>}
    </div>
  );
}

// Arbeitsbereich eines Menüpunkts (z. B. für Knöpfe, die nur in „Eröffnung“ Sinn ergeben)
function wsKeyOf(tab, hotel){
  const w = wsList(hotel).find(x=>x.tabs.includes(tab));
  return w ? w.key : "admin";
}

// Hotel wechseln direkt in der Kopfzeile (nur bei mehreren Hotels)
function HotelPicker({hotels, hotel, onSelect}){
  if(!hotels || hotels.length<2) return null;
  return (
    <select className="input no-print" aria-label={tf("Hotel wählen")} value={hotel.id} onChange={e=>{ const h = hotels.find(x=>x.id===e.target.value); if(h) onSelect(h); }}
      style={{width:"auto",maxWidth:220,padding:"5px 8px",fontSize:12.5}}>
      {hotels.map(h=><option key={h.id} value={h.id}>{h.name}</option>)}
    </select>
  );
}

// „Heute“ für die Leitung: die wichtigsten Zahlen des Tages als Kacheln, jede führt in ihren Bereich
function TodayOverview({hotel, api, nav, onOpen}){
  const [d,setD] = useState(null);
  useEffect(()=>{ let on = true; setD(null);
    api("/api/hotels/"+hotel.id+"/daily-report").then(r=>{ if(on) setD(r); }).catch(()=>{ if(on) setD({error:true}); });
    return ()=>{ on = false; }; },[hotel.id]);
  const h = new Date().getHours();
  const hello = h<11 ? tf("Guten Morgen") : h<18 ? tf("Guten Tag") : tf("Guten Abend");
  const has = (k) => nav.some(n=>n.key===k);
  const r = d && d.report;
  const tiles = r ? [
    {k:"rooms", l:tf("Belegung"), v:r.rooms.pct==null ? "–" : r.rooms.pct+" %", s:r.rooms.occupied!=null && r.rooms.total ? tf("{0} von {1} Zimmern", r.rooms.occupied, r.rooms.total) : ""},
    {k:"arrivals", l:tf("Anreisen"), v:r.rooms.arrivals, s:r.rooms.vip ? tf("davon {0} VIP", r.rooms.vip) : tf("{0} Abreisen", r.rooms.departures)},
    {k:"spa", l:tf("Spa & Freizeit"), v:r.spa.today_count, s:r.spa.today_requests ? tf("{0} Anfragen offen", r.spa.today_requests) : tf("Termine heute")},
    {k:"dining", l:tf("Restaurant"), v:r.dining.today_guests, s:tf("{0} Reservierungen", r.dining.today_count) + (r.dining.today_allergies ? " · " + tf("{0} mit Allergien", r.dining.today_allergies) : "")},
    {k:"tickets", l:tf("Offene Meldungen"), v:r.tickets.open, s:r.tickets.urgent ? tf("{0} dringend", r.tickets.urgent) : tf("nichts Dringendes"), warn:r.tickets.urgent>0},
  ].filter(t=>has(t.k)) : [];
  return (
    <div className="today-overview" style={{marginBottom:18}}>
      <div style={{display:"flex",alignItems:"baseline",gap:10,flexWrap:"wrap",marginBottom:10}}>
        <h2 className="ui-h" style={{fontFamily:"Fraunces, serif",fontSize:21,fontWeight:500,margin:0}}>{hello}</h2>
        <span style={{fontSize:13,color:INK_MUTED}}>{new Date().toLocaleDateString(UI_LOCALE,{weekday:"long",day:"numeric",month:"long"})}</span>
      </div>
      {!d && <div style={{fontSize:13,color:INK_MUTED}}>{tf("Lädt…")}</div>}
      {tiles.length>0 && <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(150px, 1fr))",gap:10}}>
        {tiles.map(t=>(
          <button key={t.k} type="button" onClick={()=>onOpen(t.k)} className="today-tile"
            style={{textAlign:"start",background:CARD,border:`1px solid ${BORDER}`,borderRadius:10,padding:"12px 14px",cursor:"pointer",color:INK,font:"inherit"}}>
            <div style={{fontSize:12.5,color:INK_MUTED}}>{t.l}</div>
            <div style={{fontSize:24,fontWeight:600,lineHeight:1.25,color:t.warn?BAD:INK}}>{t.v}</div>
            {t.s && <div style={{fontSize:12,color:t.warn?BAD:INK_MUTED}}>{t.s}</div>}
          </button>))}
      </div>}
    </div>
  );
}

// „Heute im Haus“: Spa-Termine, Tische, Arrangements und VIP-Anreisen nach Uhrzeit (jede Rolle sieht nur ihre Bereiche)
const TL_KIND = {spa:{l:"Spa", tab:"spa", c:"#7A5A22", bg:"#F1E7D3"}, table:{l:"Tisch", tab:"dining", c:"#2F5D8A", bg:"#E3EDF7"},
  package:{l:"Arrangement", tab:"spa", c:"#5B4A82", bg:"#ECE7F6"}, vip:{l:"VIP-Anreise", tab:"arrivals", c:"#1C2430", bg:"#E4DFD3"}};
function TodayTimeline({hotel, api, nav, onOpen}){
  const [d,setD] = useState(null);
  useEffect(()=>{ let on = true; setD(null);
    api("/api/hotels/"+hotel.id+"/today").then(r=>{ if(on) setD(r); }).catch(()=>{ if(on) setD({items:[]}); });
    return ()=>{ on = false; }; },[hotel.id]);
  if(!d || !d.items || !d.items.length) return null;
  const has = (k) => nav.some(n=>n.key===k);
  const hm = (m) => m==null ? "–" : String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
  return (
    <Card style={{marginBottom:14}}>
      <b><Icon n="clock" /> {tf("Heute im Haus")}</b>
      <div style={{marginTop:6}}>
        {d.items.map((x,i)=>{ const k = TL_KIND[x.kind] || TL_KIND.spa; const go = has(k.tab) ? ()=>onOpen(k.tab) : null;
          const text = [x.title, x.guest].filter(Boolean).join(" · ");
          const extra = [x.persons>1 ? tf("{0} Pers.", x.persons) : "", x.room ? tf("Zi. {0}", x.room) : "", x.allergies ? tf("Allergien") : "", x.status==="angefragt" ? tf("Angefragt") : ""].filter(Boolean).join(" · ");
          return (
            <div key={i} {...(go ? pressable(go) : {})} style={{display:"flex",gap:10,alignItems:"center",padding:"8px 0",borderTop:i?`1px solid ${BORDER}`:"none",cursor:go?"pointer":"default",fontSize:13.5}}>
              <span style={{width:44,color:INK_MUTED,fontVariantNumeric:"tabular-nums"}}>{hm(x.min)}</span>
              <span style={{flex:1,minWidth:0}}><span data-no-i18n="">{text}</span>{extra && <span style={{color:x.allergies?BAD:INK_MUTED,fontSize:12.5}}> · {extra}</span>}</span>
              <span style={{fontSize:11.5,padding:"2px 8px",borderRadius:5,background:k.bg,color:k.c,whiteSpace:"nowrap"}}>{tf(k.l)}</span>
            </div>); })}
      </div>
    </Card>
  );
}

// Handy: Arbeitsbereiche als Kacheln auf der Startseite (am Computer ausgeblendet)
function WorkspaceTiles({nav, hotel, onOpen}){
  const groups = wsGroups(nav, hotel).filter(g=>g.key!=="today");
  if(groups.length<2) return null;
  return (
    <div className="ws-tiles no-print" style={{gridTemplateColumns:"repeat(3, minmax(0, 1fr))",gap:8,marginBottom:16}}>
      {groups.map(g=>(
        <button key={g.key} type="button" onClick={()=>onOpen(wsLastTab(g))}
          style={{background:CARD,border:`1px solid ${BORDER}`,borderRadius:12,padding:"12px 6px",display:"flex",flexDirection:"column",alignItems:"center",gap:6,cursor:"pointer",color:INK,font:"inherit",fontSize:12.5,lineHeight:1.25,textAlign:"center"}}>
          <span style={{color:BRASS}}><Icon n={g.icon} size={22} /></span>{tf(g.label)}
        </button>))}
    </div>
  );
}

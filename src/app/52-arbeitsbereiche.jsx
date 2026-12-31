// ============================================================ Arbeitsbereiche: 8 Bereiche in der Seitenleiste, Reiter oben
// Statt aller Menüpunkte zeigt die Seitenleiste nur noch die Arbeitsbereiche. Welche Reiter jemand sieht, bestimmt weiter
// navFor() (Rolle, Abteilungen, ausgeschaltete Module) – hier wird nur gruppiert. Nur Funktions-Deklarationen (gehoben),
// weil diese Datei nach 21-app.jsx eingebunden wird.

function wsList(hotel){
  const list = [
    {key:"today", label:"Heute", icon:"sun", tabs:["dashboard","director","mine","frontdesk","logbook","checklists","chat","emergency"]},
    {key:"opening", label:"Eröffnung", icon:"flag", tabs:["tasks","timeline","milestones","risks","budget","staff","equipment","permits","simulator","twin","benchmark","waitlist","season"]},
    {key:"team", label:"Team", icon:"users", tabs:["roster","time","sick","recruiting","probation","apprentices","trainings","academy","instructions","staffdocs","myself","housing","uniforms","staffmeals","pulse","wagecheck","network","firstaid"]},
    {key:"house", label:"Haus & Technik", icon:"wrench", tabs:["rooms","tickets","patrols","keys","assets","incidents","lostfound","laundry","minibar","energy","peaks","sustainability","capex"]},
    {key:"guests", label:"Gäste", icon:"concierge", tabs:["pmsplan","reservations","inbox","groups","journey","guestprofiles","arrivals","guestchat","feedback","reviews","guest-protection","queue","accessibility","letters","events","cityevents","roomcats"]},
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

// Pfeil nach unten für die Klappmenüs der oberen Leiste
function Chevron({open}){
  return <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" style={{transition:"transform .15s",transform:open?"rotate(180deg)":"none",flexShrink:0}}>
    <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

// Klappmenü der oberen Leiste: schließt bei Klick daneben, bei Esc (Fokus zurück zum Knopf) und wenn der Fokus es verlässt.
// Liegt „fixed“ unter dem Knopf, damit es in der waagrecht scrollbaren Leiste (Handy) nicht abgeschnitten wird.
function TopMenu({id, label, active, openId, setOpenId, width, align, ariaLabel, children}){
  const btnRef = React.useRef(null), boxRef = React.useRef(null);
  const open = openId===id;
  const [pos,setPos] = useState(null);
  useEffect(()=>{
    if(!open) return;
    const r = btnRef.current.getBoundingClientRect(), vw = window.innerWidth, w = Math.min(width, vw-16);
    let left = align==="end" ? r.right-w : r.left; left = Math.max(8, Math.min(left, vw-w-8));
    setPos({top:r.bottom+6, left, width:w});
    const away = (e) => { if(!btnRef.current.contains(e.target) && !(boxRef.current && boxRef.current.contains(e.target))) setOpenId(null); };
    const key = (e) => { if(e.key==="Escape" && !document.querySelector('[role="dialog"]')){ setOpenId(null); btnRef.current && btnRef.current.focus(); } };
    const shut = () => setOpenId(null);
    document.addEventListener("mousedown", away); document.addEventListener("touchstart", away); document.addEventListener("keydown", key); window.addEventListener("resize", shut);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("touchstart", away); document.removeEventListener("keydown", key); window.removeEventListener("resize", shut); };
  },[open]);
  const blur = (e) => { const to = e.relatedTarget; if(to && !btnRef.current.contains(to) && !(boxRef.current && boxRef.current.contains(to)) && !to.closest('[role="dialog"]')) setOpenId(null); };
  return (
    <div style={{position:"relative",flexShrink:0}} onBlur={blur}>
      <button ref={btnRef} type="button" className="topnav-btn" aria-expanded={open} aria-controls={"menu-"+id} aria-label={ariaLabel}
        onClick={()=>setOpenId(open ? null : id)}
        style={{font:"inherit",display:"flex",alignItems:"center",gap:6,background:active||open?BRASS_SOFT:"transparent",color:active?BRASS:INK,fontWeight:active?600:500,
          border:"none",borderRadius:8,padding:"8px 11px",cursor:"pointer",whiteSpace:"nowrap",fontSize:14}}>
        {label}<Chevron open={open} />
      </button>
      {open && pos && <div ref={boxRef} id={"menu-"+id} className="topnav-menu"
        style={{position:"fixed",top:pos.top,left:pos.left,width:pos.width,maxHeight:"calc(100vh - "+(pos.top+16)+"px)",overflowY:"auto",zIndex:120,
          background:CARD,border:`1px solid ${BORDER}`,borderRadius:12,boxShadow:"0 12px 32px rgba(15,23,42,0.14)",padding:6}}>
        {children}
      </div>}
    </div>
  );
}

// Obere Leiste: Arbeitsbereiche als Klappmenüs (Pfeil nach unten öffnet die Reiter), danach die eigenen Favoriten
function TopNav({nav, tab, onOpen, hotel}){
  const [favs] = useStoredList(LS_NAV_FAVS);
  const [openId,setOpenId] = useState(null);
  const groups = wsGroups(nav, hotel);
  const current = groups.find(g=>g.items.some(n=>n.key===tab));
  const favItems = favs.map(k=>nav.find(n=>n.key===k)).filter(Boolean);
  const go = (k) => { setOpenId(null); onOpen(k); };
  const list = (items, single) => (
    <ul style={{listStyle:"none",margin:0,padding:0,display:"grid",gridTemplateColumns:items.length>9 && !single?"repeat(2, minmax(0, 1fr))":"1fr",gap:2}}>
      {items.map(n=><li key={n.key}>
        <button type="button" className="topnav-link" aria-current={n.key===tab ? "page" : undefined} onClick={()=>go(n.key)}
          style={{font:"inherit",display:"block",width:"100%",textAlign:"start",background:n.key===tab?BRASS_SOFT:"transparent",color:n.key===tab?BRASS:INK,fontWeight:n.key===tab?600:400,
            border:"none",borderRadius:8,padding:"9px 12px",fontSize:14,cursor:"pointer"}}>{n.label}</button>
      </li>)}
    </ul>
  );
  return (
    <React.Fragment>
      <div className="ws-nav topnav-wide" style={{display:"flex",alignItems:"center",flexWrap:"wrap",gap:2}}>
        {groups.map(g=><TopMenu key={g.key} id={g.key} label={tf(g.label)} active={current===g} openId={openId} setOpenId={setOpenId} width={g.items.length>9?460:260}>
          {list(g.items)}
        </TopMenu>)}
        {favItems.length>0 && <TopMenu id="favs" label={tf("Favoriten")} active={false} openId={openId} setOpenId={setOpenId} width={favItems.length>9?460:260}>
          {list(favItems)}
        </TopMenu>}
      </div>
      <div className="topnav-compact">
        <TopMenu id="all" label={tf("Menü")} active={false} openId={openId} setOpenId={setOpenId} width={340}>
          <CompactNav groups={favItems.length ? [...groups, {key:"favs", label:"Favoriten", items:favItems}] : groups} current={current} tab={tab} list={list} />
        </TopMenu>
      </div>
    </React.Fragment>
  );
}

// Handy und Tablet: ein Menü, darin die Bereiche zum Aufklappen (der aktuelle ist offen)
function CompactNav({groups, current, tab, list}){
  const [exp,setExp] = useState(current ? current.key : null);
  return (
    <div>
      {groups.map(g=>{ const on = exp===g.key; return (
        <div key={g.key}>
          <button type="button" className="topnav-link" aria-expanded={on} onClick={()=>setExp(on ? null : g.key)}
            style={{font:"inherit",display:"flex",alignItems:"center",justifyContent:"space-between",width:"100%",textAlign:"start",background:"transparent",
              color:current===g?BRASS:INK,fontWeight:600,border:"none",borderRadius:8,padding:"11px 12px",fontSize:15,cursor:"pointer"}}>
            <span>{tf(g.label)}</span><Chevron open={on} />
          </button>
          {on && <div style={{padding:"0 0 6px 10px"}}>{list(g.items, true)}</div>}
        </div>
      ); })}
    </div>
  );
}

// Konto-Menü rechts oben: Organisation, Hotel wechseln, App installieren, Abmelden
function AccountMenu({orgs, orgId, onSwitch, onLeaveHotel, onLogout}){
  const [openId,setOpenId] = useState(null);
  const item = {display:"block",width:"100%",textAlign:"start",background:"transparent",color:INK,border:"none",borderRadius:8,padding:"9px 12px",font:"inherit",fontSize:14,cursor:"pointer"};
  return (
    <TopMenu id="account" label={tf("Konto")} active={false} openId={openId} setOpenId={setOpenId} width={260} align="end">
      <div style={{padding:"8px 12px 4px"}}><OrgSwitcher orgs={orgs} orgId={orgId} onSwitch={(id)=>{ setOpenId(null); onSwitch(id); }} /></div>
      <button type="button" className="topnav-link" style={item} onClick={()=>{ setOpenId(null); onLeaveHotel(); }}>{tf("Hotel wechseln")}</button>
      <div style={{padding:"4px 12px"}}><InstallAppButton /></div>
      <div style={{borderTop:`1px solid ${BORDER}`,margin:"6px 0"}}></div>
      <button type="button" className="topnav-link" style={{...item,color:INK_MUTED}} onClick={()=>{ setOpenId(null); onLogout(); }}>{tf("Abmelden")}</button>
    </TopMenu>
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
        <h2 className="ui-h" style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:21,fontWeight:500,margin:0}}>{hello}</h2>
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
const TL_KIND = {spa:{l:"Spa", tab:"spa", c:"#6B4BA1", bg:"#EEE7F7"}, table:{l:"Tisch", tab:"dining", c:"#2F5D8A", bg:"#E3EDF7"},
  package:{l:"Arrangement", tab:"spa", c:"#5B4A82", bg:"#ECE7F6"}, vip:{l:"VIP-Anreise", tab:"arrivals", c:"#0F172A", bg:"#E2E8F0"}};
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

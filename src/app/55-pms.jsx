// ============================================================ Paket 051: PMS Etappe 1 – Belegungsplan, Reservierungen, Zimmerkategorien
const PMS_STATUS = {
  "angefragt":   {label:"Angefragt",   fg:WARN_TEXT, bg:WARN_SOFT,  bar:"#FED7AA"},
  "bestätigt":   {label:"Bestätigt",   fg:INK,       bg:BRASS_SOFT, bar:"#BFDBFE"},
  "eingecheckt": {label:"Eingecheckt", fg:GOOD_TEXT, bg:GOOD_SOFT,  bar:"#A9CDB8"},
  "ausgecheckt": {label:"Ausgecheckt", fg:INK_MUTED, bg:PAPER,      bar:"#CBD5E1"},
  "storniert":   {label:"Storniert",   fg:BAD,       bg:BAD_SOFT,   bar:"#EDC6C1"},
  "no_show":     {label:"Nicht erschienen", fg:BAD,  bg:BAD_SOFT,   bar:"#EDC6C1"},
};
const pmsAddDays = (iso, n) => { const d = new Date(iso+"T12:00:00Z"); d.setUTCDate(d.getUTCDate()+n); return d.toISOString().slice(0,10); };
const pmsNights = (a, b) => Math.round((Date.parse(b+"T12:00:00Z")-Date.parse(a+"T12:00:00Z"))/86400000);
const pmsToday = () => { const d = new Date(); return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10); };
const pmsDay = (iso, opt) => new Date(iso+"T12:00:00Z").toLocaleDateString(UI_LOCALE, opt || {weekday:"short", day:"2-digit", month:"2-digit"});
// Schreiben: Admin, Gesamtleitung (Leitung ohne Abteilung) und das Team der Rezeption – wie die Datenbank (Migration 051)
const pmsLead = (role, myDepts) => role==="admin" || (role==="manager" && !(myDepts||[]).length) || (role!=="viewer" && (myDepts||[]).includes("Rezeption & Empfang"));

// Hinweis, solange das Hotel ein fremdes PMS nutzt; Admin kann umschalten
function PmsGate({hotel, api, role, onHotel, children}){
  const [busy,setBusy] = useState(false); const [err,setErr] = useState("");
  if(hotel.pms_mode==="intern") return children;
  const on = async () => {
    if(!window.confirm(tf("Ouverture als PMS für dieses Hotel einschalten? Reservierungen, Belegungsplan sowie Check-in und Check-out laufen dann hier. Eine bestehende Mews- oder Webhook-Anbindung sollte danach getrennt werden."))) return;
    setBusy(true); setErr("");
    try { const r = await api("/api/hotels/"+hotel.id+"/pms-mode","PUT",{mode:"intern"}); onHotel && onHotel({...hotel, pms_mode:r.pms_mode}); } catch(e){ setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Card style={{maxWidth:640}}>
      <h2 className="ui-h" style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:20,fontWeight:600,margin:"0 0 6px"}}>{tf("Reservierungen in Ouverture")}</h2>
      <p style={{fontSize:14,color:INK_MUTED,margin:"0 0 12px"}}>{tf("Für Häuser ohne eigenes PMS: Zimmerkategorien, Reservierungen, Belegungsplan, Zimmerzuteilung sowie Check-in und Check-out – direkt verbunden mit Housekeeping, Meldeschein und Ortstaxe. Rechnungen und Kasse folgen in einer späteren Ausbaustufe.")}</p>
      <p style={{fontSize:13,color:INK_MUTED,margin:"0 0 12px"}}>{tf("Hotels mit Mews oder einem anderen PMS behalten ihr System – die Anbindung unter Schnittstellen bleibt bestehen.")}</p>
      {err && <ErrorText>{err}</ErrorText>}
      {role==="admin" ? <button className="btn-primary" disabled={busy} onClick={on}>{tf("Ouverture als PMS einschalten")}</button>
        : <div style={{fontSize:13,color:INK_MUTED}}>{tf("Einschalten kann die Hotelleitung (Admin).")}</div>}
    </Card>
  );
}

// ---------------------------------------------------------- Formular (Dialog)
function PmsReservationDialog({hotel, api, initial, categories, rooms, onClose, onSaved}){
  const isNew = !initial.id;
  const [f,setF] = useState(()=>({guest_name:"", email:"", phone:"", adults:2, children:0, price_total:"", deposit_amount:"", deposit_paid:false, notes:"", source:"telefon", status:"bestätigt", category_id:"", room_id:"", ...initial,
    price_total: initial.price_total==null ? "" : String(initial.price_total), deposit_amount: initial.deposit_amount==null ? "" : String(initial.deposit_amount)}));
  const [err,setErr] = useState(""); const [busy,setBusy] = useState(false);
  const ref = useDialog(onClose);
  const set = (k,v) => setF(x=>({...x,[k]:v}));
  const n = f.arrival && f.departure ? pmsNights(f.arrival, f.departure) : 0;
  const cat = categories.find(c=>c.id===f.category_id);
  const roomChoices = rooms.filter(r=>!f.category_id || r.category_id===f.category_id);
  const save = async (force) => {
    setBusy(true); setErr("");
    const body = {guest_name:f.guest_name, email:f.email, phone:f.phone, arrival:f.arrival, departure:f.departure, adults:f.adults, children:f.children,
      category_id:f.category_id||null, room_id:f.room_id||null, ...(groups ? {company_id:f.company_id||null, allotment_id:f.allotment_id||null} : {}), price_total:f.price_total, deposit_amount:f.deposit_amount, deposit_paid:f.deposit_paid, notes:f.notes, source:f.source, force:!!force};
    if(isNew) body.status = f.status;
    try {
      const r = isNew ? await api("/api/hotels/"+hotel.id+"/reservations","POST",body) : await api("/api/reservations/"+initial.id,"PATCH",body);
      onSaved(r);
    } catch(e){
      if(/ausgebucht/.test(e.message) && !force && window.confirm(tf("Die Kategorie ist an mindestens einem Tag ausgebucht. Trotzdem speichern (Überbuchung)?"))) { setBusy(false); return save(true); }
      setErr(e.message);
    } finally { setBusy(false); }
  };
  // Migration 055: Firmen und Kontingente (fehlen sie, bleiben die Felder weg)
  const [groups,setGroups] = useState(null);
  useEffect(()=>{ Promise.all([api("/api/hotels/"+hotel.id+"/companies"), api("/api/hotels/"+hotel.id+"/allotments")]).then(([c,a])=>setGroups({companies:c.filter(x=>x.active||x.id===initial.company_id), allots:a.filter(x=>x.status!=="storniert"||x.id===initial.allotment_id)})).catch(()=>setGroups(null)); },[api, hotel.id]);
  // Preisvorschlag aus Richtpreis, Saisons und Wochenend-Aufschlag (Server rechnet)
  const [quoteRaw,setQuote] = useState(null); let quote = quoteRaw;
  useEffect(()=>{ setQuote(null); if(!f.category_id || !f.arrival || !f.departure || f.departure<=f.arrival) return;
    const t = setTimeout(()=>api("/api/hotels/"+hotel.id+"/pms/quote?category="+f.category_id+"&arrival="+f.arrival+"&departure="+f.departure).then(setQuote).catch(()=>{}), 250); return ()=>clearTimeout(t); },[api, hotel.id, f.category_id, f.arrival, f.departure]);
  const gAl = groups && f.allotment_id ? groups.allots.find(a=>a.id===f.allotment_id) : null, gCo = groups && f.company_id ? groups.companies.find(c=>c.id===f.company_id) : null;
  const gNight = f.category_id ? (gAl?.prices?.[f.category_id] ?? gCo?.rates?.[f.category_id] ?? null) : null;
  const gTotal = gNight!=null && n>0 ? Math.round(gNight*n*100)/100 : (gCo?.discount_pct && quote && quote.total!=null ? Math.round(quote.total*(1-gCo.discount_pct/100)*100)/100 : null);
  if(gTotal!=null) quote = {...(quote||{}), total:gTotal, group:true};
  const priceHint = quote && quote.total!=null ? (quote.group ? tf("Gruppen- bzw. Firmenpreis: {0}", moneyOf(hotel)(quote.total)) : tf("Preis laut Preisliste: {0}", moneyOf(hotel)(quote.total))) + (quote.min_nights>1 && n<quote.min_nights ? " · "+tf("Mindestaufenthalt in dieser Saison: {0} Nächte", quote.min_nights) : "") : null;
  return (
    <div className="no-print" onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(20,24,31,0.45)",zIndex:200,display:"flex",justifyContent:"center",alignItems:"flex-start",padding:"6vh 14px 14px",overflowY:"auto"}}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={isNew ? tf("Neue Reservierung") : tf("Reservierung bearbeiten")} tabIndex={-1} onClick={e=>e.stopPropagation()}
        style={{outline:"none",background:CARD,width:"100%",maxWidth:620,borderRadius:12,boxShadow:"0 20px 60px rgba(0,0,0,0.25)",border:`1px solid ${BORDER}`,padding:"18px 20px"}}>
        <h2 className="ui-h" style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:19,fontWeight:600,margin:"0 0 12px"}}>{isNew ? tf("Neue Reservierung") : tf("Reservierung {0}", initial.ref||"")}</h2>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(170px, 1fr))",gap:"0 12px"}}>
          <Field label={tf("Name des Gastes")}><input className="input" value={f.guest_name} onChange={e=>set("guest_name",e.target.value)} autoComplete="off" /></Field>
          <Field label={tf("E-Mail")}><input className="input" type="email" value={f.email||""} onChange={e=>set("email",e.target.value)} /></Field>
          <Field label={tf("Telefon")}><input className="input" type="tel" value={f.phone||""} onChange={e=>set("phone",e.target.value)} /></Field>
          <Field label={tf("Anreise")}><input className="input" type="date" value={f.arrival||""} onChange={e=>{ const a=e.target.value; setF(x=>({...x, arrival:a, departure: x.departure && x.departure>a ? x.departure : pmsAddDays(a,1)})); }} /></Field>
          <Field label={tf("Abreise")}><input className="input" type="date" min={f.arrival ? pmsAddDays(f.arrival,1) : undefined} value={f.departure||""} onChange={e=>set("departure",e.target.value)} /></Field>
          <Field label={tf("Erwachsene")}><input className="input" type="number" min="1" max="20" value={f.adults} onChange={e=>set("adults",e.target.value)} /></Field>
          <Field label={tf("Kinder")}><input className="input" type="number" min="0" max="10" value={f.children} onChange={e=>set("children",e.target.value)} /></Field>
          <Field label={tf("Zimmerkategorie")}><select className="input" value={f.category_id||""} onChange={e=>setF(x=>({...x, category_id:e.target.value, room_id: x.room_id && rooms.find(r=>r.id===x.room_id)?.category_id!==e.target.value && e.target.value ? "" : x.room_id}))}>
            <option value="">{tf("– ohne –")}</option>{categories.filter(c=>c.active!==false || c.id===f.category_id).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          <Field label={tf("Zimmer")}><select className="input" value={f.room_id||""} onChange={e=>set("room_id",e.target.value)}>
            <option value="">{tf("– noch nicht zugeteilt –")}</option>{roomChoices.map(r=><option key={r.id} value={r.id}>{tf("Zimmer {0}", r.number)}</option>)}</select></Field>
          <Field label={tf("Preis gesamt")}><input className="input" inputMode="decimal" value={f.price_total} onChange={e=>set("price_total",e.target.value)} placeholder={quote && quote.total!=null ? String(quote.total) : ""} /></Field>
          <Field label={tf("Anzahlung")}><input className="input" inputMode="decimal" value={f.deposit_amount} onChange={e=>set("deposit_amount",e.target.value)} /></Field>
          <Field label={tf("Herkunft")}><select className="input" value={f.source} onChange={e=>set("source",e.target.value)}>
            {[["telefon","Telefon"],["mail","E-Mail"],["hand","Persönlich"],["online","Online"],...(f.source==="kanal" ? [["kanal","Kanal"]] : [])].map(([v,l])=><option key={v} value={v}>{v==="kanal" && initial.channel_name ? initial.channel_name : tf(l)}</option>)}</select></Field>
          {groups && (groups.companies.length>0 || f.company_id) && <Field label={tf("Firma")}><select className="input" value={f.company_id||""} onChange={e=>set("company_id",e.target.value)}>
            <option value="">{tf("– ohne –")}</option>{groups.companies.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>}
          {groups && (groups.allots.length>0 || f.allotment_id) && <Field label={tf("Kontingent")}><select className="input" value={f.allotment_id||""} onChange={e=>{ const a = groups.allots.find(x=>x.id===e.target.value); setF(x=>({...x, allotment_id:e.target.value, company_id: a?.company_id || x.company_id, arrival: x.arrival || a?.arrival || "", departure: x.departure || a?.departure || ""})); }}>
            <option value="">{tf("– ohne –")}</option>{groups.allots.filter(a=>!f.category_id || a.rooms?.[f.category_id] || a.id===f.allotment_id).map(a=><option key={a.id} value={a.id}>{a.name} ({fmtDate(a.arrival)})</option>)}</select></Field>}
          {isNew && <Field label={tf("Status")}><select className="input" value={f.status} onChange={e=>set("status",e.target.value)}>
            <option value="bestätigt">{tf("Bestätigt")}</option><option value="angefragt">{tf("Angefragt")}</option></select></Field>}
        </div>
        <label style={{display:"flex",gap:8,alignItems:"center",fontSize:13.5,margin:"2px 0 10px"}}><input type="checkbox" checked={!!f.deposit_paid} onChange={e=>set("deposit_paid",e.target.checked)} /> {tf("Anzahlung erhalten")}</label>
        <Field label={tf("Notizen")}><textarea className="input" rows={2} value={f.notes||""} onChange={e=>set("notes",e.target.value)} /></Field>
        {n>0 && <div style={{fontSize:13,color:INK_MUTED,margin:"4px 0 8px"}}>{tfNights(n)}{priceHint ? " · "+priceHint : ""}{quote && quote.total!=null && String(f.price_total||"").trim()==="" ? <> · <button type="button" style={{...linkBtn,padding:0}} onClick={()=>set("price_total",String(quote.total))}>{tf("übernehmen")}</button></> : null}</div>}
        {err && <ErrorText>{err}</ErrorText>}
        <div style={{display:"flex",gap:8,justifyContent:"flex-end",marginTop:8}}>
          <button style={smallBtn} onClick={onClose}>{tf("Abbrechen")}</button>
          <button className="btn-primary" disabled={busy || !f.guest_name.trim() || !f.arrival || !f.departure} onClick={()=>save(false)}>{busy ? tf("Speichert…") : tf("Speichern")}</button>
        </div>
      </div>
    </div>
  );
}

// Aktionen zu einer Reservierung (Seitenblatt)
function PmsReservationActions({r, rooms, api, hotel, onEdit, onChanged, onClose}){
  const [err,setErr] = useState(""); const [msg,setMsg] = useState(""); const [busy,setBusy] = useState(false); const [folio,setFolio] = useState(false);
  const ref = useDialog(onClose, !folio);
  if(folio) return <PmsFolioDialog r={r} api={api} hotel={hotel} onClose={()=>{ setFolio(false); onChanged({}); }} />;
  const st = PMS_STATUS[r.status] || PMS_STATUS["bestätigt"];
  const room = rooms.find(x=>x.id===r.room_id);
  const today = pmsToday();
  const act = async (path, body, method="POST", ask) => {
    if(ask && !window.confirm(ask)) return;
    setBusy(true); setErr(""); setMsg("");
    try { const x = await api(path, method, body); if(x && x.warning) setMsg(tf(x.warning)); onChanged(x); } catch(e){ setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <div className="no-print" onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(20,24,31,0.35)",zIndex:200,display:"flex",justifyContent:"flex-end"}}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={tf("Reservierung {0}", r.ref||"")} tabIndex={-1} onClick={e=>e.stopPropagation()}
        style={{outline:"none",background:CARD,width:"100%",maxWidth:380,height:"100%",overflowY:"auto",boxShadow:"-12px 0 40px rgba(0,0,0,0.18)",padding:"18px 20px"}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
          <b style={{fontSize:17,flex:1}} data-no-i18n="">{r.guest_name}</b>
          <button style={linkBtn} onClick={onClose} aria-label={tf("Schließen")}>✕</button>
        </div>
        <div style={{fontSize:13,color:INK_MUTED,marginBottom:10}} data-no-i18n="">{r.ref} · <Pill color={st.fg} bg={st.bg}>{tf(st.label)}</Pill>{r.channel_name ? <> · <Pill color={BRASS_TEXT} bg={BRASS_SOFT}>{r.channel_name}</Pill></> : null}</div>
        <div style={{fontSize:14,lineHeight:1.7}}>
          <div>{pmsDay(r.arrival,{weekday:"short",day:"2-digit",month:"short"})} – {pmsDay(r.departure,{weekday:"short",day:"2-digit",month:"short"})} · {tfNights(pmsNights(r.arrival,r.departure))}</div>
          <div>{tf("{0} Erwachsene", r.adults)}{r.children ? " · "+tf("{0} Kinder", r.children) : ""}</div>
          <div>{room ? tf("Zimmer {0}", room.number) : <span style={{color:WARN_TEXT}}>{tf("Noch kein Zimmer zugeteilt")}</span>}</div>
          {r.notes && <div style={{color:INK_MUTED,whiteSpace:"pre-wrap"}} data-no-i18n="">{r.notes}</div>}
        </div>
        {msg && <div style={{fontSize:13,color:WARN_TEXT,marginTop:8}}>{msg}</div>}
        {err && <ErrorText>{err}</ErrorText>}
        <div style={{display:"flex",flexDirection:"column",gap:8,marginTop:14}}>
          {["angefragt","bestätigt"].includes(r.status) && !r.room_id && <button className="btn-primary" disabled={busy} onClick={()=>act("/api/reservations/"+r.id+"/assign")}>{tf("Zimmer automatisch zuteilen")}</button>}
          {["angefragt","bestätigt"].includes(r.status) && r.room_id && r.arrival<=today && <button className="btn-primary" disabled={busy} onClick={()=>act("/api/reservations/"+r.id+"/checkin")}>{tf("Einchecken")}</button>}
          {r.status==="eingecheckt" && <button className="btn-primary" disabled={busy} onClick={()=>act("/api/reservations/"+r.id+"/checkout", undefined, "POST", r.departure>today ? tf("Gast reist vorzeitig ab? Die Abreise wird auf heute gesetzt.") : null)}>{tf("Auschecken")}</button>}
          {r.status==="angefragt" && <button style={smallBtn} disabled={busy} onClick={()=>act("/api/reservations/"+r.id,{status:"bestätigt"},"PATCH")}>{tf("Bestätigen")}</button>}
          {r.status!=="storniert" && hotel && <button style={smallBtn} disabled={busy} onClick={()=>setFolio(true)}>{tf("Gästerechnung (Folio)")}</button>}
          {!["ausgecheckt","storniert","no_show"].includes(r.status) && <button style={smallBtn} disabled={busy} onClick={onEdit}>{tf("Bearbeiten")}</button>}
          {r.status==="eingecheckt" && r.arrival_guest_id && <div style={{fontSize:12.5,color:INK_MUTED}}>{tf("Meldeschein und Online-Check-in findest du unter Gäste → Anreisen.")}</div>}
          {["angefragt","bestätigt"].includes(r.status) && r.arrival<=today && <button style={smallBtn} disabled={busy} onClick={()=>act("/api/reservations/"+r.id,{status:"no_show"},"PATCH",tf("Als „nicht erschienen“ markieren?"))}>{tf("Nicht erschienen")}</button>}
          {["angefragt","bestätigt"].includes(r.status) && <button style={{...smallBtn,color:BAD}} disabled={busy} onClick={()=>{ const why = window.prompt(tf("Grund der Stornierung (optional):")); if(why===null) return; act("/api/reservations/"+r.id,{status:"storniert", cancel_reason:why},"PATCH"); }}>{tf("Stornieren")}</button>}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------- Belegungsplan
function PmsPlanView({hotel, api, role, myDepts, onHotel}){
  const [from,setFrom] = useState(()=>pmsAddDays(pmsToday(),-1));
  const [days,setDays] = useState(()=>window.innerWidth<700 ? 7 : 14);
  const [d,setD] = useState(null); const [err,setErr] = useState("");
  const [edit,setEdit] = useState(null); const [sel,setSel] = useState(null);
  const lead = pmsLead(role, myDepts);
  const load = useCallback(()=>{ api("/api/hotels/"+hotel.id+"/pms/grid?from="+from+"&days="+days).then(r=>{ setD(r); setErr(""); }).catch(e=>setErr(e.message)); },[api, hotel.id, from, days]);
  useEffect(()=>{ if(hotel.pms_mode==="intern") load(); },[load, hotel.pms_mode]);
  const dates = Array.from({length:days},(_,i)=>pmsAddDays(from,i));
  const today = pmsToday();
  const rooms = (d && d.rooms) || [], cats = (d && d.categories) || [], list = (d && d.reservations) || [], blocks = (d && d.blocks) || [];
  const groups = [...cats.map(c=>({id:c.id, name:c.name, rooms:rooms.filter(r=>r.category_id===c.id)})), {id:"", name:tf("Ohne Kategorie"), rooms:rooms.filter(r=>!r.category_id || !cats.some(c=>c.id===r.category_id))}].filter(g=>g.rooms.length);
  const unassigned = list.filter(r=>!r.room_id && ["angefragt","bestätigt"].includes(r.status));
  const span = (a, b) => { const s = Math.max(0, pmsNights(from, a)), e = Math.min(days, pmsNights(from, b)); return e>s ? [s, e] : null; };
  const occ = (day) => list.filter(r=>["angefragt","bestätigt","eingecheckt"].includes(r.status) && r.arrival<=day && r.departure>day).length;
  const cols = `minmax(96px,120px) repeat(${days}, minmax(46px, 1fr))`;
  const openNew = (room, day) => lead && setEdit({arrival:day, departure:pmsAddDays(day,1), room_id:room ? room.id : "", category_id:room ? room.category_id||"" : ""});
  const after = (x) => { setEdit(null); setSel(x && x.id ? x : null); load(); };
  return (
    <PmsGate hotel={hotel} api={api} role={role} onHotel={onHotel}>
      <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap",marginBottom:10}}>
        <h2 className="ui-h" style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:20,fontWeight:600,margin:0,flex:1}}>{tf("Belegungsplan")}</h2>
        <button style={smallBtn} onClick={()=>setFrom(pmsAddDays(from,-days))} aria-label={tf("Zurück")}>‹</button>
        <button style={smallBtn} onClick={()=>setFrom(pmsAddDays(pmsToday(),-1))}>{tf("Heute")}</button>
        <button style={smallBtn} onClick={()=>setFrom(pmsAddDays(from,days))} aria-label={tf("Weiter")}>›</button>
        <select className="input" style={{width:"auto"}} value={days} onChange={e=>setDays(Number(e.target.value))} aria-label={tf("Zeitraum")}>
          <option value={7}>{tf("7 Tage")}</option><option value={14}>{tf("14 Tage")}</option><option value={31}>{tf("31 Tage")}</option></select>
        {lead && <button className="btn-primary" onClick={()=>openNew(null, today)}>{tf("+ Reservierung")}</button>}
      </div>
      {err && <ErrorText>{err}</ErrorText>}
      {!d && !err && <div style={{color:INK_MUTED}}>{tf("Lädt…")}</div>}
      {d && !rooms.length && <Card><div style={{fontSize:14}}>{tf("Noch keine Zimmer angelegt. Lege sie unter Haus & Technik → Zimmerstatus an (auch per Import) und ordne sie unter Zimmerkategorien zu.")}</div></Card>}
      {unassigned.length>0 && <Card style={{marginBottom:10,padding:"10px 14px"}}>
        <div style={{fontSize:13.5,fontWeight:600,marginBottom:6}}>{tf("Ohne Zimmer ({0})", unassigned.length)}</div>
        <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>{unassigned.map(r=><button key={r.id} style={{...smallBtn,background:(PMS_STATUS[r.status]||{}).bg}} onClick={()=>setSel(r)}>
          <span data-no-i18n="">{r.guest_name}</span> · {pmsDay(r.arrival,{day:"2-digit",month:"2-digit"})}–{pmsDay(r.departure,{day:"2-digit",month:"2-digit"})}{r.category_id && cats.find(c=>c.id===r.category_id) ? " · "+cats.find(c=>c.id===r.category_id).name : ""}</button>)}</div>
      </Card>}
      {rooms.length>0 && <Card style={{padding:0,overflowX:"auto"}}>
        <div role="grid" aria-label={tf("Belegungsplan")} style={{minWidth:120+days*46,fontSize:12.5}}>
          <div role="row" style={{display:"grid",gridTemplateColumns:cols,position:"sticky",top:0,background:PAPER,borderBottom:`1px solid ${BORDER}`,zIndex:2}}>
            <div role="columnheader" style={{padding:"6px 8px",fontWeight:600}}>{tf("Zimmer")}</div>
            {dates.map(dt=>{ const we = [0,6].includes(new Date(dt+"T12:00:00Z").getUTCDay());
              return <div key={dt} role="columnheader" style={{padding:"4px 2px",textAlign:"center",borderInlineStart:`1px solid ${BORDER}`,background:dt===today?BRASS_SOFT:we?"#F4F7FB":undefined,fontWeight:dt===today?700:500}}>
                <div>{pmsDay(dt,{weekday:"short"})}</div><div data-no-i18n="">{pmsDay(dt,{day:"2-digit",month:"2-digit"})}</div>
                <div style={{fontSize:11,color:INK_MUTED}} title={tf("Belegte Zimmer")}>{occ(dt)}/{rooms.length}</div></div>; })}
          </div>
          {groups.map(g=><React.Fragment key={g.id||"none"}>
            <div style={{padding:"5px 8px",fontSize:12,fontWeight:700,color:BRASS_TEXT,background:PAPER,borderBottom:`1px solid ${BORDER}`}}>{g.name}</div>
            {g.rooms.map(rm=>{
              const mine = list.filter(r=>r.room_id===rm.id && r.status!=="storniert");
              const bl = blocks.filter(b=>b.room_id===rm.id);
              return <div key={rm.id} role="row" style={{display:"grid",gridTemplateColumns:cols,gridTemplateRows:"34px",borderBottom:`1px solid ${BORDER}`}}>
                <div role="rowheader" style={{gridColumn:1,gridRow:1,padding:"0 8px",display:"flex",alignItems:"center",gap:6}}>
                  <b data-no-i18n="">{rm.number}</b>
                  <span title={tf(rm.status)} style={{width:8,height:8,borderRadius:99,background:rm.status==="Kontrolliert"||rm.status==="Sauber"?GOOD:rm.status==="Außer Betrieb"?BAD:WARN}} />
                </div>
                {dates.map((dt,i)=><div key={dt} role="gridcell" onClick={()=>openNew(rm, dt)} aria-label={lead ? tf("Neue Reservierung Zimmer {0} am {1}", rm.number, pmsDay(dt)) : undefined}
                  style={{gridColumn:i+2,gridRow:1,borderInlineStart:`1px solid ${BORDER}`,background:dt===today?"rgba(29,78,216,0.06)":undefined,cursor:lead?"pointer":"default"}} />)}
                {bl.map(b=>{ const s = span(b.date_from, b.date_to); if(!s) return null;
                  return <div key={b.id} title={b.reason||tf("Gesperrt")} style={{gridColumn:`${s[0]+2} / ${s[1]+2}`,gridRow:1,margin:"5px 2px",borderRadius:5,background:"repeating-linear-gradient(45deg,rgba(100,116,139,0.22),rgba(100,116,139,0.22) 6px,rgba(100,116,139,0.08) 6px,rgba(100,116,139,0.08) 12px)",fontSize:11.5,color:INK_MUTED,padding:"3px 6px",overflow:"hidden",whiteSpace:"nowrap",zIndex:1}}>{b.reason||tf("Gesperrt")}</div>; })}
                {mine.map(r=>{ const st = PMS_STATUS[r.status]||PMS_STATUS["bestätigt"];
                  // Balken von der Mitte des Anreisetags bis zur Mitte des Abreisetags (Abreisetag ist für die nächste Anreise frei)
                  const startsBefore = r.arrival < from, endsAfter = r.departure >= pmsAddDays(from,days);
                  const a0 = Math.max(0, pmsNights(from, r.arrival)), a1 = Math.min(days, pmsNights(from, r.departure)+1);
                  if(a1<=a0 || pmsNights(from, r.departure)<0) return null;
                  const s = [a0, a1], half = `calc(${50/(a1-a0)}% + 1px)`;
                  return <button key={r.id} onClick={()=>setSel(r)} title={`${r.guest_name} · ${r.ref||""} · ${tf(st.label)}`}
                    style={{gridColumn:`${s[0]+2} / ${s[1]+2}`,gridRow:1,margin:"4px 1px",marginInlineStart:startsBefore?0:half,marginInlineEnd:endsAfter?0:half,minWidth:0,
                      borderRadius:6,border:`1px solid ${st.fg}33`,background:st.bar,color:"#1B222D",fontSize:12,fontWeight:600,textAlign:"start",padding:"2px 6px",overflow:"hidden",whiteSpace:"nowrap",textOverflow:"ellipsis",cursor:"pointer",zIndex:1}}>
                    <span data-no-i18n="">{r.guest_name}</span>{r.adults+(r.children||0)>1 ? " · "+(r.adults+(r.children||0)) : ""}</button>; })}
              </div>; })}
          </React.Fragment>)}
        </div>
      </Card>}
      {d && rooms.length>0 && <div style={{display:"flex",gap:10,flexWrap:"wrap",fontSize:12,color:INK_MUTED,marginTop:8}}>
        {["angefragt","bestätigt","eingecheckt","ausgecheckt"].map(k=><span key={k} style={{display:"inline-flex",gap:5,alignItems:"center"}}><span style={{width:12,height:12,borderRadius:3,background:PMS_STATUS[k].bar}} />{tf(PMS_STATUS[k].label)}</span>)}
        {lead && <span>{tf("Klick auf ein freies Feld legt eine Reservierung an.")}</span>}
      </div>}
      {edit && <PmsReservationDialog hotel={hotel} api={api} initial={edit} categories={cats} rooms={rooms} onClose={()=>setEdit(null)} onSaved={after} />}
      {sel && !edit && <PmsReservationActions r={list.find(x=>x.id===sel.id) ? {...list.find(x=>x.id===sel.id), ...sel} : sel} rooms={rooms} api={api} hotel={hotel} onClose={()=>setSel(null)}
        onEdit={()=>setEdit(sel)} onChanged={(x)=>{ if(x && x.id) setSel(x); load(); }} />}
    </PmsGate>
  );
}

// ---------------------------------------------------------- Reservierungsliste
function PmsReservationsView({hotel, api, role, myDepts, onHotel}){
  const [q,setQ] = useState(""); const [view,setView] = useState("arrivals");
  const [list,setList] = useState(null); const [err,setErr] = useState("");
  const [grid,setGrid] = useState({categories:[], rooms:[]});
  const [edit,setEdit] = useState(null); const [sel,setSel] = useState(null);
  const today = pmsToday(), lead = pmsLead(role, myDepts);
  const load = useCallback(()=>{
    const p = view==="arrivals" ? "from="+today+"&to="+today : view==="inhouse" ? "status=eingecheckt" : view==="departures" ? "from="+today+"&to="+pmsAddDays(today,60) : "from="+pmsAddDays(today,-30);
    api("/api/hotels/"+hotel.id+"/reservations?"+p+(q.trim() ? "&q="+encodeURIComponent(q.trim()) : "")).then(r=>{
      let x = r;
      if(view==="arrivals") x = r.filter(v=>v.arrival===today && ["angefragt","bestätigt","eingecheckt"].includes(v.status));
      if(view==="departures") x = r.filter(v=>v.departure===today && ["eingecheckt","ausgecheckt"].includes(v.status));
      setList(x); setErr("");
    }).catch(e=>setErr(e.message));
  },[api, hotel.id, view, q, today]);
  useEffect(()=>{ if(hotel.pms_mode!=="intern") return; const t = setTimeout(load, 250); return ()=>clearTimeout(t); },[load, hotel.pms_mode]);
  useEffect(()=>{ if(hotel.pms_mode==="intern") api("/api/hotels/"+hotel.id+"/pms/grid?days=1").then(setGrid).catch(()=>{}); },[api, hotel.id, hotel.pms_mode]);
  const roomNo = (id) => (grid.rooms.find(r=>r.id===id)||{}).number;
  return (
    <PmsGate hotel={hotel} api={api} role={role} onHotel={onHotel}>
      <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap",marginBottom:10}}>
        <h2 className="ui-h" style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:20,fontWeight:600,margin:0,flex:1}}>{tf("Reservierungen")}</h2>
        {lead && <button className="btn-primary" onClick={()=>setEdit({arrival:today, departure:pmsAddDays(today,1)})}>{tf("+ Reservierung")}</button>}
      </div>
      <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:10}} role="tablist" aria-label={tf("Ansicht")}>
        {[["arrivals","Anreisen heute"],["inhouse","Im Haus"],["departures","Abreisen heute"],["all","Alle"]].map(([k,l])=>
          <button key={k} role="tab" aria-selected={view===k} style={{...smallBtn,background:view===k?INK:"#fff",color:view===k?"#fff":INK}} onClick={()=>setView(k)}>{tf(l)}</button>)}
        <input className="input" style={{flex:"1 1 200px",maxWidth:320}} placeholder={tf("Name, E-Mail oder Nummer suchen")} aria-label={tf("Suchen")} value={q} onChange={e=>{ setQ(e.target.value); if(e.target.value && view!=="all") setView("all"); }} />
      </div>
      {err && <ErrorText>{err}</ErrorText>}
      {!list && !err && <div style={{color:INK_MUTED}}>{tf("Lädt…")}</div>}
      {list && !list.length && <div style={{fontSize:13.5,color:INK_MUTED}}>{tf("Keine Reservierungen in dieser Ansicht.")}</div>}
      {list && list.length>0 && <Card style={{padding:0,overflowX:"auto"}}>
        <table style={{width:"100%",borderCollapse:"collapse",fontSize:13.5,minWidth:640}}>
          <caption className="sr-only">{tf("Reservierungen")}</caption>
          <thead><tr style={{background:PAPER,textAlign:"start"}}>{["Gast","Zeitraum","Personen","Zimmer","Status",""].map(h=><th key={h} scope="col" style={{padding:"8px 10px",textAlign:"start",fontWeight:600}}>{h ? tf(h) : <span className="sr-only">{tf("Aktionen")}</span>}</th>)}</tr></thead>
          <tbody>{list.map(r=>{ const st = PMS_STATUS[r.status]||PMS_STATUS["bestätigt"];
            return <tr key={r.id} style={{borderTop:`1px solid ${BORDER}`}}>
              <td style={{padding:"8px 10px"}}><b data-no-i18n="">{r.guest_name}</b><div style={{fontSize:12,color:INK_MUTED}} data-no-i18n="">{r.ref}{r.channel_name ? " · "+r.channel_name : ""}{r.email ? " · "+r.email : ""}</div></td>
              <td style={{padding:"8px 10px"}} data-no-i18n="">{pmsDay(r.arrival,{day:"2-digit",month:"2-digit"})} – {pmsDay(r.departure,{day:"2-digit",month:"2-digit",year:"2-digit"})}</td>
              <td style={{padding:"8px 10px"}}>{r.adults}{r.children ? " + "+r.children : ""}</td>
              <td style={{padding:"8px 10px"}}>{r.room_id ? <><span data-no-i18n="">{roomNo(r.room_id)||"–"}</span>{["angefragt","bestätigt"].includes(r.status) && r.arrival<=today && (()=>{ const rs = (grid.rooms.find(x=>x.id===r.room_id)||{}).status; const ok = rs==="Sauber"||rs==="Kontrolliert";
                return rs ? <div style={{fontSize:11.5,color:ok?GOOD_TEXT:WARN_TEXT}}>{ok ? tf("bezugsfertig") : tf("noch nicht sauber")}</div> : null; })()}</> : <span style={{color:WARN_TEXT}}>{tf("offen")}</span>}</td>
              <td style={{padding:"8px 10px"}}><Pill color={st.fg} bg={st.bg}>{tf(st.label)}</Pill></td>
              <td style={{padding:"8px 10px",textAlign:"end"}}><button style={smallBtn} onClick={()=>setSel(r)}>{tf("Öffnen")}</button></td>
            </tr>; })}</tbody>
        </table>
      </Card>}
      {edit && <PmsReservationDialog hotel={hotel} api={api} initial={edit} categories={grid.categories} rooms={grid.rooms} onClose={()=>setEdit(null)} onSaved={(x)=>{ setEdit(null); setSel(x); load(); }} />}
      {sel && !edit && <PmsReservationActions r={sel} rooms={grid.rooms} api={api} hotel={hotel} onClose={()=>setSel(null)} onEdit={()=>setEdit(sel)} onChanged={(x)=>{ if(x && x.id) setSel(x); load(); }} />}
    </PmsGate>
  );
}

// ---------------------------------------------------------- Zimmerkategorien
function PmsCategoriesView({hotel, api, role, myDepts, onHotel}){
  const [cats,setCats] = useState(null); const [rooms,setRooms] = useState([]); const [err,setErr] = useState(""); const [msg,setMsg] = useState("");
  const [form,setForm] = useState(null); const [pick,setPick] = useState({});
  const lead = pmsLead(role, myDepts), money = moneyOf(hotel);
  const load = useCallback(()=>{ Promise.all([api("/api/hotels/"+hotel.id+"/room-categories"), api("/api/hotels/"+hotel.id+"/pms/grid?days=1")]).then(([c,r])=>{ setCats(c); setRooms(r.rooms); setErr(""); }).catch(e=>setErr(e.message)); },[api, hotel.id]);
  useEffect(()=>{ if(hotel.pms_mode==="intern") load(); },[load, hotel.pms_mode]);
  const save = async () => {
    setErr(""); setMsg("");
    try { if(form.id) await api("/api/room-categories/"+form.id,"PATCH",form); else await api("/api/hotels/"+hotel.id+"/room-categories","POST",form); setForm(null); load(); } catch(e){ setErr(e.message); }
  };
  const del = async (c) => { if(!window.confirm(tf("Kategorie „{0}“ löschen?", c.name))) return; try { await api("/api/room-categories/"+c.id,"DELETE"); load(); } catch(e){ setErr(e.message); } };
  const assign = async (catId) => {
    const ids = Object.keys(pick).filter(k=>pick[k]); if(!ids.length) return;
    try { const r = await api("/api/hotels/"+hotel.id+"/room-categories/assign-rooms","POST",{room_ids:ids, category_id:catId||null}); setPick({}); setMsg(tf("{0} Zimmer zugeordnet.", r.updated)); load(); } catch(e){ setErr(e.message); }
  };
  const count = (id) => rooms.filter(r=>r.category_id===id).length;
  return (
    <PmsGate hotel={hotel} api={api} role={role} onHotel={onHotel}>
      <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap",marginBottom:10}}>
        <h2 className="ui-h" style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:20,fontWeight:600,margin:0,flex:1}}>{tf("Zimmerkategorien")}</h2>
        {lead && !form && <button className="btn-primary" onClick={()=>setForm({name:"", code:"", max_adults:2, max_children:0, base_price:"", description:"", active:true})}>{tf("+ Kategorie")}</button>}
      </div>
      {err && <ErrorText>{err}</ErrorText>}
      {msg && <div style={{fontSize:13,color:GOOD_TEXT,marginBottom:8}}>{msg}</div>}
      {form && <Card style={{marginBottom:12}}>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(150px, 1fr))",gap:"0 12px"}}>
          <Field label={tf("Name")}><input className="input" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder={tf("z. B. Doppelzimmer Superior")} /></Field>
          <Field label={tf("Kürzel")}><input className="input" value={form.code||""} onChange={e=>setForm({...form,code:e.target.value})} placeholder="DZS" /></Field>
          <Field label={tf("Erwachsene max.")}><input className="input" type="number" min="1" max="20" value={form.max_adults} onChange={e=>setForm({...form,max_adults:e.target.value})} /></Field>
          <Field label={tf("Kinder max.")}><input className="input" type="number" min="0" max="10" value={form.max_children} onChange={e=>setForm({...form,max_children:e.target.value})} /></Field>
          <Field label={tf("Richtpreis je Nacht")}><input className="input" inputMode="decimal" value={form.base_price==null?"":form.base_price} onChange={e=>setForm({...form,base_price:e.target.value})} /></Field>
        </div>
        <Field label={tf("Beschreibung")}><textarea className="input" rows={2} value={form.description||""} onChange={e=>setForm({...form,description:e.target.value})} /></Field>
        <label style={{display:"flex",gap:8,alignItems:"center",fontSize:13.5,marginBottom:10}}><input type="checkbox" checked={form.active!==false} onChange={e=>setForm({...form,active:e.target.checked})} /> {tf("Aktiv (für neue Reservierungen wählbar)")}</label>
        <label style={{display:"flex",gap:8,alignItems:"center",fontSize:13.5,marginBottom:10}}><input type="checkbox" checked={!!form.online} onChange={e=>setForm({...form,online:e.target.checked})} /> {tf("Online buchbar (Website)")}</label>
        <div style={{display:"flex",gap:8}}><button className="btn-primary" disabled={!String(form.name||"").trim()} onClick={save}>{tf("Speichern")}</button><button style={smallBtn} onClick={()=>setForm(null)}>{tf("Abbrechen")}</button></div>
      </Card>}
      {cats && !cats.length && !form && <div style={{fontSize:13.5,color:INK_MUTED,marginBottom:12}}>{tf("Noch keine Kategorien. Lege z. B. Einzelzimmer, Doppelzimmer und Suite an und ordne dann die Zimmer zu.")}</div>}
      {cats && cats.length>0 && <Card style={{padding:0,overflowX:"auto",marginBottom:14}}>
        <table style={{width:"100%",borderCollapse:"collapse",fontSize:13.5,minWidth:520}}>
          <caption className="sr-only">{tf("Zimmerkategorien")}</caption>
          <thead><tr style={{background:PAPER}}>{["Kategorie","Zimmer","Belegung","Richtpreis",""].map(h=><th key={h} scope="col" style={{padding:"8px 10px",textAlign:"start",fontWeight:600}}>{h ? tf(h) : <span className="sr-only">{tf("Aktionen")}</span>}</th>)}</tr></thead>
          <tbody>{cats.map(c=><tr key={c.id} style={{borderTop:`1px solid ${BORDER}`,opacity:c.active===false?0.55:1}}>
            <td style={{padding:"8px 10px"}}><b data-no-i18n="">{c.name}</b>{c.code ? <span style={{color:INK_MUTED}} data-no-i18n=""> · {c.code}</span> : null}{c.online ? <> <Pill color={GOOD_TEXT} bg={GOOD_SOFT}>{tf("online")}</Pill></> : null}</td>
            <td style={{padding:"8px 10px"}}>{count(c.id)}</td>
            <td style={{padding:"8px 10px"}}>{tf("bis {0} Erw.", c.max_adults)}{c.max_children ? " + "+tf("{0} Kinder", c.max_children) : ""}</td>
            <td style={{padding:"8px 10px"}}>{c.base_price!=null ? money(c.base_price) : "–"}</td>
            <td style={{padding:"8px 10px",textAlign:"end",whiteSpace:"nowrap"}}>{lead && <><button style={linkBtn} onClick={()=>setForm({...c})}>{tf("Bearbeiten")}</button><button style={{...linkBtn,color:BAD}} onClick={()=>del(c)}>{tf("Löschen")}</button></>}</td>
          </tr>)}</tbody>
        </table>
      </Card>}
      <PmsRatesCard hotel={hotel} api={api} cats={cats||[]} />
      <PmsOnlineBookingCard hotel={hotel} api={api} cats={cats||[]} />
      {role==="admin" && <ChannelManagerCard hotel={hotel} api={api} cats={cats||[]} />}
      {role==="admin" && <div style={{marginTop:18,fontSize:13,color:INK_MUTED}}>
        <button style={{...linkBtn,color:BAD,paddingInlineStart:0}} onClick={async()=>{ if(!window.confirm(tf("Ouverture als PMS für dieses Hotel ausschalten? Reservierungen bleiben gespeichert, die Bereiche werden ausgeblendet."))) return;
          try { const r = await api("/api/hotels/"+hotel.id+"/pms-mode","PUT",{mode:"extern"}); onHotel && onHotel({...hotel, pms_mode:r.pms_mode}); } catch(e){ setErr(e.message); } }}>{tf("Ouverture als PMS ausschalten")}</button>
      </div>}
      {lead && rooms.length>0 && cats && cats.length>0 && <Card>
        <div style={{fontWeight:600,marginBottom:6}}>{tf("Zimmer zuordnen")}</div>
        <div style={{fontSize:13,color:INK_MUTED,marginBottom:8}}>{tf("Zimmer anhaken, dann die Kategorie wählen.")}</div>
        <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:10}}>{rooms.map(r=>{ const c = cats.find(x=>x.id===r.category_id);
          return <label key={r.id} style={{...smallBtn,display:"inline-flex",gap:6,alignItems:"center",background:pick[r.id]?BRASS_SOFT:"#fff"}}>
            <input type="checkbox" checked={!!pick[r.id]} onChange={e=>setPick({...pick,[r.id]:e.target.checked})} /><b data-no-i18n="">{r.number}</b>
            <span style={{color:INK_MUTED,fontSize:11.5}} data-no-i18n="">{c ? (c.code||c.name) : "–"}</span></label>; })}</div>
        <div style={{display:"flex",gap:6,flexWrap:"wrap",alignItems:"center"}}>
          <button style={smallBtn} onClick={()=>setPick(Object.fromEntries(rooms.filter(r=>!r.category_id).map(r=>[r.id,true])))}>{tf("Alle ohne Kategorie")}</button>
          <span style={{fontSize:13,color:INK_MUTED,marginInlineStart:6}}>{tf("Ausgewählte zuordnen zu:")}</span>
          {cats.filter(c=>c.active!==false).map(c=><button key={c.id} style={smallBtn} disabled={!Object.values(pick).some(Boolean)} onClick={()=>assign(c.id)}>{c.name}</button>)}
          <button style={smallBtn} disabled={!Object.values(pick).some(Boolean)} onClick={()=>assign(null)}>{tf("keine")}</button>
        </div>
      </Card>}
    </PmsGate>
  );
}

// Online-Zimmerbuchung (zimmer.html): Einstellungen für die Leitung der Rezeption
function PmsOnlineBookingCard({hotel, api, cats}){
  const [s,setS] = useState(null); const [msg,setMsg] = useState(null);
  useEffect(()=>{ api("/api/hotels/"+hotel.id+"/room-booking-settings").then(setS).catch(e=>setMsg({ok:false,text:e.message})); },[api, hotel.id]);
  if(!s) return msg ? <ErrorText>{msg.text}</ErrorText> : null;
  const set = (k,v) => setS({...s,[k]:v});
  const save = async () => { setMsg(null); try { setS(await api("/api/hotels/"+hotel.id+"/room-booking-settings","PUT",s)); setMsg({ok:true,text:tf("Gespeichert.")}); } catch(e){ setMsg({ok:false,text:e.message}); } };
  const link = s.token ? location.origin + location.pathname.replace(/[^/]*$/,"") + (/[?&]demo/.test(location.search) ? "zimmer.html?demo=1" : "zimmer.html?h=" + s.token) : "";
  const online = cats.filter(c=>c.online && c.active!==false).length;
  return (
    <Card style={{marginTop:14}}>
      <div style={{fontWeight:600,marginBottom:4}}>{tf("Online-Zimmerbuchung")}</div>
      <div style={{fontSize:13,color:INK_MUTED,marginBottom:10}}>{tf("Gäste fragen auf deiner Website ein Zimmer an und bestätigen per E-Mail-Link. Die Reservierung erscheint danach als „Bestätigt“ im Belegungsplan, das Zimmer teilst du zu. Buchbar sind Kategorien mit „Online buchbar“ und Richtpreis.")}</div>
      {!s.can_edit && <div style={{fontSize:13,color:INK_MUTED}}>{s.enabled ? tf("Online-Buchung ist eingeschaltet.") : tf("Online-Buchung ist ausgeschaltet.")} {tf("Einstellungen ändert die Leitung der Rezeption.")}</div>}
      {s.can_edit && <>
        <label style={{display:"flex",gap:8,alignItems:"center",fontSize:14,marginBottom:8}}><input type="checkbox" checked={!!s.enabled} onChange={e=>set("enabled",e.target.checked)} /> {tf("Online-Zimmerbuchung einschalten")}</label>
        {s.enabled && !online && <div style={{fontSize:13,color:WARN_TEXT,marginBottom:8}}>{tf("Noch keine Kategorie ist online buchbar – bitte oben bei einer Kategorie „Online buchbar“ anhaken.")}</div>}
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(150px, 1fr))",gap:"0 12px"}}>
          <Field label={tf("Mindestaufenthalt (Nächte)")}><input className="input" type="number" min="1" max="30" value={s.min_nights} onChange={e=>set("min_nights",e.target.value)} /></Field>
          <Field label={tf("Höchstens Nächte online")}><input className="input" type="number" min="1" max="60" value={s.max_nights} onChange={e=>set("max_nights",e.target.value)} /></Field>
          <Field label={tf("Buchbar bis Tage im Voraus")}><input className="input" type="number" min="7" max="730" value={s.max_days} onChange={e=>set("max_days",e.target.value)} /></Field>
          <Field label={tf("Vorlauf (Tage)")}><input className="input" type="number" min="0" max="30" value={s.lead_days} onChange={e=>set("lead_days",e.target.value)} /></Field>
          <Field label={tf("Kostenlos stornierbar bis Tage vor Anreise")}><input className="input" type="number" min="0" max="60" value={s.cancel_days} onChange={e=>set("cancel_days",e.target.value)} /></Field>
          <Field label={tf("Anzahlung per Karte (% vom Preis, 0 = keine)")}><input className="input" type="number" min="0" max="100" value={s.deposit_pct||0} onChange={e=>set("deposit_pct",e.target.value)} /></Field>
        </div>
        {Number(s.deposit_pct)>0 && <div style={{fontSize:12.5,color:INK_MUTED,marginBottom:8}}>{tf("Die Anzahlung geht direkt auf das Stripe-Konto des Hotels (verbinden unter Spa & Restaurant → Gutscheine → Online-Verkauf). Ohne verbundenes Konto fragen Gäste ohne Anzahlung an. Erstattungen bei Storno machst du im Stripe-Konto.")}</div>}
        <Field label={tf("Buchungsbedingungen (Gäste bestätigen sie)")}><textarea className="input" rows={3} value={s.terms||""} onChange={e=>set("terms",e.target.value)} placeholder={tf("z. B. Check-in ab 15 Uhr, Check-out bis 11 Uhr. Haustiere auf Anfrage.")} /></Field>
        <Field label={tf("Hinweis auf der Buchungsseite (optional)")}><input className="input" value={s.note||""} onChange={e=>set("note",e.target.value)} /></Field>
        <button className="btn-primary" onClick={save}>{tf("Speichern")}</button>
      </>}
      {msg && <div style={{fontSize:13,marginTop:8,color:msg.ok?GOOD_TEXT:BAD}}>{msg.text}</div>}
      {s.enabled && link && <div style={{marginTop:12,fontSize:13}}>
        <div style={{color:INK_MUTED,marginBottom:4}}>{tf("Link für deine Website (Button „Zimmer buchen“):")}</div>
        <div style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap"}}><code style={{background:PAPER,padding:"6px 8px",borderRadius:6,wordBreak:"break-all",flex:"1 1 260px"}} data-no-i18n="">{link}</code>
          <button style={smallBtn} onClick={()=>{ try { navigator.clipboard.writeText(link); setMsg({ok:true,text:tf("Link kopiert.")}); } catch(e){} }}>{tf("Kopieren")}</button>
          <a style={smallBtn} href={link} target="_blank" rel="noopener noreferrer">{tf("Ansehen")}</a></div>
      </div>}
    </Card>
  );
}

// Zimmerpreise: Wochenend-Aufschlag und Saisons (fester Preis je Kategorie oder Prozent auf den Richtpreis, Mindestaufenthalt)
function PmsRatesCard({hotel, api, cats}){
  const [r,setR] = useState(null); const [msg,setMsg] = useState(null);
  useEffect(()=>{ api("/api/hotels/"+hotel.id+"/room-rates").then(x=>setR({...x, seasons:(x.seasons||[]).map(se=>({...se, until:pmsAddDays(se.to,-1)}))})).catch(e=>setMsg({ok:false,text:e.message})); },[api, hotel.id]);
  if(!r) return msg ? <ErrorText>{msg.text}</ErrorText> : null;
  const money = moneyOf(hotel), ed = r.can_edit;
  const setS = (i, k, v) => setR({...r, seasons:r.seasons.map((x,j)=>j===i?{...x,[k]:v}:x)});
  const setP = (i, cid, v) => setR({...r, seasons:r.seasons.map((x,j)=>j===i?{...x,prices:{...(x.prices||{}),[cid]:v}}:x)});
  const add = () => { const t = pmsToday(); setR({...r, seasons:[...r.seasons, {name:tf("Hauptsaison"), from:t, until:pmsAddDays(t,30), pct:0, min_nights:1, prices:{}}]}); };
  const save = async () => { setMsg(null);
    const body = {weekend_pct:r.weekend_pct, seasons:r.seasons.map(x=>({name:x.name, from:x.from, to:x.until?pmsAddDays(x.until,1):x.to, pct:x.pct, min_nights:x.min_nights,
      prices:Object.fromEntries(Object.entries(x.prices||{}).filter(([,v])=>String(v).trim()!==""))}))};
    const bad = body.seasons.find(x=>!x.from || !x.to || x.to<=x.from); if(bad) return setMsg({ok:false,text:tf("Bitte bei jeder Saison ein gültiges Von- und Bis-Datum angeben.")});
    try { const x = await api("/api/hotels/"+hotel.id+"/room-rates","PUT",body); setR({...x, seasons:x.seasons.map(se=>({...se, until:pmsAddDays(se.to,-1)}))}); setMsg({ok:true,text:tf("Gespeichert.")}); } catch(e){ setMsg({ok:false,text:e.message}); } };
  const active = cats.filter(c=>c.active!==false);
  return (
    <Card style={{marginTop:14}}>
      <div style={{fontWeight:600,marginBottom:4}}>{tf("Preise & Saisons")}</div>
      <div style={{fontSize:13,color:INK_MUTED,marginBottom:10}}>{tf("Grundlage ist der Richtpreis je Kategorie. Saisons ändern ihn um einen Prozentsatz oder setzen einen festen Preis je Kategorie; liegen Saisons übereinander, gilt die untere in der Liste. Der Wochenend-Aufschlag gilt für die Nächte von Freitag und Samstag. Online-Buchung und Reservierungen rechnen damit.")}</div>
      <Field label={tf("Wochenend-Aufschlag (%)")}><input className="input" style={{width:120}} type="number" min="-50" max="200" disabled={!ed} value={r.weekend_pct} onChange={e=>setR({...r,weekend_pct:e.target.value})} /></Field>
      {r.seasons.map((x,i)=><div key={i} style={{border:`1px solid ${BORDER}`,borderRadius:8,padding:"8px 10px",marginBottom:8}}>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(130px, 1fr))",gap:"0 10px"}}>
          <Field label={tf("Name")}><input className="input" disabled={!ed} value={x.name} onChange={e=>setS(i,"name",e.target.value)} /></Field>
          <Field label={tf("Von (erste Nacht)")}><input className="input" type="date" disabled={!ed} value={x.from} onChange={e=>setS(i,"from",e.target.value)} /></Field>
          <Field label={tf("Bis (letzte Nacht)")}><input className="input" type="date" disabled={!ed} value={x.until||""} onChange={e=>setS(i,"until",e.target.value)} /></Field>
          <Field label={tf("Auf Richtpreis (%)")}><input className="input" type="number" min="-50" max="300" disabled={!ed} value={x.pct} onChange={e=>setS(i,"pct",e.target.value)} /></Field>
          <Field label={tf("Mindestaufenthalt (Nächte)")}><input className="input" type="number" min="1" max="30" disabled={!ed} value={x.min_nights} onChange={e=>setS(i,"min_nights",e.target.value)} /></Field>
        </div>
        {active.length>0 && <div style={{fontSize:12.5,color:INK_MUTED,margin:"2px 0 4px"}}>{tf("Fester Preis je Nacht (leer = Richtpreis mit Prozentsatz):")}</div>}
        <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{active.map(c=><label key={c.id} style={{fontSize:12.5,display:"flex",flexDirection:"column",gap:2}}>
          <span data-no-i18n="">{c.code||c.name}</span>
          <input className="input" style={{width:100}} inputMode="decimal" disabled={!ed} placeholder={c.base_price!=null ? money(c.base_price*(1+(Number(x.pct)||0)/100)) : "–"} value={(x.prices||{})[c.id]??""} onChange={e=>setP(i,c.id,e.target.value)} /></label>)}</div>
        {ed && <button style={{...linkBtn,color:BAD,paddingInlineStart:0,marginTop:4}} onClick={()=>setR({...r, seasons:r.seasons.filter((_,j)=>j!==i)})}>{tf("Saison entfernen")}</button>}
      </div>)}
      {ed && <div style={{display:"flex",gap:8,marginTop:6}}><button style={smallBtn} onClick={add}>{tf("+ Saison")}</button><button className="btn-primary" onClick={save}>{tf("Speichern")}</button></div>}
      {!ed && <div style={{fontSize:13,color:INK_MUTED}}>{tf("Preise ändert die Leitung der Rezeption.")}</div>}
      {msg && <div style={{fontSize:13,marginTop:8,color:msg.ok?GOOD_TEXT:BAD}}>{msg.text}</div>}
    </Card>
  );
}

// ---------------------------------------------------------- Gästerechnung (Folio) – Weg A: Rechnung in Ouverture, bar/Karte über die Registrierkasse des Hotels
const FOLIO_KINDS = [["zimmer","Übernachtung"],["fruehstueck","Frühstück"],["ortstaxe","Ortstaxe"],["spa","Spa"],["restaurant","Restaurant"],["minibar","Minibar"],["extra","Sonstiges"],["rabatt","Rabatt"]];
const FOLIO_METHODS = [["ueberweisung","Überweisung"],["bar_kasse","Bar (Registrierkasse)"],["karte_kasse","Karte (Registrierkasse)"],["gutschein","Gutschein"],["anzahlung_online","Anzahlung online"],["sonstiges","Sonstiges"]];
function PmsFolioDialog({r, api, hotel, onClose}){
  const [d,setD] = useState(null); const [err,setErr] = useState(""); const [busy,setBusy] = useState(false);
  const [pick,setPick] = useState({}); const [item,setItem] = useState(null); const [pay,setPay] = useState(null); const [rcp,setRcp] = useState(null);
  const ref = useDialog(onClose), money = moneyOf(hotel);
  const load = useCallback(()=>api("/api/reservations/"+r.id+"/folio").then(x=>{ setD(x); setErr(""); setPick(Object.fromEntries((x.suggestions||[]).map(s=>[s.ref,true]))); }).catch(e=>setErr(e.message)),[api, r.id]);
  useEffect(()=>{ load(); },[load]);
  const run = async (fn) => { setBusy(true); setErr(""); try { await fn(); await load(); return true; } catch(e){ setErr(e.message); return false; } finally { setBusy(false); } };
  const inv = d && d.invoice, locked = !!inv && inv.status!=="storniert";
  const kindLabel = (k) => tf((FOLIO_KINDS.find(x=>x[0]===k)||["","Sonstiges"])[1]);
  const methodLabel = (k) => tf((FOLIO_METHODS.find(x=>x[0]===k)||["","Zahlung"])[1]);
  const pdf = async () => { try { await sheetPdf(invoiceSheetHtml(inv, hotel, null), invoiceFile(inv)); } catch(e){ setErr(e.message); } };
  return (
    <div className="no-print" onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(20,24,31,0.45)",zIndex:210,display:"flex",justifyContent:"center",alignItems:"flex-start",padding:"4vh 12px 12px",overflowY:"auto"}}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={tf("Gästerechnung")} tabIndex={-1} onClick={e=>e.stopPropagation()}
        style={{outline:"none",background:CARD,width:"100%",maxWidth:760,borderRadius:12,boxShadow:"0 20px 60px rgba(0,0,0,0.25)",border:`1px solid ${BORDER}`,padding:"18px 20px"}}>
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <h2 className="ui-h" style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:19,fontWeight:600,margin:0,flex:1}}>{tf("Gästerechnung")} <span style={{fontSize:14,color:INK_MUTED}} data-no-i18n="">{r.ref} · {r.guest_name}</span></h2>
          <button style={linkBtn} onClick={onClose} aria-label={tf("Schließen")}>✕</button>
        </div>
        <div style={{fontSize:12.5,color:INK_MUTED,margin:"4px 0 12px"}}>{tf("Bar- und Kartenzahlungen kassierst du an der Registrierkasse des Hotels und trägst hier nur die Belegnummer ein. Ouverture erstellt die Rechnung, ersetzt aber keine Registrierkasse.")}</div>
        {err && <ErrorText>{err}</ErrorText>}
        {!d && !err && <div style={{color:INK_MUTED}}>{tf("Lädt…")}</div>}
        {d && <>
          {!locked && d.suggestions.length>0 && <div style={{border:`1px solid ${BRASS}`,borderRadius:8,padding:"8px 10px",marginBottom:12}}>
            <div style={{fontWeight:600,fontSize:13.5,marginBottom:4}}>{tf("Vorschläge übernehmen")}</div>
            {d.suggestions.map(s=><label key={s.ref} style={{display:"flex",gap:8,alignItems:"center",fontSize:13.5,padding:"3px 0"}}>
              <input type="checkbox" checked={!!pick[s.ref]} onChange={e=>setPick({...pick,[s.ref]:e.target.checked})} />
              <span style={{flex:1}}><span data-no-i18n="">{s.label}</span> <span style={{color:INK_MUTED}}>· {kindLabel(s.kind)}</span></span>
              <span data-no-i18n="">{s.qty} × {money(s.unit_price)}</span></label>)}
            <button className="btn-primary" style={{marginTop:6}} disabled={busy || !Object.values(pick).some(Boolean)} onClick={()=>run(()=>api("/api/reservations/"+r.id+"/folio/import","POST",{refs:Object.keys(pick).filter(k=>pick[k])}))}>{tf("Ausgewählte übernehmen")}</button>
          </div>}
          <div style={{fontWeight:600,fontSize:13.5,margin:"4px 0"}}>{tf("Posten")}</div>
          {!d.items.length && <div style={{fontSize:13,color:INK_MUTED}}>{tf("Noch keine Posten.")}</div>}
          {d.items.length>0 && <div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:13.5,minWidth:520}}>
            <caption className="sr-only">{tf("Posten")}</caption>
            <thead><tr style={{background:PAPER}}>{["Bezeichnung","Menge","Einzelpreis","USt.","Betrag",""].map(h=><th key={h} scope="col" style={{padding:"6px 8px",textAlign:h==="Bezeichnung"?"start":"end",fontWeight:600}}>{h?tf(h):<span className="sr-only">{tf("Aktionen")}</span>}</th>)}</tr></thead>
            <tbody>{d.items.map(i=><tr key={i.id} style={{borderTop:`1px solid ${BORDER}`}}>
              <td style={{padding:"6px 8px"}}><span data-no-i18n="">{i.label}</span><div style={{fontSize:11.5,color:INK_MUTED}}>{kindLabel(i.kind)}</div></td>
              <td style={{padding:"6px 8px",textAlign:"end"}} data-no-i18n="">{Number(i.qty)}</td>
              <td style={{padding:"6px 8px",textAlign:"end"}}>{money(i.unit_price)}</td>
              <td style={{padding:"6px 8px",textAlign:"end"}} data-no-i18n="">{Number(i.tax_rate)} %</td>
              <td style={{padding:"6px 8px",textAlign:"end",fontWeight:600}}>{money(Number(i.qty)*Number(i.unit_price))}</td>
              <td style={{padding:"6px 8px",textAlign:"end"}}>{!locked && <button style={{...linkBtn,color:BAD}} disabled={busy} onClick={()=>run(()=>api("/api/folio-items/"+i.id,"DELETE"))} aria-label={tf("Posten entfernen")}>✕</button>}</td>
            </tr>)}</tbody></table></div>}
          {!locked && !item && <button style={{...smallBtn,marginTop:6}} onClick={()=>setItem({kind:"extra",label:"",qty:"1",unit_price:"",tax_rate:""})}>{tf("+ Posten")}</button>}
          {!locked && item && <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(110px, 1fr))",gap:"0 8px",alignItems:"end",marginTop:6}}>
            <Field label={tf("Art")}><select className="input" value={item.kind} onChange={e=>setItem({...item,kind:e.target.value})}>{FOLIO_KINDS.map(([k,l])=><option key={k} value={k}>{tf(l)}</option>)}</select></Field>
            <Field label={tf("Bezeichnung")}><input className="input" value={item.label} onChange={e=>setItem({...item,label:e.target.value})} /></Field>
            <Field label={tf("Menge")}><input className="input" inputMode="decimal" value={item.qty} onChange={e=>setItem({...item,qty:e.target.value})} /></Field>
            <Field label={tf("Einzelpreis (brutto)")}><input className="input" inputMode="decimal" value={item.unit_price} onChange={e=>setItem({...item,unit_price:e.target.value})} /></Field>
            <Field label={tf("USt. % (leer = Vorgabe)")}><input className="input" inputMode="decimal" value={item.tax_rate} onChange={e=>setItem({...item,tax_rate:e.target.value})} /></Field>
            <div style={{display:"flex",gap:6,marginBottom:14}}><button className="btn-primary" disabled={busy} onClick={async()=>{ if(await run(()=>api("/api/reservations/"+r.id+"/folio/items","POST",item))) setItem(null); }}>{tf("Hinzufügen")}</button><button style={smallBtn} onClick={()=>setItem(null)}>{tf("Abbrechen")}</button></div>
          </div>}
          <div style={{fontWeight:600,fontSize:13.5,margin:"14px 0 4px"}}>{tf("Zahlungen")}</div>
          {d.payments.map(p=><div key={p.id} style={{display:"flex",gap:8,fontSize:13.5,padding:"4px 0",borderTop:`1px solid ${BORDER}`}}>
            <span style={{flex:1}}>{fmtDate(p.paid_on)} · {methodLabel(p.method)}{p.receipt_ref ? <span data-no-i18n=""> · {tf("Beleg")} {p.receipt_ref}</span> : null}{p.note ? <span style={{color:INK_MUTED}} data-no-i18n=""> · {p.note}</span> : null}</span>
            <b>{money(p.amount)}</b>{!locked && <button style={{...linkBtn,color:BAD}} disabled={busy} onClick={()=>run(()=>api("/api/folio-payments/"+p.id,"DELETE"))} aria-label={tf("Zahlung entfernen")}>✕</button>}</div>)}
          {!locked && d.deposit_suggestion && <button style={{...smallBtn,marginTop:6}} disabled={busy} onClick={()=>run(()=>api("/api/reservations/"+r.id+"/folio/payments","POST",d.deposit_suggestion))}>{tf("Online-Anzahlung übernehmen ({0})", money(d.deposit_suggestion.amount))}</button>}
          {!locked && !pay && <button style={{...smallBtn,marginTop:6,marginInlineStart:6}} onClick={()=>setPay({method:"ueberweisung",amount:d.totals.open>0?String(d.totals.open):"",receipt_ref:"",note:""})}>{tf("+ Zahlung")}</button>}
          {!locked && pay && <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(130px, 1fr))",gap:"0 8px",alignItems:"end",marginTop:6}}>
            <Field label={tf("Zahlungsart")}><select className="input" value={pay.method} onChange={e=>setPay({...pay,method:e.target.value})}>{FOLIO_METHODS.filter(m=>m[0]!=="anzahlung_online").map(([k,l])=><option key={k} value={k}>{tf(l)}</option>)}</select></Field>
            <Field label={tf("Betrag")}><input className="input" inputMode="decimal" value={pay.amount} onChange={e=>setPay({...pay,amount:e.target.value})} /></Field>
            {["bar_kasse","karte_kasse"].includes(pay.method) && <Field label={tf("Belegnummer der Registrierkasse")}><input className="input" value={pay.receipt_ref} onChange={e=>setPay({...pay,receipt_ref:e.target.value})} /></Field>}
            <Field label={tf("Notiz")}><input className="input" value={pay.note} onChange={e=>setPay({...pay,note:e.target.value})} /></Field>
            <div style={{display:"flex",gap:6,marginBottom:14}}><button className="btn-primary" disabled={busy} onClick={async()=>{ if(await run(()=>api("/api/reservations/"+r.id+"/folio/payments","POST",pay))) setPay(null); }}>{tf("Eintragen")}</button><button style={smallBtn} onClick={()=>setPay(null)}>{tf("Abbrechen")}</button></div>
          </div>}
          <div style={{marginTop:14,padding:"10px 12px",background:PAPER,borderRadius:8,fontSize:14}}>
            {d.totals.rates.map(x=><div key={x.rate} style={{display:"flex",justifyContent:"space-between",color:INK_MUTED,fontSize:12.5}}><span>{tf("darin USt. {0} %", x.rate)}</span><span>{money(x.tax)}</span></div>)}
            <div style={{display:"flex",justifyContent:"space-between"}}><span>{tf("Summe")}</span><b>{money(d.totals.gross)}</b></div>
            <div style={{display:"flex",justifyContent:"space-between"}}><span>{tf("Bezahlt")}</span><span>{money(d.totals.paid)}</span></div>
            <div style={{display:"flex",justifyContent:"space-between",fontWeight:700,color:d.totals.open>0?BAD:GOOD_TEXT}}><span>{tf("Offen")}</span><span>{money(d.totals.open)}</span></div>
          </div>
          {d.totals.open>=0.5 && <FolioPayLink r={r} api={api} open={d.totals.open} money={money} email={d.reservation.email} />}
          {inv && <div style={{marginTop:12,display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
            <span style={{fontSize:14}}>{tf("Rechnung")} <b data-no-i18n="">{inv.number}</b> · {inv.status==="storniert" ? <span style={{color:BAD}}>{tf("storniert")}</span> : inv.status==="bezahlt" ? <span style={{color:GOOD_TEXT}}>{tf("bezahlt")}</span> : tf("offen")}</span>
            {inv.status!=="storniert" && <button className="btn-primary" onClick={pdf}>{tf("PDF")}</button>}
            {inv.status==="storniert" && <button style={smallBtn} disabled={busy} onClick={()=>run(()=>api("/api/reservations/"+r.id+"/folio/reopen","POST",{}))}>{tf("Folio wieder öffnen und neu abrechnen")}</button>}
            {inv.status!=="storniert" && <span style={{fontSize:12.5,color:INK_MUTED}}>{tf("Korrekturen: Rechnung unter Finanzen → Rechnungen stornieren, dann hier neu abrechnen.")}</span>}
          </div>}
          {!inv && d.items.length>0 && <div style={{marginTop:12}}>
            {!rcp && <button className="btn-primary" onClick={()=>setRcp({recipient:d.reservation.guest_name, recipient_uid:""})}>{tf("Rechnung erstellen")}</button>}
            {rcp && <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(200px, 1fr))",gap:"0 8px",alignItems:"end"}}>
              <Field label={tf("Rechnungsempfänger (Name und Anschrift)")}><textarea className="input" rows={3} value={rcp.recipient} onChange={e=>setRcp({...rcp,recipient:e.target.value})} /></Field>
              <Field label={tf("UID des Empfängers (bei Firmen, optional)")}><input className="input" value={rcp.recipient_uid} onChange={e=>setRcp({...rcp,recipient_uid:e.target.value})} placeholder="ATU12345678" /></Field>
              <div style={{display:"flex",gap:6,marginBottom:14}}><button className="btn-primary" disabled={busy || !rcp.recipient.trim()} onClick={async()=>{ if(await run(()=>api("/api/reservations/"+r.id+"/invoice","POST",rcp))) setRcp(null); }}>{tf("Rechnung erstellen")}</button><button style={smallBtn} onClick={()=>setRcp(null)}>{tf("Abbrechen")}</button></div>
            </div>}
          </div>}
        </>}
      </div>
    </div>
  );
}

// Housekeeping-Automatik aus dem PMS (Zimmerstatus, Leitung Housekeeping/Rezeption)
function PmsHkAutoCard({hotel, api}){
  const [open,setOpen] = useState(false); const [s,setS] = useState(null); const [msg,setMsg] = useState(null);
  useEffect(()=>{ if(open && !s) api("/api/hotels/"+hotel.id+"/hk-settings").then(setS).catch(e=>setMsg({ok:false,text:e.message})); },[open, s, api, hotel.id]);
  const save = async (next) => { setS(next); setMsg(null); try { setS(await api("/api/hotels/"+hotel.id+"/hk-settings","PUT",next)); setMsg({ok:true,text:tf("Gespeichert.")}); } catch(e){ setMsg({ok:false,text:e.message}); } };
  return (
    <span style={{position:"relative"}}>
      <button style={smallBtn} onClick={()=>setOpen(!open)} aria-expanded={open}>{tf("Automatik")}</button>
      {open && <div style={{position:"absolute",insetInlineEnd:0,top:"110%",zIndex:20,background:CARD,border:`1px solid ${BORDER}`,borderRadius:10,boxShadow:"0 10px 30px rgba(0,0,0,0.15)",padding:"12px 14px",width:300,fontSize:13.5}}>
        <div style={{fontWeight:600,marginBottom:4}}>{tf("Reinigung aus dem PMS")}</div>
        <div style={{fontSize:12.5,color:INK_MUTED,marginBottom:8}}>{tf("Jeden Morgen setzt Ouverture Abreise-Zimmer und Bleibe-Zimmer auf „Schmutzig“ und ordnet die Reihenfolge nach den Anreisen.")}</div>
        {!s && !msg && <div style={{color:INK_MUTED}}>{tf("Lädt…")}</div>}
        {s && <>
          <Field label={tf("Bleibe-Zimmer reinigen")}><select className="input" disabled={!s.can_edit} value={s.stayover_every} onChange={e=>save({...s,stayover_every:Number(e.target.value)})}>
            <option value={1}>{tf("täglich")}</option><option value={2}>{tf("jeden 2. Tag")}</option><option value={3}>{tf("jeden 3. Tag")}</option><option value={0}>{tf("nur auf Wunsch des Gastes")}</option></select></Field>
          <label style={{display:"flex",gap:8,alignItems:"flex-start"}}><input type="checkbox" disabled={!s.can_edit} checked={!!s.auto_assign} onChange={e=>save({...s,auto_assign:e.target.checked})} style={{marginTop:3}} />
            <span>{tf("Zimmer morgens automatisch auf das Housekeeping-Team im Dienstplan verteilen (nach Reinigungs-Credits)")}</span></label>
        </>}
        {msg && <div style={{fontSize:12.5,marginTop:6,color:msg.ok?GOOD_TEXT:BAD}}>{msg.text}</div>}
      </div>}
    </span>
  );
}

// Zahlungslink für den offenen Betrag (Express-Check-out): Gast zahlt online über das Stripe-Konto des Hotels
function FolioPayLink({r, api, open, money, email}){
  const [o,setO] = useState(null); const [res,setRes] = useState(null); const [err,setErr] = useState(""); const [busy,setBusy] = useState(false);
  const make = async (send) => { setBusy(true); setErr("");
    try { setRes(await api("/api/reservations/"+r.id+"/folio/pay-link","POST",{amount:o.amount, email:o.email, send})); } catch(e){ setErr(e.message); } finally { setBusy(false); } };
  const copy = () => { try { navigator.clipboard.writeText(res.url); } catch { /* */ } };
  if(!o) return <button style={{...smallBtn,marginTop:8}} onClick={()=>setO({amount:String(open), email:email||""})}>{tf("Zahlungslink für den Gast")}</button>;
  return (
    <div style={{marginTop:8,padding:"10px 12px",border:`1px solid ${BORDER}`,borderRadius:8}}>
      <div style={{fontSize:12.5,color:INK_MUTED,marginBottom:6}}>{tf("Der Gast zahlt per Karte, Apple Pay oder Google Pay direkt auf das Stripe-Konto des Hotels. Die Zahlung erscheint danach automatisch hier im Folio.")}</div>
      {!res && <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(160px, 1fr))",gap:"0 8px",alignItems:"end"}}>
        <Field label={tf("Betrag")}><input className="input" inputMode="decimal" value={o.amount} onChange={e=>setO({...o,amount:e.target.value})} /></Field>
        <Field label={tf("E-Mail des Gastes")}><input className="input" type="email" value={o.email} onChange={e=>setO({...o,email:e.target.value})} /></Field>
        <div style={{display:"flex",gap:6,marginBottom:10,flexWrap:"wrap"}}>
          <button className="btn-primary" disabled={busy || !o.email} onClick={()=>make(true)}>{busy ? tf("Erstellt…") : tf("Per E-Mail senden")}</button>
          <button style={smallBtn} disabled={busy} onClick={()=>make(false)}>{tf("Nur Link erstellen")}</button>
        </div>
      </div>}
      {err && <ErrorText>{err}</ErrorText>}
      {res && <div style={{fontSize:13.5}}>
        <div style={{color:GOOD_TEXT,marginBottom:6}}>{res.mailed ? tf("Zahlungslink über {0} an den Gast geschickt.", money(res.amount)) : tf("Zahlungslink über {0} erstellt (23 Stunden gültig).", money(res.amount))}</div>
        <div style={{display:"flex",gap:6,flexWrap:"wrap"}}><button style={smallBtn} onClick={copy}>{tf("Link kopieren")}</button><a style={{...smallBtn,textDecoration:"none"}} href={res.url} target="_blank" rel="noopener noreferrer">{tf("Link öffnen")}</a></div>
      </div>}
    </div>
  );
}

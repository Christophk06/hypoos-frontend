/* -------------------------------- Paket 068: Zusätze ohne Betreuungsaufwand --------------------------------
   Eigene Marke (Zusatz „marke“), Eigentümer-Bericht (Zusatz „eigentuemer“), Top-Stellenanzeige, Zertifikat-Kauf.
   Käufe laufen über Stripe; freigeschaltet wird erst, wenn der Server die Zahlung kennt. */

// Abo-Zusätze als Karten (unter dem KI-Paket im Bereich „Abo“)
function ExtraAddonCards({billing, orgId, api, isAdmin, hotel, live, busy, run, priceOf}){
  const offers = billing.addon_offers || [];
  const booked = billing.addons || [];
  const items = [
    { key:"marke", title:tf("Eigene Marke"), text:tf("Ihr Name, Logo und Ihre Farbe statt „Ouverture“ – für Ihr ganzes Team. Ideal für Beratungen und Hotelgruppen. {0} pro Monat zzgl. USt., monatlich kündbar.", priceOf(offers.find(a=>a.key==="marke")) || fmtPrice(199,"EUR")) },
    { key:"eigentuemer", title:tf("Eigentümer-Bericht"), text:tf("Am 1. jedes Monats geht automatisch ein Monatsbericht mit Kennzahlen an bis zu 5 Empfänger, z. B. Eigentümer oder Bank. {0} pro Monat zzgl. USt., monatlich kündbar.", priceOf(offers.find(a=>a.key==="eigentuemer")) || fmtPrice(29,"EUR")) },
  ].filter(i=>offers.some(a=>a.key===i.key));
  const outline = {background:"none",border:`1px solid ${BORDER}`,borderRadius:8,padding:"8px 14px",fontSize:13.5,cursor:"pointer"};
  return items.map(i=>{
    const on = booked.includes(i.key);
    return (
      <Card key={i.key} style={{marginTop:18}}>
        <div style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap",alignItems:"baseline"}}>
          <h2 className="ui-h" style={{fontWeight:700}}>{i.title}</h2>
          {on && <Pill color={BRASS_TEXT} bg={BRASS_SOFT}>{tf("Aktuell")}</Pill>}
        </div>
        <div style={{fontSize:13,color:INK_MUTED,margin:"4px 0 10px"}}>{i.text}</div>
        {isAdmin && live && (on
          ? <button style={outline} disabled={!!busy} onClick={()=>run(i.key, ()=>api("/api/organizations/"+orgId+"/billing/addon/"+i.key,"DELETE"), tf("Der Zusatz ist gekündigt."))}>{tf("Zusatz kündigen")}</button>
          : <button className="btn-primary" disabled={!!busy} onClick={()=>run(i.key, ()=>api("/api/organizations/"+orgId+"/billing/addon","POST",{addon:i.key}), tf("Der Zusatz ist gebucht."))}>{busy===i.key ? tf("Speichert…") : tf("Zusatz buchen")}</button>)}
        {on && isAdmin && i.key==="marke" && <BrandingForm orgId={orgId} api={api} />}
        {on && isAdmin && i.key==="eigentuemer" && hotel && <OwnerReportForm hotel={hotel} api={api} />}
      </Card>
    );
  });
}

// Eigene Marke einstellen: Name, Farbe, Logo (PNG/JPEG/WebP, wird auf 320 px verkleinert)
function BrandingForm({orgId, api}){
  const [f,setF] = useState(null); const [msg,setMsg] = useState(null); const [busy,setBusy] = useState(false);
  useEffect(()=>{ api("/api/organizations/"+orgId+"/branding").then(d=>{ const b = d.saved || {}; setF({name:b.name||"", color:b.color||"#1D4ED8", logo_data:b.logo_data||""}); }).catch(e=>setMsg({ok:false,text:e.message})); },[orgId]);
  if(!f) return <ErrorText>{msg && msg.text}</ErrorText>;
  const pick = (file) => {
    if(!file) return;
    if(!/^image\/(png|jpeg|webp)$/.test(file.type)) return setMsg({ok:false,text:tf("Bitte ein PNG-, JPEG- oder WebP-Bild wählen.")});
    const reader = new FileReader();
    reader.onload = () => { const img = new Image(); img.onload = () => {
      const k = Math.min(1, 320/Math.max(img.width, img.height)); const c = document.createElement("canvas");
      c.width = Math.round(img.width*k); c.height = Math.round(img.height*k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      const data = c.toDataURL("image/png"); if(data.length>400000) return setMsg({ok:false,text:tf("Das Logo ist zu groß.")});
      setF(x=>({...x, logo_data:data})); }; img.src = reader.result; };
    reader.readAsDataURL(file);
  };
  const save = async () => { setBusy(true); setMsg(null);
    try { await api("/api/organizations/"+orgId+"/branding","PUT",{name:f.name, color:f.color, logo_data:f.logo_data||null}); setMsg({ok:true,text:tf("Gespeichert. Die Marke erscheint nach dem nächsten Neuladen.")}); }
    catch(e){ setMsg({ok:false,text:e.message}); } setBusy(false); };
  return (
    <div style={{marginTop:14,borderTop:`1px solid ${BORDER}`,paddingTop:14}}>
      <div className="stack" style={{display:"grid",gridTemplateColumns:"2fr 1fr",gap:12}}>
        <Field label={tf("Name statt „Ouverture“")}><input value={f.name} maxLength={60} onChange={e=>setF({...f,name:e.target.value})} /></Field>
        <Field label={tf("Farbe")}><input type="color" value={f.color} onChange={e=>setF({...f,color:e.target.value})} style={{height:44,padding:2}} /></Field>
      </div>
      <div style={{display:"flex",alignItems:"center",gap:12,flexWrap:"wrap",marginBottom:12}}>
        <div style={{width:56,height:56,border:`1px solid ${BORDER}`,borderRadius:8,display:"flex",alignItems:"center",justifyContent:"center",background:"#fff"}}>
          {f.logo_data ? <img src={f.logo_data} alt={tf("Logo")} style={{maxWidth:"100%",maxHeight:"100%"}} /> : <Logo size={26} color={f.color} />}
        </div>
        <label className="btn-ghost" style={{cursor:"pointer",border:`1px solid ${BORDER}`,borderRadius:8,padding:"8px 14px",fontSize:13.5}}>
          {tf("Logo wählen")}<input type="file" accept="image/png,image/jpeg,image/webp" style={{display:"none"}} onChange={e=>pick(e.target.files && e.target.files[0])} />
        </label>
        {f.logo_data && <button style={{...linkBtn}} onClick={()=>setF({...f,logo_data:""})}>{tf("Logo entfernen")}</button>}
      </div>
      <button className="btn-primary" disabled={busy} onClick={save}>{busy ? tf("Speichert…") : tf("Marke speichern")}</button>
      {msg && <div role="status" style={{color:msg.ok?GOOD:BAD,fontSize:13,marginTop:8}}>{msg.text}</div>}
    </div>
  );
}

// Empfänger des Eigentümer-Berichts für das gewählte Hotel
function OwnerReportForm({hotel, api}){
  const [d,setD] = useState(null); const [emails,setEmails] = useState(""); const [msg,setMsg] = useState(null); const [busy,setBusy] = useState(null);
  const base = "/api/hotels/"+hotel.id+"/owner-report";
  useEffect(()=>{ api(base).then(x=>{ setD(x); setEmails((x.emails||[]).join(", ")); }).catch(e=>setMsg({ok:false,text:e.message})); },[hotel.id]);
  if(!d) return <ErrorText>{msg && msg.text}</ErrorText>;
  const save = async (enabled) => { setBusy("save"); setMsg(null);
    try { const x = await api(base,"PUT",{enabled, emails}); setD(x); setEmails((x.emails||[]).join(", ")); setMsg({ok:true,text:x.enabled ? tf("Gespeichert. Der nächste Bericht geht am 1. des Monats raus.") : tf("Gespeichert. Der Bericht ist ausgeschaltet.")}); }
    catch(e){ setMsg({ok:false,text:e.message}); } setBusy(null); };
  const test = async () => { setBusy("test"); setMsg(null);
    try { const r = await api(base+"/test","POST",{}); setMsg(r.sent ? {ok:true,text:tf("Testbericht an die erste Adresse geschickt.")} : {ok:false,text:tf("Die Mail konnte nicht verschickt werden.")}); }
    catch(e){ setMsg({ok:false,text:e.message}); } setBusy(null); };
  return (
    <div style={{marginTop:14,borderTop:`1px solid ${BORDER}`,paddingTop:14}}>
      <div style={{fontSize:13,marginBottom:8}}>{tf("Für das Hotel „{0}“", hotel.name)}</div>
      <Field label={tf("Empfänger (bis zu 5, mit Komma getrennt)")}><input value={emails} onChange={e=>setEmails(e.target.value)} placeholder="eigentuemer@beispiel.at" /></Field>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
        <button className="btn-primary" disabled={!!busy} onClick={()=>save(true)}>{busy==="save" ? tf("Speichert…") : tf("Speichern und einschalten")}</button>
        {d.enabled && <button style={{background:"none",border:`1px solid ${BORDER}`,borderRadius:8,padding:"8px 14px",fontSize:13.5,cursor:"pointer"}} disabled={!!busy} onClick={()=>save(false)}>{tf("Ausschalten")}</button>}
        {(d.emails||[]).length>0 && <button style={{background:"none",border:`1px solid ${BORDER}`,borderRadius:8,padding:"8px 14px",fontSize:13.5,cursor:"pointer"}} disabled={!!busy} onClick={test}>{busy==="test" ? "…" : tf("Testbericht senden")}</button>}
      </div>
      {d.last_sent && <div style={{fontSize:12.5,color:INK_MUTED,marginTop:8}}>{tf("Zuletzt verschickt: Bericht für {0}", d.last_sent)}</div>}
      {msg && <div role="status" style={{color:msg.ok?GOOD:BAD,fontSize:13,marginTop:8}}>{msg.text}</div>}
    </div>
  );
}

// Käufe des Hotels (Top-Anzeigen, Zertifikat) – einmal laden, an mehreren Stellen nutzen
function useHotelPurchases(api, hotel){
  const [d,setD] = useState(null);
  const load = React.useCallback(()=>{ if(hotel) api("/api/hotels/"+hotel.id+"/purchases").then(setD).catch(()=>setD({purchases:[], prices:{job_top:49, cert:190}, job_top_days:30})); },[hotel && hotel.id]);
  useEffect(load,[load]);
  return [d, load];
}

// Knopf „Hervorheben“ an einer veröffentlichten Stellenanzeige
function JobTopButton({hotel, api, posting, purchases, onMsg}){
  const [busy,setBusy] = useState(false);
  if(!purchases || ACCESS.role!=="admin" || posting.status!=="Veröffentlicht" || !posting.public_token) return null;
  const until = (purchases.purchases||[]).filter(p=>p.kind==="job_top" && p.ref_id===posting.id && p.valid_until && new Date(p.valid_until)>new Date()).map(p=>p.valid_until).sort().pop();
  const buy = async () => { setBusy(true);
    try { const r = await api("/api/hotels/"+hotel.id+"/job-postings/"+posting.id+"/top/checkout","POST",{}); if(r && r.url){ window.location.href = r.url; return; } }
    catch(e){ onMsg && onMsg({ok:false,text:e.message}); } setBusy(false); };
  return (
    <React.Fragment>
      {until && <Pill color={BRASS_TEXT} bg={BRASS_SOFT}>{tf("Top bis {0}", fmtDate(until.slice(0,10)))}</Pill>}
      <button style={tmBtn} disabled={busy} onClick={buy} title={tf("{0} Tage oben auf der Stellenbörse von Ouverture", purchases.job_top_days||30)}>
        {busy ? "…" : until ? tf("Verlängern ({0})", fmtPrice((purchases.prices||{}).job_top||49,"EUR")) : tf("Hervorheben ({0})", fmtPrice((purchases.prices||{}).job_top||49,"EUR"))}
      </button>
    </React.Fragment>
  );
}

// Kaufknopf für das Zertifikat, wenn der Server „noch nicht freigeschaltet“ meldet
function CertBuyButton({hotel, api}){
  const [busy,setBusy] = useState(false); const [err,setErr] = useState(null);
  if(ACCESS.role!=="admin") return <div style={{fontSize:13,color:INK_MUTED,marginTop:6}}>{tf("Ein Admin der Organisation kann das Zertifikat freischalten.")}</div>;
  const buy = async () => { setBusy(true); setErr(null);
    try { const r = await api("/api/hotels/"+hotel.id+"/certificate/checkout","POST",{}); if(r && r.url){ window.location.href = r.url; return; } }
    catch(e){ setErr(e.message); } setBusy(false); };
  return (
    <div style={{marginTop:8}}>
      <div style={{fontSize:13,marginBottom:6}}>{tf("Das Zertifikat wird je Hotel einmalig freigeschaltet und kann danach beliebig oft neu erstellt werden.")}</div>
      <button className="btn-primary" disabled={busy} onClick={buy}>{busy ? "…" : tf("Zertifikat freischalten ({0})", fmtPrice(190,"EUR"))}</button>
      <ErrorText>{err}</ErrorText>
    </div>
  );
}

// Eigene Marke in der Kopfzeile: lädt die Marke der Organisation (nur aktiv, wenn der Zusatz gebucht ist)
function useOrgBranding(backendUrl, token, orgId){
  const [b,setB] = useState(null);
  useEffect(()=>{
    if(!token || !orgId) { setB(null); return; }
    apiCall(backendUrl, token, "/api/organizations/"+orgId+"/branding").then(d=>setB(d && d.active ? d.branding : null)).catch(()=>setB(null));
  },[backendUrl, token, orgId]);
  useEffect(()=>{ if(b && b.name) document.title = b.name; },[b && b.name]);
  return b;
}

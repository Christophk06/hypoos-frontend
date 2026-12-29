// ============================================================ Paket 056: Revenue-Cockpit und Tagesabschluss
const CK_METHOD = {anzahlung_online:"Anzahlung online", ueberweisung:"Überweisung", gutschein:"Gutschein", bar_kasse:"Bar (Registrierkasse)", karte_kasse:"Karte (Registrierkasse)", sonstiges:"Sonstiges"};
const CK_KIND = {fruehstueck:"Frühstück", ortstaxe:"Ortstaxe", spa:"Spa", restaurant:"Restaurant", minibar:"Minibar", extra:"Sonstiges", rabatt:"Rabatt"};
function CockpitView({hotel, api}){
  const today = todayIso();
  const [range,setRange] = useState("30"); const [d,setD] = useState(null); const [err,setErr] = useState("");
  const [day,setDay] = useState(today); const [dc,setDc] = useState(null);
  const money = moneyOf(hotel), pct = (v) => v==null ? "–" : String(v).replace(".", ",")+" %";
  useEffect(()=>{ const n = Number(range); setD(null);
    api("/api/hotels/"+hotel.id+"/cockpit?from="+addDaysIso(today,-(n-1))+"&to="+today).then(setD).catch(e=>setErr(e.message)); },[api, hotel.id, range, today]);
  useEffect(()=>{ setDc(null); api("/api/hotels/"+hotel.id+"/day-close?day="+day).then(setDc).catch(e=>setErr(e.message)); },[api, hotel.id, day]);
  if(hotel.pms_mode!=="intern" && d && !d.total.room_nights) return <Card><div style={{fontSize:14}}>{tf("Das Cockpit rechnet mit den Reservierungen aus Ouverture. Schalte unter Gäste → Belegungsplan „Ouverture als PMS“ ein oder nutze die Kennzahlen.")}</div></Card>;
  const delta = (a, b) => a==null || b==null || !b ? null : Math.round(((a-b)/b)*1000)/10;
  const Tile = ({label, value, sub}) => <div style={{background:CARD,border:`1px solid ${BORDER}`,borderRadius:10,padding:"10px 12px",minWidth:150,flex:"1 1 150px"}}>
    <div style={{fontSize:12,color:INK_MUTED}}>{label}</div><div style={{fontSize:21,fontWeight:700,fontFamily:"'Space Grotesk', sans-serif"}} data-no-i18n="">{value}</div>{sub && <div style={{fontSize:12,color:INK_MUTED}}>{sub}</div>}</div>;
  const vs = (cur, ly, fmt) => { const x = delta(cur, ly); return x==null ? null : <span style={{color:x>=0?GOOD_TEXT:BAD}} data-no-i18n="">{(x>=0?"+":"")+String(x).replace(".", ",")} % {tf("ggü. Vorjahr")}</span>; };
  const pdf = async () => { if(!dc) return; const c = hotel.currency||"EUR", m = (n)=>Number(n||0).toLocaleString(UI_LOCALE,{style:"currency",currency:c});
    const row = (a,b) => `<tr><td>${fsEsc(a)}</td><td style="text-align:right">${fsEsc(String(b))}</td></tr>`;
    const html = `<div class="fs"><h1>${fsEsc(tf("Tagesabschluss"))} · ${fsEsc(fmtDate(dc.day))}</h1><p>${fsEsc(hotel.name)}</p><table style="width:100%;border-collapse:collapse">`
      + row(tf("Belegte Zimmer"), dc.rooms.occupied+" / "+dc.rooms.available) + row(tf("Belegung"), pct(dc.rooms.occupancy)) + row(tf("Logisumsatz"), m(dc.rooms.revenue)) + row("ADR", dc.rooms.adr==null?"–":m(dc.rooms.adr)) + row("RevPAR", dc.rooms.revpar==null?"–":m(dc.rooms.revpar))
      + row(tf("Anreisen"), dc.rooms.arrivals) + row(tf("Abreisen"), dc.rooms.departures) + row(tf("Nicht erschienen"), dc.no_shows)
      + Object.entries(dc.folio_by_kind).map(([k,v])=>row(tf(CK_KIND[k]||k), m(v))).join("") + row(tf("Spa (erledigt)"), dc.spa.count+" · "+m(dc.spa.revenue)) + row(tf("Gutscheine verkauft"), dc.vouchers.count+" · "+m(dc.vouchers.value))
      + Object.entries(dc.payments_by_method).map(([k,v])=>row(tf(CK_METHOD[k]||k), m(v))).join("") + row(tf("Zahlungen gesamt"), m(dc.payments_total)) + `</table></div>`;
    try { await sheetPdf(html, safeFile(tf("Tagesabschluss")+" "+dc.day)+".pdf"); } catch(e){ setErr(e.message); } };
  const maxOcc = d ? Math.max(1, ...d.days.map(x=>x.occupancy||0)) : 1;
  return (
    <div>
      <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap",marginBottom:10}}>
        <h2 className="ui-h" style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:20,fontWeight:600,margin:0,flex:1}}>{tf("Revenue-Cockpit")}</h2>
        <select className="input" style={{width:"auto"}} value={range} onChange={e=>setRange(e.target.value)} aria-label={tf("Zeitraum")}>
          <option value="7">{tf("letzte 7 Tage")}</option><option value="30">{tf("letzte 30 Tage")}</option><option value="90">{tf("letzte 90 Tage")}</option></select>
      </div>
      {err && <ErrorText>{err}</ErrorText>}
      {!d && !err && <div style={{color:INK_MUTED}}>{tf("Lädt…")}</div>}
      {d && <>
        <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:12}}>
          <Tile label={tf("Belegung")} value={pct(d.total.occupancy)} sub={vs(d.total.occupancy, d.last_year.occupancy)} />
          <Tile label={tf("Durchschnittspreis (ADR)")} value={d.total.adr==null?"–":money(d.total.adr)} sub={vs(d.total.adr, d.last_year.adr)} />
          <Tile label="RevPAR" value={d.total.revpar==null?"–":money(d.total.revpar)} sub={vs(d.total.revpar, d.last_year.revpar)} />
          <Tile label={tf("Logisumsatz")} value={money(d.total.revenue)} sub={tf("{0} Zimmernächte", d.total.room_nights)} />
        </div>
        <Card style={{marginBottom:12}}>
          <div style={{fontWeight:600,marginBottom:6}}>{tf("Belegung je Tag")}</div>
          <div style={{display:"flex",alignItems:"flex-end",gap:2,height:110}} role="img" aria-label={tf("Belegung je Tag")}>
            {d.days.map(x=><div key={x.day} title={fmtDate(x.day)+": "+pct(x.occupancy)+" · "+money(x.revenue)} style={{flex:1,minWidth:3,height:Math.max(2,(x.occupancy||0)/maxOcc*100)+"%",background:x.day===today?BRASS:"#B9C6BD",borderRadius:"3px 3px 0 0"}} />)}
          </div>
        </Card>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(260px, 1fr))",gap:12,marginBottom:16}}>
          <Card><div style={{fontWeight:600,marginBottom:6}}>{tf("Vorschau (gebucht)")}</div>
            {[["d30","30 Tage"],["d60","60 Tage"],["d90","90 Tage"]].map(([k,l])=><div key={k} style={{display:"flex",justifyContent:"space-between",fontSize:13.5,padding:"3px 0"}}>
              <span>{tf("nächste {0}", tf(l))}</span><span data-no-i18n="">{pct(d.otb[k].occupancy)} · {money(d.otb[k].revenue)}</span></div>)}</Card>
          <Card><div style={{fontWeight:600,marginBottom:6}}>{tf("Buchungseingang")}</div>
            {[["pickup7","letzte 7 Tage"],["pickup30","letzte 30 Tage"]].map(([k,l])=><div key={k} style={{fontSize:13.5,padding:"3px 0"}}>
              <div style={{display:"flex",justifyContent:"space-between"}}><span>{tf(l)}</span><span data-no-i18n="">{d[k].reservations} · {d[k].room_nights} N. · {money(d[k].revenue)}</span></div>
              {d[k].cancelled>0 && <div style={{fontSize:12,color:INK_MUTED}}>{tf("{0} Stornos", d[k].cancelled)}</div>}</div>)}</Card>
        </div>
      </>}
      <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap",margin:"8px 0"}}>
        <h2 className="ui-h" style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:20,fontWeight:600,margin:0,flex:1}}>{tf("Tagesabschluss")}</h2>
        <input className="input" type="date" style={{width:"auto"}} max={today} value={day} onChange={e=>setDay(e.target.value||today)} aria-label={tf("Tag")} />
        {dc && <button style={smallBtn} onClick={pdf}>{tf("PDF")}</button>}
      </div>
      {!dc && !err && <div style={{color:INK_MUTED}}>{tf("Lädt…")}</div>}
      {dc && <Card>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(220px, 1fr))",gap:"4px 24px",fontSize:14}}>
          {[[tf("Belegte Zimmer"), dc.rooms.occupied+" / "+dc.rooms.available], [tf("Belegung"), pct(dc.rooms.occupancy)], [tf("Logisumsatz"), money(dc.rooms.revenue)], ["ADR", dc.rooms.adr==null?"–":money(dc.rooms.adr)],
            [tf("Anreisen"), dc.rooms.arrivals], [tf("Abreisen"), dc.rooms.departures], [tf("Noch nicht angereist"), dc.open_arrivals], [tf("Noch nicht abgereist"), dc.open_departures], [tf("Nicht erschienen"), dc.no_shows],
            ...Object.entries(dc.folio_by_kind).map(([k,v])=>[tf(CK_KIND[k]||k), money(v)]), [tf("Spa (erledigt)"), dc.spa.count+" · "+money(dc.spa.revenue)], [tf("Gutscheine verkauft"), dc.vouchers.count+" · "+money(dc.vouchers.value)],
            ...Object.entries(dc.payments_by_method).map(([k,v])=>[tf(CK_METHOD[k]||k), money(v)]), [tf("Zahlungen gesamt"), money(dc.payments_total)]].map(([a,b],i)=>
            <div key={i} style={{display:"flex",justifyContent:"space-between",borderBottom:`1px solid ${BORDER}`,padding:"5px 0"}}><span style={{color:INK_MUTED}}>{a}</span><b data-no-i18n="">{b}</b></div>)}
        </div>
        {(Array.isArray(dc.departed_without_invoice) ? dc.departed_without_invoice.length : dc.departed_without_invoice)>0 && <div style={{marginTop:10,fontSize:13,color:WARN_TEXT}}>
          {tf("Abgereist ohne Rechnung:")} {Array.isArray(dc.departed_without_invoice) ? <span data-no-i18n="">{dc.departed_without_invoice.map(x=>x.ref+" "+x.guest_name).join(", ")}</span> : dc.departed_without_invoice}</div>}
      </Card>}
      {hotel.pms_mode==="intern" && <NightAuditCard hotel={hotel} api={api} />}
      {hotel.pms_mode==="intern" && <UpsellCard hotel={hotel} api={api} />}
      {hotel.pms_mode==="intern" && <GapFillerCard hotel={hotel} api={api} />}
    </div>
  );
}

// Paket 058: Nachtabschluss – Einstellungen, letzter Lauf, Verlauf der letzten 14 Tage
function NightAuditCard({hotel, api}){
  const [d,setD] = useState(null); const [err,setErr] = useState(""); const [busy,setBusy] = useState(false); const [open,setOpen] = useState(null);
  const money = moneyOf(hotel);
  const load = useCallback(()=>api("/api/hotels/"+hotel.id+"/night-audit").then(setD).catch(e=>setErr(e.message)),[api, hotel.id]);
  useEffect(()=>{ load(); },[load]);
  const save = async (patch) => { setErr(""); try { const r = await api("/api/hotels/"+hotel.id+"/night-audit","PUT",{...d.settings, ...patch}); setD(x=>({...x, settings:r.settings})); } catch(e){ setErr(e.message); } };
  const run = async () => { setBusy(true); setErr(""); try { await api("/api/hotels/"+hotel.id+"/night-audit/run","POST",{}); await load(); } catch(e){ setErr(e.message); } finally { setBusy(false); } };
  if(!d) return err ? <Card style={{marginTop:14}}><ErrorText>{err}</ErrorText></Card> : null;
  const a = d.audits[0], s = d.settings;
  const List = ({title, list, count, warn}) => { const n = count ?? (list||[]).length; return n ? <div style={{marginTop:6,fontSize:13}}><b style={{color:warn?WARN_TEXT:INK}}>{title}: {n}</b><div data-no-i18n="" style={{color:INK_MUTED}}>{(list||[]).slice(0,12).map(r=>(r.ref||"")+" "+r.guest_name).join(", ")}{n>(list||[]).slice(0,12).length?" …":""}</div></div> : null; };
  const cnt = (x, k) => x[k+"_count"] ?? (x[k]||[]).length;
  return (
    <Card style={{marginTop:14}}>
      <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
        <h3 className="ui-h" style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:17,fontWeight:600,margin:0,flex:1}}>{tf("Nachtabschluss")}</h3>
        {d.can_edit && <button style={smallBtn} disabled={busy} onClick={run}>{busy ? tf("Läuft…") : tf("Für gestern jetzt ausführen")}</button>}
      </div>
      <div style={{fontSize:13,color:INK_MUTED,margin:"4px 0 8px"}}>{tf("Jeden Morgen für den Vortag: nicht angereiste Gäste, vergessene Check-outs, Abreisen ohne Rechnung und die Kennzahlen des Tages.")}</div>
      {d.can_edit && <div style={{display:"flex",gap:14,flexWrap:"wrap",fontSize:13.5,marginBottom:8}}>
        <label style={{display:"flex",gap:6,alignItems:"center"}}><input type="checkbox" checked={s.enabled} onChange={e=>save({enabled:e.target.checked})} /> {tf("eingeschaltet")}</label>
        <label style={{display:"flex",gap:6,alignItems:"center"}}><input type="checkbox" checked={s.auto_no_show} disabled={!s.enabled} onChange={e=>save({auto_no_show:e.target.checked})} /> {tf("Nicht angereiste Gäste automatisch als No-Show markieren")}</label>
        <label style={{display:"flex",gap:6,alignItems:"center"}}><input type="checkbox" checked={s.mail} disabled={!s.enabled} onChange={e=>save({mail:e.target.checked})} /> {tf("Bericht per E-Mail an Admins und Leitung Rezeption")}</label>
      </div>}
      {d.daily_run && <div style={{fontSize:12.5,marginBottom:8,color:d.daily_run.ok?GOOD_TEXT:BAD}}>
        {tf("Automatischer Tageslauf zuletzt: {0}", new Date(d.daily_run.at).toLocaleString(undefined,{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}))} · {d.daily_run.ok ? tf("alles erledigt") : tf("Fehler bei: {0}", (d.daily_run.failed||[]).map(x=>tf(x)).join(", "))}
        {d.daily_run.day < new Date(Date.now()-36*3600000).toISOString().slice(0,10) && <div style={{color:BAD}}>{tf("Der Tageslauf ist länger nicht gelaufen. Bitte die GitHub-Aktion „Tägliche Übersicht“ prüfen.")}</div>}
      </div>}
      {err && <ErrorText>{err}</ErrorText>}
      {!a && <div style={{fontSize:13.5,color:INK_MUTED}}>{tf("Noch kein Nachtabschluss gelaufen. Er läuft automatisch jeden Morgen.")}</div>}
      {a && <div>
        <div style={{fontSize:14}}><b>{fmtDate(a.day)}</b> · {tf("Belegung")} <span data-no-i18n="">{String(a.kpi?.occupancy ?? 0).replace(".", ",")} %</span> · {tf("Logisumsatz")} <span data-no-i18n="">{money(a.kpi?.revenue||0)}</span> · {tf("Zahlungen")} <span data-no-i18n="">{money(a.payments_total||0)}</span></div>
        {a.marked>0 && <div style={{fontSize:13,marginTop:4}}>{tf("{0} Reservierungen als No-Show markiert.", a.marked)}</div>}
        <List title={tf("Nicht angereist")} list={a.marked ? [] : a.no_shows} count={a.marked ? 0 : cnt(a,"no_shows")} warn />
        <List title={tf("Noch eingecheckt nach der Abreise")} list={a.forgotten_checkouts} count={cnt(a,"forgotten_checkouts")} warn />
        <List title={tf("Abreisen ohne Rechnung (7 Tage)")} list={a.uninvoiced} count={cnt(a,"uninvoiced")} warn />
        {!cnt(a,"no_shows") && !cnt(a,"forgotten_checkouts") && !cnt(a,"uninvoiced") && <div style={{fontSize:13,color:GOOD_TEXT,marginTop:4}}>{tf("Keine offenen Punkte.")}</div>}
      </div>}
      {d.audits.length>1 && <details style={{marginTop:10}} open={!!open} onToggle={e=>setOpen(e.target.open)}>
        <summary style={{cursor:"pointer",fontSize:13}}>{tf("Verlauf")}</summary>
        <table className="gf-table" style={{width:"100%",fontSize:13,marginTop:6}}>
          <caption className="sr-only">{tf("Verlauf")}</caption>
          <thead><tr><th style={{textAlign:"start"}}>{tf("Tag")}</th><th style={{textAlign:"end"}}>{tf("Belegung")}</th><th style={{textAlign:"end"}}>{tf("Logisumsatz")}</th><th style={{textAlign:"end"}}>{tf("No-Shows")}</th><th style={{textAlign:"end"}}>{tf("Offen")}</th></tr></thead>
          <tbody>{d.audits.map(x=><tr key={x.day+x.at}><td>{fmtDate(x.day)}{x.manual ? " · "+tf("von Hand") : ""}</td><td style={{textAlign:"end"}} data-no-i18n="">{String(x.kpi?.occupancy ?? 0).replace(".", ",")} %</td><td style={{textAlign:"end"}} data-no-i18n="">{money(x.kpi?.revenue||0)}</td><td style={{textAlign:"end"}}>{cnt(x,"no_shows")}</td><td style={{textAlign:"end"}}>{cnt(x,"forgotten_checkouts") + cnt(x,"uninvoiced")}</td></tr>)}</tbody>
        </table>
      </details>}
    </Card>
  );
}

// Namen der Bausteine des Tageslaufs (kommen vom Server) – hier, damit die Übersetzung sie kennt
// eslint-disable-next-line no-unused-vars
function dailyRunNames(){ return [tf("Housekeeping und Online-Anfragen"), tf("Nachtabschluss"), tf("Gäste-Reise"), tf("Abruffristen"), tf("Upgrade-Verkäufer"), tf("Belegung für Dienstplan"), tf("Morgenbriefing"), tf("Anlass-Mails und Gästedaten"), tf("Tageslauf")]; }

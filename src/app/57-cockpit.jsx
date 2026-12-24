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
    <div style={{fontSize:12,color:INK_MUTED}}>{label}</div><div style={{fontSize:21,fontWeight:700,fontFamily:"Fraunces, serif"}} data-no-i18n="">{value}</div>{sub && <div style={{fontSize:12,color:INK_MUTED}}>{sub}</div>}</div>;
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
        <h2 className="ui-h" style={{fontFamily:"Fraunces, serif",fontSize:20,fontWeight:600,margin:0,flex:1}}>{tf("Revenue-Cockpit")}</h2>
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
        <h2 className="ui-h" style={{fontFamily:"Fraunces, serif",fontSize:20,fontWeight:600,margin:0,flex:1}}>{tf("Tagesabschluss")}</h2>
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
    </div>
  );
}

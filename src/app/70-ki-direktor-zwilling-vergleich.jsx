// ============================================================ Paket 070: KI-Direktor, Eröffnungs-Zwilling, Eröffnungs-Vergleich
// Server: routes-ai-suite.js. Der Direktor schlägt vor, die Leitung gibt frei (Aufgabe anlegen oder Preis-Tagesaufschlag).

const kiDay = (iso) => { try { return new Date(iso+"T12:00:00Z").toLocaleDateString(UI_LOCALE,{weekday:"short",day:"2-digit",month:"2-digit",timeZone:"UTC"}); } catch { return iso; } };
const kiPct = (p) => (p>0?"+":"")+p+" %";

function DirectorView({hotel, api, setTab}){
  const [d,setD] = useState(null); const [err,setErr] = useState(""); const [busy,setBusy] = useState(""); const [note,setNote] = useState(null);
  const load = useCallback(()=>api("/api/hotels/"+hotel.id+"/director").then(setD).catch(e=>{ setErr(e.message); setD(false); }),[api, hotel.id]);
  useEffect(()=>{ load(); },[load]);
  const gen = async () => { setBusy("gen"); setErr(""); setNote(null);
    try { const r = await api("/api/hotels/"+hotel.id+"/director","POST",{lang:typeof UI_LANG!=="undefined"?UI_LANG:"de"}); setD({...d, director:r.director}); }
    catch(e){ setErr(e.message); } finally { setBusy(""); } };
  const act = async (it, a) => { setBusy(it.id); setErr(""); setNote(null);
    try { const r = await api("/api/hotels/"+hotel.id+"/director/"+it.id+"/"+a,"POST",{});
      setD({...d, director:{...d.director, items:d.director.items.map(x=>x.id===it.id?{...x,status:r.status}:x)}});
      if(a==="apply" && it.aktion==="aufgabe") setNote(tf("Aufgabe angelegt."));
      if(a==="apply" && it.aktion==="preis") setNote(tf("Preis geändert – Online-Buchung und Channel-Manager übernehmen ihn automatisch."));
    } catch(e){ setErr(e.message); } finally { setBusy(""); } };
  const setAuto = async (v) => { try { await api("/api/hotels/"+hotel.id+"/director","PUT",{auto:v}); setD({...d, auto:v}); } catch(e){ setErr(e.message); } };
  if(d===null) return <div style={{color:INK_MUTED}}>{tf("Lädt …")}</div>;
  if(d===false) return <ErrorText>{err}</ErrorText>;
  const dir = d.director, items = dir ? dir.items : [], open = items.filter(i=>i.status==="offen");
  const actLabel = (it) => it.aktion==="aufgabe" ? tf("Als Aufgabe anlegen ({0}, fällig {1})", tf(it.abteilung), kiDay(it.tag))
    : it.aktion==="preis" ? tf("Preis am {0} ändern: {1}", kiDay(it.tag), kiPct(it.prozent)) : tf("Erledigt");
  return (
    <div>
      <BgmHead title={tf("KI-Direktor")} intro={tf("Geht jeden Morgen alle Bereiche durch – Belegung, Team, Preise, Meldungen, Nachtabschluss, Bewertungen, Eröffnungsaufgaben – und schlägt konkrete Schritte vor. Du gibst jeden Vorschlag mit einem Klick frei: Er wird als Aufgabe angelegt oder als Preis übernommen.")} />
      <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center",marginBottom:12}}>
        <button className="btn-primary" disabled={!!busy} onClick={gen}>{busy==="gen" ? tf("Wird erstellt …") : dir ? tf("Neu erstellen") : tf("Vorschläge für heute erstellen")}</button>
        {d.can_edit && <label style={{display:"flex",gap:6,alignItems:"center",fontSize:13.5}}><input type="checkbox" checked={!!d.auto} onChange={e=>setAuto(e.target.checked)} /> {tf("jeden Morgen automatisch erstellen")}</label>}
        {dir && <span style={{fontSize:12.5,color:INK_MUTED}}>{dir.source==="ki" ? tf("Erstellt mit KI") : tf("Erstellt nach festen Regeln (ohne KI)")} · {new Date(dir.at).toLocaleTimeString(UI_LOCALE,{hour:"2-digit",minute:"2-digit"})}</span>}
      </div>
      {err && <ErrorText>{err}</ErrorText>}
      {note && <div style={{color:GOOD_TEXT,fontSize:13.5,marginBottom:10}}>✓ {note}</div>}
      {dir && !items.length && <Card><div style={{fontSize:14}}>{tf("Heute gibt es nichts Dringendes – alles im grünen Bereich.")}</div></Card>}
      {dir && items.length>0 && <div style={{fontSize:13,color:INK_MUTED,marginBottom:8}}>{tf("{0} von {1} Vorschlägen offen", open.length, items.length)}</div>}
      {items.map(it=>(
        <Card key={it.id} style={{marginBottom:8,padding:"12px 14px",opacity:it.status==="offen"?1:0.6}}>
          <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
            <Pill color={BRASS_TEXT} bg={PAPER}>{it.bereich}</Pill>
            {["Kritisch","Hoch"].includes(it.prioritaet) && it.aktion==="aufgabe" && <Pill color={BAD} bg={WARN_SOFT}>{tf(it.prioritaet)}</Pill>}
            <b style={{flex:1,minWidth:200}}>{it.titel}</b>
            {it.status!=="offen" && <Pill color={it.status==="erledigt"?GOOD_TEXT:INK_MUTED} bg={it.status==="erledigt"?GOOD_SOFT:PAPER}>{it.status==="erledigt" ? tf("erledigt") : tf("verworfen")}</Pill>}
          </div>
          {it.warum && <div style={{fontSize:13,color:INK_MUTED,marginTop:4}}>{it.warum}</div>}
          {it.status==="offen" && <div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:8}}>
            <button className="btn-primary" style={{fontSize:13}} disabled={!!busy} onClick={()=>act(it,"apply")}>{actLabel(it)}</button>
            <button style={smallBtn} disabled={!!busy} onClick={()=>act(it,"dismiss")}>{tf("Verwerfen")}</button>
          </div>}
        </Card>))}
      {d.log && d.log.length>0 && <details style={{marginTop:14}}>
        <summary style={{cursor:"pointer",fontSize:13.5}}>{tf("Verlauf der letzten Tage")}</summary>
        <div style={{fontSize:13,marginTop:6}}>{d.log.map((l,i)=><div key={i} style={{padding:"3px 0",borderBottom:`1px solid ${BORDER}`}}><span style={{color:INK_MUTED}}>{kiDay(l.day)}</span> · {l.titel} · <span style={{color:l.status==="erledigt"?GOOD_TEXT:INK_MUTED}}>{l.status==="erledigt" ? tf("erledigt") : tf("verworfen")}</span></div>)}</div>
      </details>}
    </div>
  );
}

function OpeningTwinView({hotel, api}){
  const [d,setD] = useState(null); const [f,setF] = useState(null); const [sim,setSim] = useState(null); const [rep,setRep] = useState(null);
  const [err,setErr] = useState(""); const [busy,setBusy] = useState(""); const [pick,setPick] = useState({}); const [msg,setMsg] = useState("");
  useEffect(()=>{ api("/api/hotels/"+hotel.id+"/opening-twin").then(r=>{ setD(r); setSim(r.sim);
    setF({start:r.input.start, days:String(r.input.days), rooms:String(r.input.rooms), ramp_from:String(r.input.ramp_from), ramp_to:String(r.input.ramp_to), avg_stay:String(r.input.avg_stay).replace(".",","), seed:r.input.seed,
      staff:Object.fromEntries(Object.keys(r.rules).map(k=>[k, r.input.staff[k]==null?"":String(r.input.staff[k])]))}); }).catch(e=>{ setErr(e.message); setD(false); }); },[api, hotel.id]);
  const body = (extra) => ({...f, avg_stay:String(f.avg_stay).replace(",","."), staff:Object.fromEntries(Object.entries(f.staff).filter(([,v])=>String(v).trim()!=="").map(([k,v])=>[k,Number(v)])), lang:typeof UI_LANG!=="undefined"?UI_LANG:"de", ...extra});
  const run = async (report) => { setBusy(report?"rep":"run"); setErr(""); setMsg("");
    try { const r = await api("/api/hotels/"+hotel.id+"/opening-twin","POST",body({report})); setSim(r.sim); setRep(r.report||null); setPick({}); }
    catch(e){ setErr(e.message); } finally { setBusy(""); } };
  const drills = async () => { setBusy("drill"); setErr(""); setMsg("");
    try { const r = await api("/api/hotels/"+hotel.id+"/opening-twin/drills","POST",{keys:Object.keys(pick).filter(k=>pick[k])}); setMsg(tf("{0} Probe-Aufgaben angelegt (fällig {1}).", r.created, kiDay(r.due))); setPick({}); }
    catch(e){ setErr(e.message); } finally { setBusy(""); } };
  if(d===null) return <div style={{color:INK_MUTED}}>{tf("Lädt …")}</div>;
  if(d===false) return <ErrorText>{err}</ErrorText>;
  const depts = Object.keys(f.staff), inp = (k, label, mode) => <Field label={label}><input className="input" type={mode==="date"?"date":"text"} inputMode={mode==="date"?undefined:"decimal"} value={f[k]} onChange={e=>setF({...f,[k]:e.target.value})} /></Field>;
  return (
    <div>
      <BgmHead title={tf("Eröffnungs-Zwilling")} intro={tf("Spielt die ersten Wochen nach der Eröffnung durch: Belegung steigt langsam an, Gäste reisen an und ab, dazu realistische Zwischenfälle. Du siehst vorher, an welchen Tagen Personal fehlt und welche Abläufe ihr proben solltet.")} />
      <Card style={{marginBottom:12}}>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(140px, 1fr))",gap:"0 8px"}}>
          {inp("start", tf("Erster Tag"), "date")}{inp("days", tf("Tage"))}{inp("rooms", tf("Zimmer"))}
          {inp("ramp_from", tf("Belegung am Anfang (%)"))}{inp("ramp_to", tf("Belegung am Ende (%)"))}{inp("avg_stay", tf("Aufenthalt (Nächte)"))}
        </div>
        <div style={{fontSize:12.5,fontWeight:600,margin:"6px 0 4px"}}>{tf("Geplantes Personal je Abteilung (Köpfe)")}</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(170px, 1fr))",gap:"0 8px"}}>
          {depts.map(k=><Field key={k} label={tf(k)}><input className="input" inputMode="numeric" placeholder={tf("nicht geplant")} value={f.staff[k]} onChange={e=>setF({...f,staff:{...f.staff,[k]:e.target.value}})} /></Field>)}
        </div>
        <div style={{fontSize:12,color:INK_MUTED,marginBottom:8}}>{tf("Vorbelegt aus dem Stellenplan (Eröffnung → Personal) und den Besetzungsregeln im Dienstplan. Je Kopf rechnet der Zwilling mit 5 von 7 Tagen und etwas Ausfall.")}</div>
        <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
          <button className="btn-primary" disabled={!!busy} onClick={()=>run(false)}>{busy==="run" ? tf("Rechnet …") : tf("Durchspielen")}</button>
          <button style={smallBtn} disabled={!!busy} onClick={()=>{ setF({...f, seed:(Number(f.seed)||1)+1}); setTimeout(()=>run(false)); }}>{tf("Andere Zwischenfälle")}</button>
          <button style={smallBtn} disabled={!!busy} onClick={()=>run(true)}>{busy==="rep" ? tf("Schreibt Bericht …") : d.ai ? tf("KI-Bericht") : tf("Bericht")}</button>
        </div>
      </Card>
      {err && <ErrorText>{err}</ErrorText>}
      {sim && <>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(150px, 1fr))",gap:8,marginBottom:12}}>
          {[[tf("Übernachtungen"), sim.summary.room_nights.toLocaleString(UI_LOCALE)], [tf("Anreisen"), sim.summary.arrivals.toLocaleString(UI_LOCALE)], [tf("Ø Belegung"), sim.summary.avg_occupancy+" %"], [tf("Tage mit Personalmangel"), sim.summary.short_days+" / "+sim.days.length]].map(([l,v],i)=>
            <Card key={i} style={{padding:"10px 12px"}}><div style={{fontSize:12,color:INK_MUTED}}>{l}</div><div style={{fontSize:20,fontWeight:700,color:i===3&&sim.summary.short_days?BAD:undefined}}>{v}</div></Card>)}
        </div>
        {rep && <Card style={{marginBottom:12}}>
          <b>{rep.source==="ki" ? tf("KI-Bericht") : tf("Bericht")}</b>
          <div style={{fontSize:14,margin:"6px 0"}}>{rep.fazit}</div>
          {rep.risiken.length>0 && <><div style={{fontSize:12.5,fontWeight:600,marginTop:6}}>{tf("Risiken")}</div><ul style={{margin:"4px 0",paddingInlineStart:18,fontSize:13.5}}>{rep.risiken.map((x,i)=><li key={i}>{x}</li>)}</ul></>}
          {rep.empfehlungen.length>0 && <><div style={{fontSize:12.5,fontWeight:600,marginTop:6}}>{tf("Empfehlungen")}</div><ul style={{margin:"4px 0",paddingInlineStart:18,fontSize:13.5}}>{rep.empfehlungen.map((x,i)=><li key={i}>{x}</li>)}</ul></>}
        </Card>}
        <div className="card" style={{padding:0,overflowX:"auto",marginBottom:12}}>
          <table style={{width:"100%",borderCollapse:"collapse",fontSize:13}}>
            <thead><tr style={{borderBottom:`2px solid ${BORDER}`}}><th style={bgmTh}>{tf("Abteilung")}</th><th style={bgmThR}>{tf("Geplant")}</th><th style={bgmThR}>{tf("Nötig (Köpfe)")}</th><th style={bgmThR}>{tf("Tage zu wenig")}</th><th style={bgmThR}>{tf("Größte Lücke")}</th><th style={bgmTh}>{tf("Erstmals")}</th></tr></thead>
            <tbody>{sim.bottlenecks.map(b=><tr key={b.department} style={{borderBottom:`1px solid ${BORDER}`}}>
              <td style={bgmTd}>{tf(b.department)}</td><td style={bgmTdR}>{b.headcount==null ? "–" : b.headcount}</td><td style={bgmTdR}>{b.needed_headcount}</td>
              <td style={{...bgmTdR,color:b.days_short?BAD:GOOD_TEXT,fontWeight:600}}>{b.headcount==null ? tf("kein Plan") : b.days_short}</td><td style={bgmTdR}>{b.max_gap||"–"}</td><td style={bgmTd}>{b.first_day ? kiDay(b.first_day) : "–"}</td></tr>)}</tbody>
          </table>
        </div>
        <details style={{marginBottom:12}}>
          <summary style={{cursor:"pointer",fontSize:13.5}}>{tf("Tag für Tag")}</summary>
          <div className="card" style={{padding:0,overflowX:"auto",marginTop:6}}>
            <table style={{width:"100%",borderCollapse:"collapse",fontSize:12.5}}>
              <thead><tr style={{borderBottom:`2px solid ${BORDER}`}}><th style={bgmTh}>{tf("Datum")}</th><th style={bgmThR}>{tf("Belegung")}</th><th style={bgmThR}>{tf("Anreisen")}</th><th style={bgmThR}>{tf("Abreisen")}</th>{sim.bottlenecks.map(b=><th key={b.department} style={bgmThR}>{tf(b.department)}</th>)}</tr></thead>
              <tbody>{sim.days.map(x=><tr key={x.day} style={{borderBottom:`1px solid ${BORDER}`}}>
                <td style={{...bgmTd,whiteSpace:"nowrap"}}>{kiDay(x.day)}{sim.incidents.some(i=>i.day===x.day) ? " ⚠" : ""}</td><td style={bgmTdR}>{x.occupancy} %</td><td style={bgmTdR}>{x.arrivals}</td><td style={bgmTdR}>{x.departures}</td>
                {sim.bottlenecks.map(b=>{ const v = x.depts[b.department], short = v.have!=null && v.need>v.have; return <td key={b.department} style={{...bgmTdR,color:short?BAD:undefined,fontWeight:short?700:400}}>{v.need}{v.have!=null ? " / "+v.have : ""}</td>; })}</tr>)}</tbody>
            </table>
          </div>
          <div style={{fontSize:12,color:INK_MUTED,marginTop:4}}>{tf("Je Abteilung: nötig / verfügbar. ⚠ = Zwischenfall an diesem Tag.")}</div>
        </details>
        <Card>
          <b>{tf("Zwischenfälle im Probelauf")}</b>
          <div style={{fontSize:13,color:INK_MUTED,margin:"2px 0 6px"}}>{tf("Wähle aus, was ihr vor der Eröffnung proben wollt – daraus werden Aufgaben für die Abteilungen.")}</div>
          {sim.incidents.map(x=><label key={x.key} style={{display:"flex",gap:10,alignItems:"flex-start",padding:"7px 0",borderTop:`1px solid ${BORDER}`,cursor:"pointer"}}>
            <input type="checkbox" style={{marginTop:3}} checked={!!pick[x.key]} onChange={e=>setPick({...pick,[x.key]:e.target.checked})} />
            <span><b style={{fontWeight:600}}>{kiDay(x.day)} · {tf(x.titel)}</b> <span style={{fontSize:12,color:INK_MUTED}}>({tf(x.abteilung)})</span><div style={{fontSize:13,color:INK_MUTED}}>{tf("Probe:")} {tf(x.probe)}</div></span>
          </label>)}
          <button className="btn-primary" style={{marginTop:8}} disabled={!!busy || !Object.values(pick).some(Boolean)} onClick={drills}>{tf("Als Probe-Aufgaben anlegen")}</button>
          {msg && <div style={{color:GOOD_TEXT,fontSize:13.5,marginTop:8}}>✓ {msg}</div>}
        </Card>
      </>}
    </div>
  );
}

const BM_LABELS = {readiness:["Erledigte Eröffnungsaufgaben","%"], overdue:["Überfällige Aufgaben","%"], occupancy:["Belegung (letzte 30 Tage)","%"], adr:["Durchschnittspreis je Nacht (30 Tage)","€"], rating:["Bewertungen (0–10, letzte 180 Tage)",""]};
function BenchmarkView({hotel, api}){
  const [d,setD] = useState(null); const [err,setErr] = useState("");
  useEffect(()=>{ api("/api/hotels/"+hotel.id+"/benchmark").then(setD).catch(e=>{ setErr(e.message); setD(false); }); },[api, hotel.id]);
  if(d===null) return <div style={{color:INK_MUTED}}>{tf("Lädt … (der Vergleich wird alle 6 Stunden neu berechnet)")}</div>;
  if(d===false) return <ErrorText>{err}</ErrorText>;
  const money = moneyOf(hotel);
  const fmt = (k, v) => v==null ? "–" : k==="adr" ? money(v) : BM_LABELS[k][1]==="%" ? v.toLocaleString(UI_LOCALE)+" %" : v.toLocaleString(UI_LOCALE);
  const verdict = (k, m) => { if(!m.enough || m.own==null) return null; const better = m.lower_better ? m.own<=m.p25 : m.own>=m.p75, worse = m.lower_better ? m.own>=m.p75 : m.own<=m.p25;
    return better ? [tf("besser als die meisten"), GOOD_TEXT, GOOD_SOFT] : worse ? [tf("schwächer als die meisten"), BAD, WARN_SOFT] : [tf("im Mittelfeld"), INK_MUTED, PAPER]; };
  return (
    <div>
      <BgmHead title={tf("Eröffnungs-Vergleich")} intro={tf("So steht dein Haus im Vergleich zu anderen Hotels auf Ouverture – vor der Eröffnung beim Fortschritt, danach bei Belegung, Preis und Bewertungen. Völlig anonym: Es werden nur Median und Spannbreite gezeigt, und nur wenn mindestens {0} Vergleichshotels Daten haben.", d.min_peers)} />
      <div style={{fontSize:13,color:INK_MUTED,marginBottom:10}}>{tf("Vergleichsgruppe: {0} · {1} Hotels insgesamt · Stand {2}", d.group==="alle Hotels" ? tf("alle Hotels") : tf(d.group), d.hotels, new Date(d.as_of).toLocaleString(UI_LOCALE,{dateStyle:"short",timeStyle:"short"}))}{d.pre_opening && d.days_to_opening!=null ? " · "+tf("noch {0} Tage bis zur Eröffnung", d.days_to_opening) : ""}</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(260px, 1fr))",gap:10}}>
        {Object.keys(BM_LABELS).map(k=>{ const m = d.metrics[k]; if(!m) return null; const v = verdict(k, m);
          const max = m.enough ? Math.max(m.p75, m.own||0, m.median)*1.15 || 1 : 1, pos = (x) => Math.min(100, Math.max(0, (x/max)*100))+"%";
          return <Card key={k} style={{padding:"12px 14px"}}>
            <div style={{fontSize:12.5,color:INK_MUTED}}>{tf(BM_LABELS[k][0])}</div>
            <div style={{display:"flex",alignItems:"baseline",gap:8,flexWrap:"wrap",margin:"2px 0 6px"}}>
              <span style={{fontSize:22,fontWeight:700}}>{fmt(k, m.own)}</span>
              {m.enough && <span style={{fontSize:13,color:INK_MUTED}}>{tf("Median {0}", fmt(k, m.median))}</span>}
              {v && <Pill color={v[1]} bg={v[2]}>{v[0]}</Pill>}
            </div>
            {m.enough ? <div aria-hidden="true" style={{position:"relative",height:10,background:PAPER,borderRadius:5,margin:"8px 0 4px"}}>
              <div style={{position:"absolute",insetInlineStart:pos(m.p25),width:`calc(${pos(m.p75)} - ${pos(m.p25)})`,top:0,bottom:0,background:BORDER,borderRadius:5}} />
              <div style={{position:"absolute",insetInlineStart:pos(m.median),top:-2,bottom:-2,width:2,background:INK_MUTED}} />
              {m.own!=null && <div style={{position:"absolute",insetInlineStart:`calc(${pos(m.own)} - 6px)`,top:-3,width:12,height:16,borderRadius:3,background:BRASS_TEXT}} />}
            </div> : <div style={{fontSize:12.5,color:INK_MUTED}}>{tf("Noch zu wenige Vergleichshotels ({0} von {1}).", m.n, d.min_peers)}</div>}
            {m.enough && <div style={{fontSize:12,color:INK_MUTED}}>{tf("Mittlere Hälfte: {0} bis {1} · {2} Hotels", fmt(k, m.p25), fmt(k, m.p75), m.n)}</div>}
            <div style={{fontSize:11.5,color:INK_MUTED,marginTop:2}}>{m.scope==="gleicher Abstand zur Eröffnung (±45 Tage)" ? tf("Verglichen mit Häusern im gleichen Abstand zur Eröffnung (±45 Tage)") : null}</div>
          </Card>; })}
      </div>
    </div>
  );
}

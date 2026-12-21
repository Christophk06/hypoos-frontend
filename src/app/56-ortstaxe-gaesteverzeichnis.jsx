// ============================================================ Paket 052: Ortstaxe mit Regeln (Betrag oder Prozent) und Gästeverzeichnis Österreich
// Gerechnet wird nur im Server (city-tax.js); Rechte setzt die Datenbank (Migration 052).

// ------------------------------------------------------------ Ortstaxe / Nächtigungsabgabe
const ctNum = (v) => v==null || v==="" ? "" : String(v).replace(".", /,/.test((1.5).toLocaleString(UI_LOCALE)) ? "," : ".");
const ctPct = (v) => Number(v).toLocaleString(UI_LOCALE,{maximumFractionDigits:4})+" %";
function TourismTaxView({hotel, api}){
  const [year,setYear] = useState(Number(todayIso().slice(0,4)));
  const [d,setD] = useState(null); const [msg,setMsg] = useState(null); const [form,setForm] = useState(null); const [busy,setBusy] = useState(false);
  const money = moneyOf(hotel);
  const load = useCallback(()=>api("/api/hotels/"+hotel.id+"/tourism-tax?year="+year).then(setD).catch(e=>{ setMsg({ok:false,text:e.message}); setD(false); }),[api, hotel.id, year]);
  useEffect(()=>{ load(); },[load]);
  // Paket 052 (PMS): mit Ouverture als PMS Nächtigungen je Monat aus den Reservierungen vorschlagen
  const [sug,setSug] = useState(null);
  useEffect(()=>{ if(hotel.pms_mode==="intern") api("/api/hotels/"+hotel.id+"/pms/overnights?year="+year).then(x=>setSug(x.months)).catch(()=>setSug(null)); else setSug(null); },[api, hotel.id, hotel.pms_mode, year]);
  if(d===null) return <div style={{color:INK_MUTED}}>{tf("Lädt …")}</div>;
  if(d===false) return <div>{msg && <ErrorText>{msg.text}</ErrorText>}</div>;
  const val = (r) => r.kind==="prozent" ? tf("{0} vom Nächtigungspreis", ctPct(r.value)) : tf("{0} je Person und Nacht", money(r.value));
  const run = async (fn, ok) => { setBusy(true); setMsg(null); try { await fn(); await load(); if(ok) setMsg({ok:true,text:ok}); return true; } catch(e){ setMsg({ok:false,text:e.message}); return false; } finally { setBusy(false); } };
  const addRule = async () => { if(await run(()=>api("/api/hotels/"+hotel.id+"/city-tax-rules","POST",form), tf("Gespeichert."))) setForm(null); };
  const usePreset = () => run(async ()=>{ for(const r of d.preset.rules) if(!d.rules.some(x=>x.valid_from===r.valid_from)) await api("/api/hotels/"+hotel.id+"/city-tax-rules","POST",{...r, source_url:d.preset.source_url}); }, tf("Gespeichert."));
  const del = (r) => { if(window.confirm(tf("Diesen Satz löschen? Auch frühere Monate werden dann ohne ihn gerechnet."))) run(()=>api("/api/city-tax-rules/"+r.id,"DELETE")); };
  const saveMonth = (c, patch, part) => {
    const body = {month:c.month, base_mode:c.base_mode, note:c.note, overnight_stays:c.stays, exempt_stays:c.exempt, base_amount:c.parts[0].base_amount, ...(part?{}:patch)};
    if(c.split) body.parts = c.parts.map(p=>({from:p.from, overnight_stays:p.overnight_stays, exempt_stays:p.exempt_stays, base_amount:p.base_amount, ...(p.from===part?patch:{})}));
    run(()=>api("/api/hotels/"+hotel.id+"/tourism-tax","PUT",body));
  };
  const anyPct = d.calc.some(c=>c.parts.some(p=>p.kind==="prozent"));
  const presetOpen = d.preset && d.preset.rules.some(r=>!d.rules.some(x=>x.valid_from===r.valid_from));
  const int = (v) => Math.max(0, parseInt(v,10)||0);
  const total = d.calc.reduce((s,c)=>s+(c.amount||0),0), missing = d.calc.filter(c=>c.saved && c.amount==null).length;
  const cell = {textAlign:"center",padding:"6px 4px"};
  // Nur speichern, wenn sich der Wert geändert hat
  const field = (c, p, k, label, w, mode, parse) => { const start = k==="base_amount" ? ctNum(p[k]) : String(p[k]||"");
    return <input className="input" style={{width:w}} inputMode={mode} defaultValue={start} onBlur={e=>{ if(e.target.value.trim()!==start) saveMonth(c,{[k]:parse(e.target.value)},p.part); }} aria-label={label} />; };
  return (
    <div>
      <div style={{fontSize:13.5,color:INK_MUTED,marginBottom:12}}>{tf("Ortstaxe bzw. Nächtigungsabgabe je Monat. Satz und Befreiungen regelt das Land oder die Gemeinde – bitte dort bestätigen lassen. Es zählt die Nacht, nicht das Buchungsdatum.")}</div>
      {msg && <div role={msg.ok?"status":"alert"} style={{color:msg.ok?GOOD:BAD,fontSize:13,marginBottom:10}}>{msg.text}</div>}
      {d.upcoming && <Card style={{marginBottom:14,background:WARN_SOFT}}><div style={{fontSize:13.5}}><b>{tf("Neuer Satz ab {0}", fmtDate(d.upcoming.valid_from))}:</b> {val(d.upcoming)}. {tf("Bitte prüfen, ob er noch stimmt.")}</div></Card>}
      {presetOpen && <Card style={{marginBottom:14,borderColor:BRASS}}>
        <div style={{fontWeight:700}}>{tf("Vorschlag für {0}", d.preset.name)}</div>
        <div style={{fontSize:13.5,margin:"6px 0"}}>{d.preset.rules.map(r=><div key={r.valid_from}>{tf("ab {0}", fmtDate(r.valid_from))}: {ctPct(r.value)}</div>)}</div>
        <div style={{fontSize:12.5,color:INK_MUTED,marginBottom:8}}>{tf("Stand {0}. Wien rechnet in Prozent vom Nächtigungspreis. Wurde bisher ein fester Betrag verwendet, bitte frühere Monate prüfen.", fmtDate(d.preset.checked))} <a href={d.preset.source_url} target="_blank" rel="noopener noreferrer">{tf("Quelle: Stadt Wien")}</a></div>
        <button className="btn-primary" style={{minHeight:44}} disabled={busy} onClick={usePreset}>{tf("Sätze übernehmen")}</button>
      </Card>}
      <Card style={{marginBottom:14}}>
        <div style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}><div style={{fontWeight:700,flex:1}}>{tf("Sätze")}</div>
          {!form && <button style={{...smallBtn,minHeight:44}} onClick={()=>setForm({kind:"betrag", value:"", valid_from:todayIso(), vat_rate:"10", min_age:"", note:""})}>{tf("Satz hinzufügen")}</button>}</div>
        {!d.rules.length && !form && <div style={{fontSize:13.5,color:INK_MUTED,marginTop:8}}>{tf("Noch kein Satz hinterlegt. Ohne Satz wird kein Betrag berechnet.")}</div>}
        {d.rules.map(r=>{ const old = r.valid_from<="2000-01-01"; return <div key={r.id} style={{display:"flex",gap:10,alignItems:"center",padding:"8px 0",borderTop:`1px solid ${BORDER}`,marginTop:8,fontSize:14}}>
          <div style={{flex:1}}><b>{val(r)}</b> <span style={{color:INK_MUTED}}>· {old ? tf("bisheriger Satz") : tf("ab {0}", fmtDate(r.valid_from))}{r.min_age ? " · "+tf("befreit unter {0} Jahren", r.min_age) : ""}{r.kind==="prozent" ? " · "+tf("Umsatzsteuer {0}", ctPct(r.vat_rate)) : ""}</span>
            {r.note && !old && <div style={{fontSize:12.5,color:INK_MUTED}} data-no-i18n="">{r.note}</div>}</div>
          <button style={{...linkBtn,minHeight:44}} disabled={busy} onClick={()=>del(r)}>{tf("Löschen")}</button></div>; })}
        {form && <div style={{borderTop:`1px solid ${BORDER}`,marginTop:10,paddingTop:12}}>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(180px, 1fr))",gap:"0 12px"}}>
            <Field label={tf("Berechnung")}><select className="input" value={form.kind} onChange={e=>setForm({...form,kind:e.target.value})}><option value="betrag">{tf("Betrag je Person und Nacht")}</option><option value="prozent">{tf("Prozent vom Nächtigungspreis")}</option></select></Field>
            <Field label={form.kind==="prozent" ? tf("Satz in %") : tf("Betrag ({0})", hotel.currency||"EUR")}><input className="input" inputMode="decimal" value={form.value} onChange={e=>setForm({...form,value:e.target.value})} /></Field>
            <Field label={tf("Gültig ab (erste Nacht)")}><input className="input" type="date" value={form.valid_from} onChange={e=>setForm({...form,valid_from:e.target.value})} /></Field>
            {form.kind==="prozent" && <Field label={tf("Umsatzsteuer auf die Nächtigung in % (0 = ohne)")}><input className="input" inputMode="decimal" value={form.vat_rate} onChange={e=>setForm({...form,vat_rate:e.target.value})} /></Field>}
            <Field label={tf("Befreit unter (Jahre, freiwillig)")}><input className="input" inputMode="numeric" value={form.min_age} onChange={e=>setForm({...form,min_age:e.target.value})} /></Field>
            <Field label={tf("Notiz, z. B. Befreiungen und Quelle")}><input className="input" value={form.note} maxLength={500} onChange={e=>setForm({...form,note:e.target.value})} /></Field>
          </div>
          <button className="btn-primary" style={{minHeight:44}} disabled={busy} onClick={addRule}>{tf("Speichern")}</button> <button style={{...linkBtn,minHeight:44}} onClick={()=>setForm(null)}>{tf("Abbrechen")}</button>
        </div>}
      </Card>
      <Field label={tf("Jahr")}><select className="input" style={{width:120}} value={year} onChange={e=>setYear(Number(e.target.value))}>{[-2,-1,0,1].map(x=>Number(todayIso().slice(0,4))+x).map(y=><option key={y} value={y}>{y}</option>)}</select></Field>
      {anyPct && <div style={{fontSize:13,color:INK_MUTED,marginBottom:10}}>{tf("Nächtigungsentgelt: nur der abgabepflichtige Teil, ohne ortsübliches Frühstück und ohne befreite Gäste. Wähle je Monat, ob der Betrag netto ist oder der Endpreis mit Umsatzsteuer und Ortstaxe.")}</div>}
      <Card style={{padding:0,overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:13.5,minWidth:anyPct?760:520}}>
        <thead><tr style={{color:INK_MUTED,fontSize:12}}><th style={{textAlign:"start",padding:10}}>{tf("Monat")}</th><th>{tf("Nächtigungen")}</th><th>{tf("davon befreit")}</th>{anyPct && <th>{tf("Nächtigungsentgelt")}</th>}<th>{tf("Satz")}</th><th style={{textAlign:"end",paddingInlineEnd:10}}>{tf("Betrag")}</th></tr></thead>
        <tbody>{d.calc.map(c=>{
          const name = new Date(c.month+"-01T12:00:00Z").toLocaleDateString(UI_LOCALE,{month:"long",timeZone:"UTC"}), rows = c.split ? c.parts.map(p=>({...p, part:p.from})) : [{...c.parts[0], overnight_stays:c.stays, exempt_stays:c.exempt}];
          return rows.map((p,i)=>{ const label = c.split ? fmtDate(p.from)+" – "+fmtDate(p.to) : name; return (
            <tr key={c.month+"|"+i+"|"+p.overnight_stays+"|"+p.exempt_stays+"|"+p.base_amount} style={{borderTop:`1px solid ${BORDER}`}}>
              <td style={{padding:10}}>{i===0 && <div>{name}</div>}{c.split && <div style={{fontSize:12,color:INK_MUTED}}>{label}</div>}
                {i===0 && c.parts.some(x=>x.kind==="prozent") && <select className="input" style={{fontSize:12,marginTop:4,width:130}} value={c.base_mode} onChange={e=>saveMonth(c,{base_mode:e.target.value})} aria-label={tf("Art des Betrags")+" "+name}><option value="netto">{tf("netto")}</option><option value="endpreis">{tf("Endpreis")}</option></select>}
                {i===0 && !c.split && sug && sug[c.month] && sug[c.month].stays>0 && sug[c.month].stays!==c.stays && <div style={{fontSize:12,color:INK_MUTED,marginTop:4}}>
                  <span title={tf("davon Kinder: {0}", sug[c.month].children)}>{tf("laut Reservierungen")}: {sug[c.month].stays}</span> <button style={{...linkBtn,padding:0}} disabled={busy} onClick={()=>saveMonth(c,{overnight_stays:sug[c.month].stays})}>{tf("übernehmen")}</button></div>}
                {i===0 && c.needs_split && <div style={{fontSize:12,color:WARN_TEXT}}>{tf("Neuer Satz im Monat: bitte auf die Zeiträume aufteilen (bisher {0} Nächtigungen).", c.stays)}</div>}</td>
              <td style={cell}>{field(c, p, "overnight_stays", tf("Nächtigungen")+" "+label, 84, "numeric", int)}</td>
              <td style={cell}>{field(c, p, "exempt_stays", tf("davon befreit")+" "+label, 84, "numeric", int)}</td>
              {anyPct && <td style={cell}>{p.kind==="prozent" ? field(c, p, "base_amount", tf("Nächtigungsentgelt")+" "+label, 120, "decimal", v=>v.trim()) : "–"}</td>}
              <td style={cell}>{p.kind==="prozent" ? ctPct(p.value) : p.kind==="betrag" ? money(p.value) : "–"}</td>
              <td style={{textAlign:"end",paddingInlineEnd:10}}>{p.amount!=null && !c.needs_split ? money(p.amount) : <span style={{color:WARN_TEXT}}>{p.kind==="prozent" ? tf("Entgelt fehlt") : "–"}</span>}</td>
            </tr>); }); })}
          <tr style={{borderTop:`2px solid ${INK}`,fontWeight:700}}><td style={{padding:10}}>{tf("Summe")}{missing>0 && <div style={{fontSize:12,fontWeight:400,color:WARN_TEXT}}>{tf("{0} Monate unvollständig", missing)}</div>}</td><td style={cell}>{d.calc.reduce((s,c)=>s+c.stays,0)}</td><td style={cell}>{d.calc.reduce((s,c)=>s+c.exempt,0)}</td>{anyPct && <td></td>}<td></td><td style={{textAlign:"end",paddingInlineEnd:10}}>{money(total)}</td></tr>
        </tbody></table></Card>
      <div style={{fontSize:12.5,color:INK_MUTED,marginTop:10}}>{tf("Für Storno und Nichtanreise fällt keine Ortstaxe an, weil kein Aufenthalt stattfindet. Befreiungen brauchen einen Nachweis. Das ist keine Steuerberatung.")}</div>
    </div>
  );
}

// ------------------------------------------------------------ Gästeverzeichnis Österreich (§ 10 MeldeG)
const GR_GENDERS = ["weiblich","männlich","divers","inter","offen","unbekannt"];
const GR_DOCS = ["Reisepass","Personalausweis","Sonstiges"];
function grAustria(hotel){ const c = String((hotel&&hotel.country)||"").trim().toUpperCase(); return c ? /^(AT|AUT|ÖSTERREICH|OESTERREICH|AUSTRIA|AUTRICHE)$/.test(c) : /^AT(-|$)/.test(String((hotel&&hotel.holiday_region)||"")); }
const grName = (e) => [e.first_name, e.last_name].filter(Boolean).join(" ");
function grSheetHtml(e, hotel){
  const row = (l, v) => '<tr><td class="k">'+fsT(l)+'</td><td>'+(v ? fsEsc(v) : '<span style="display:inline-block;width:70%;border-bottom:1px solid #9aa3af">&nbsp;</span>')+'</td></tr>';
  const grp = e.kind==="gruppe", comp = (e.companions||[]).length ? e.companions : [{},{},{}];
  const f = (l, v) => '<div class="f"><div class="l">'+fsT(l)+'</div><div class="v">'+fsEsc(v||"–")+'</div></div>';
  return '<div class="fs" style="--fs-accent:'+fsEsc(hotel.brand_color||"#A9834B")+'">'+fsHead(hotel, translateString("Gästeverzeichnisblatt"), e.register_no ? translateString("Nr.")+" "+e.register_no : "")
    + '<div class="facts">'+f("Anreise", e.arrival_date && fmtDate(e.arrival_date))+f("Abreise", e.departed_on ? fmtDate(e.departed_on) : e.departure_date && fmtDate(e.departure_date))+f("Zimmer", e.room)+f("Personen", e.register_no ? String(1+(e.companions||[]).length) : "")+'</div>'
    + (e.replaces_no ? '<div class="box">'+fsEsc(tf("Korrektur der Eintragung Nr. {0}", e.replaces_no))+'</div>' : '')
    + '<div class="box"><table class="dp">'+row("Vorname", e.first_name)+row("Familienname", e.last_name)+row("Geburtsdatum", e.birth_date && fmtDate(e.birth_date))+row("Geschlecht", e.gender && translateString(e.gender))
    + row("Staatsangehörigkeit", e.nationality && gtCountryName(e.nationality))+row("Herkunftsland", e.origin_country && gtCountryName(e.origin_country))+row("Straße und Hausnummer", e.street)+row("PLZ und Ort", [e.zip,e.city].filter(Boolean).join(" "))+row("Wohnsitzland", e.address_country && gtCountryName(e.address_country))
    + (e.nationality==="AT" ? "" : row("Reisedokument", e.id_doc_type && translateString(e.id_doc_type))+row("Dokumentnummer", e.id_doc_number)+row("Ausgestellt am", e.id_doc_issued_on && fmtDate(e.id_doc_issued_on))+row("Ausstellende Behörde", e.id_doc_authority))+'</table></div>'
    + (e.register_no && !(e.companions||[]).length ? "" : '<div class="box" style="margin-top:10px"><h3>'+fsT(grp?"Sammelliste der Reisegruppe":"Mitreisende Familie")+'</h3><table class="dp"><tr><td class="k">'+fsT("Name")+'</td><td class="k">'+fsT(grp?"Staatsangehörigkeit":"Geburtsdatum")+'</td>'+(grp?'<td class="k">'+fsT("Reisedokument")+'</td>':'')+'</tr>'
      + comp.map(c=>'<tr><td>'+fsEsc(c.name||"")+'&nbsp;</td><td>'+fsEsc(grp ? (c.nationality ? gtCountryName(c.nationality) : "") : (c.birth_date ? fmtDate(c.birth_date) : ""))+'</td>'+(grp?'<td>'+fsEsc([c.id_doc_type&&translateString(c.id_doc_type),c.id_doc_number,c.id_doc_authority].filter(Boolean).join(", "))+'</td>':'')+'</tr>').join("")+'</table></div>')
    + '<div class="sig"><div>'+(e.signed_at ? fsEsc(fmtDateTime(e.signed_at))+'<br>' : '')+fsT("Ort, Datum")+'</div><div>'+(e.signature_data ? '<img src="'+fsEsc(e.signature_data)+'" style="height:56px;max-width:100%;display:block" />' : '')+fsT("Unterschrift des Gastes")+'</div></div>'
    + '<div class="ft"><span>'+fsT("Gästeverzeichnis nach § 10 Meldegesetz")+'</span><span>'+fsEsc(fmtDateTime(new Date().toISOString()))+'</span></div></div>';
}
// Sammelliste: je Zeile Name; Land; Dokument; Nummer; Behörde (aus Excel eingefügt: mit Tabulator)
function grParseGroup(text){
  const doc = (v) => { const s = String(v||"").trim().toLowerCase(); return !s ? "" : /pass/.test(s) ? "Reisepass" : /ausweis|^id/.test(s) ? "Personalausweis" : "Sonstiges"; };
  return String(text||"").split(/\r?\n/).map(l=>l.split(/\t|;/).map(x=>x.trim())).filter(c=>c[0]).map(([name,nationality,d,id_doc_number,id_doc_authority])=>({name, nationality:(nationality||"").toUpperCase(), id_doc_type:doc(d), id_doc_number:id_doc_number||"", id_doc_authority:id_doc_authority||""}));
}
function GrCountry({label, value, onChange}){
  const [other,setOther] = useState(false); const list = value && !GT_COUNTRIES.includes(value) ? [value,...GT_COUNTRIES] : GT_COUNTRIES;
  return <Field label={label}>{other
    ? <input className="input" autoFocus maxLength={2} value={value} onChange={e=>onChange(e.target.value.toUpperCase().replace(/[^A-Z]/g,""))} placeholder={tf("Ländercode mit zwei Buchstaben")} aria-label={label+" – "+tf("Ländercode mit zwei Buchstaben")} />
    : <select className="input" value={value} onChange={e=>{ if(e.target.value==="*"){ setOther(true); onChange(""); } else onChange(e.target.value); }}><option value="">{tf("Bitte wählen")}</option>{list.map(c=><option key={c} value={c} data-no-i18n="">{gtCountryName(c)}</option>)}<option value="*">{tf("Anderes Land (Code)")}</option></select>}</Field>;
}
function GrForm({guest, start, replaces, api, onDone, onCancel}){
  const [f,setF] = useState(()=>({first_name:"",last_name:"",birth_date:"",gender:"",nationality:"",origin_country:"",street:"",zip:"",city:"",address_country:"",id_doc_type:"",id_doc_number:"",id_doc_issued_on:"",id_doc_authority:"",departure_date:guest.departure_date||"",room:guest.assigned_room||"",kind:"einzel",companions:[],
    ...Object.fromEntries(Object.entries(start||{}).filter(([,v])=>v!=null))}));
  const [group,setGroup] = useState(()=>start && start.kind==="gruppe" ? (start.companions||[]).map(c=>[c.name,c.nationality,c.id_doc_type,c.id_doc_number,c.id_doc_authority].map(x=>x||"").join("; ")).join("\n") : "");
  const [sig,setSig] = useState(null); const [busy,setBusy] = useState(false); const [err,setErr] = useState("");
  const set = (k) => (e) => setF(x=>({...x,[k]:e && e.target ? e.target.value : e}));
  const inp = (k, label, p) => <Field label={label}><input className="input" value={f[k]||""} onChange={set(k)} autoComplete="off" {...(p||{})} /></Field>;
  const isGroup = f.kind==="gruppe", foreign = !!f.nationality && f.nationality!=="AT";
  const setC = (i, k, v) => setF(x=>({...x, companions:x.companions.map((c,j)=>j===i?{...c,[k]:v}:c)}));
  const submit = async () => { setBusy(true); setErr("");
    const {id, register_no, replaces_id, signed_at, departed_on, arrival_date, ...data} = f;
    try { const r = await api("/api/arrivals/"+guest.id+"/register","POST",{...data, companions:isGroup ? grParseGroup(group) : f.companions, signature_data:sig, replaces_id:replaces||null}); onDone(r); }
    catch(e){ setErr(e.message); setBusy(false); } };
  return (
    <div style={{borderTop:`1px solid ${BORDER}`,marginTop:10,paddingTop:12}}>
      <div style={{fontWeight:700,marginBottom:8}}>{replaces ? tf("Korrektur erfassen") : tf("Gast anmelden")}</div>
      {replaces && <div style={{fontSize:13,color:INK_MUTED,marginBottom:8}}>{tf("Die alte Eintragung bleibt erhalten. Die Korrektur bekommt eine neue Nummer und braucht eine neue Unterschrift.")}</div>}
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(170px, 1fr))",gap:"0 12px"}}>
        {inp("first_name",tf("Vorname"),{maxLength:80})}{inp("last_name",tf("Familienname"),{maxLength:80})}{inp("birth_date",tf("Geburtsdatum"),{type:"date"})}
        <Field label={tf("Geschlecht")}><select className="input" value={f.gender} onChange={set("gender")}><option value="">{tf("Bitte wählen")}</option>{GR_GENDERS.map(g=><option key={g} value={g}>{tf(g)}</option>)}</select></Field>
        <GrCountry label={tf("Staatsangehörigkeit")} value={f.nationality} onChange={set("nationality")} />
        {inp("street",tf("Straße und Hausnummer"),{maxLength:160})}{inp("zip",tf("PLZ"),{maxLength:20})}{inp("city",tf("Ort"),{maxLength:100})}
        <GrCountry label={tf("Wohnsitzland")} value={f.address_country} onChange={(v)=>setF(x=>({...x,address_country:v,origin_country:!x.origin_country||x.origin_country===x.address_country?v:x.origin_country}))} />
        <GrCountry label={tf("Herkunftsland")} value={f.origin_country} onChange={set("origin_country")} />
        {foreign && <Field label={tf("Reisedokument")}><select className="input" value={f.id_doc_type} onChange={set("id_doc_type")}><option value="">{tf("Bitte wählen")}</option>{GR_DOCS.map(x=><option key={x} value={x}>{tf(x)}</option>)}</select></Field>}
        {foreign && inp("id_doc_number",tf("Dokumentnummer"),{maxLength:40})}{foreign && inp("id_doc_issued_on",tf("Ausgestellt am"),{type:"date"})}{foreign && inp("id_doc_authority",tf("Ausstellende Behörde"),{maxLength:120})}
        {inp("departure_date",tf("Geplante Abreise"),{type:"date",min:guest.arrival_date})}{inp("room",tf("Zimmer"),{maxLength:20})}
      </div>
      <Field label={tf("Mitreisende")}><select className="input" value={isGroup?"gruppe":"einzel"} onChange={set("kind")}><option value="einzel">{tf("Familie oder allein reisend")}</option><option value="gruppe">{tf("Reisegruppe ab 8 Gästen (Sammelliste)")}</option></select></Field>
      {isGroup ? <Field label={tf("Je Zeile: Name; Ländercode; Dokument; Nummer; Behörde")}><textarea className="input" rows={8} value={group} onChange={e=>setGroup(e.target.value)} /><div style={{fontSize:12.5,color:INK_MUTED}}>{tf("{0} Gäste auf der Liste, dazu die Reiseleitung. Bei Gästen aus Österreich genügen Name und AT. Höchstens zwei Wochen.", grParseGroup(group).length)}</div></Field>
      : <div style={{marginBottom:12}}>
        {f.companions.map((c,i)=><div key={i} style={{display:"flex",gap:8,marginBottom:6,flexWrap:"wrap"}}><input className="input" style={{flex:2,minWidth:150}} placeholder={tf("Vor- und Familienname")} aria-label={tf("Vor- und Familienname")} value={c.name||""} onChange={e=>setC(i,"name",e.target.value)} /><input className="input" type="date" style={{flex:1,minWidth:140}} aria-label={tf("Geburtsdatum")} value={c.birth_date||""} onChange={e=>setC(i,"birth_date",e.target.value)} /><button style={{...linkBtn,minHeight:44}} aria-label={tf("Entfernen")} onClick={()=>setF({...f,companions:f.companions.filter((_,j)=>j!==i)})}>✕</button></div>)}
        {f.companions.length<20 && <button style={gsBtn} onClick={()=>setF({...f,companions:[...f.companions,{name:"",birth_date:""}]})}>{tf("Familienmitglied hinzufügen")}</button>}
        <div style={{fontSize:12.5,color:INK_MUTED,marginTop:6}}>{tf("Nur Familie. Andere Erwachsene melden sich einzeln an: nach dem Speichern „Weitere Person anmelden“ wählen.")}</div></div>}
      <div className="field-label">{tf("Unterschrift des Gastes: Ich bestätige die Richtigkeit der Angaben.")}</div>
      <SignaturePad onChange={setSig} />
      {err && <ErrorText>{err}</ErrorText>}
      <div style={{display:"flex",gap:8,marginTop:10,flexWrap:"wrap"}}><button className="btn-primary" style={gsMain} disabled={busy||!sig} onClick={submit}>{busy ? "…" : tf("Anmeldung speichern")}</button><button style={gsBtn} onClick={onCancel}>{tf("Abbrechen")}</button></div>
    </div>
  );
}
// Pro Anreise: Stand, anmelden, korrigieren, Abreise eintragen, drucken
function GrPanel({guest, hotel, api}){
  const [st,setSt] = useState(guest.register||null); const [d,setD] = useState(null); const [form,setForm] = useState(null); const [msg,setMsg] = useState(null); const [busy,setBusy] = useState(false);
  useEffect(()=>setSt(guest.register||null),[guest.register]);
  const arrived = guest.arrival_date<=todayIso(), done = !!st;
  const load = async () => { const x = await api("/api/arrivals/"+guest.id+"/register"); setD(x); const rep = new Set(x.entries.map(e=>e.replaces_id)), cur = x.entries.filter(e=>!rep.has(e.id)); setSt(cur.length ? {count:cur.length, nos:cur.map(e=>e.register_no), open:cur.filter(e=>!e.departed_on).length} : null); return x; };
  const act = async (fn) => { setBusy(true); setMsg(null); try { await fn(); } catch(e){ setMsg({ok:false,text:e.message}); } finally { setBusy(false); } };
  const start = () => act(async ()=>{ const x = await load(); setForm({start:x.draft}); });
  const pdf = (e) => act(async ()=>{ const prev = e.replaces_id && d.entries.find(x=>x.id===e.replaces_id); await sheetPdf(grSheetHtml({...e, replaces_no:prev && prev.register_no}, hotel), safeFile(translateString("Gästeverzeichnisblatt")+" "+(e.register_no||guest.arrival_date))+".pdf", true); });
  const leave = (e, day) => act(async ()=>{ await api("/api/guest-register/"+e.id+"/departure","PATCH",{departed_on:day}); await load(); });
  const onDone = async (r) => { setForm(null); setMsg({ok:true,text:tf("Angemeldet mit Nr. {0}.", r.register_no)}); await load().catch(()=>{}); };
  const replaced = new Set(((d&&d.entries)||[]).map(e=>e.replaces_id).filter(Boolean));
  const long = guest.departure_date && (Date.parse(guest.departure_date)-Date.parse(guest.arrival_date))/86400000>60;
  return (
    <div style={{marginTop:6}}>
      <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
        <Pill color={done?GOOD_TEXT:WARN_TEXT} bg={done?GOOD_SOFT:WARN_SOFT}>{done ? "✓ "+tf("Angemeldet")+" · "+tf("Nr.")+" "+st.nos.join(", ") : guest.has_registration ? tf("Daten da, Unterschrift fehlt") : tf("Anmeldung offen")}</Pill>
        {!form && arrived && !done && <button style={gsBtn} disabled={busy} onClick={start}>{busy ? "…" : tf("Gast anmelden")}</button>}
        {!form && done && <button style={gsBtn} disabled={busy} aria-expanded={!!d} onClick={()=>d ? setD(null) : act(load)}>{d ? tf("Schließen") : tf("Anzeigen")}</button>}
        {!form && !done && <button style={gsBtn} disabled={busy} onClick={()=>pdf({arrival_date:guest.arrival_date, departure_date:guest.departure_date, room:guest.assigned_room})}><Icon n="printer" /> {tf("Leeres Blatt (PDF)")}</button>}
      </div>
      {!done && arrived && <div style={{fontSize:12.5,color:WARN_TEXT,marginTop:4}}>{tf("Frist: spätestens 24 Stunden nach der Ankunft.")}</div>}
      {long && <div style={{fontSize:12.5,color:WARN_TEXT,marginTop:4}}>{tf("Aufenthalt über zwei Monate: Dann gilt zusätzlich die normale Meldepflicht mit Meldezettel.")}</div>}
      {gsMsg(msg)}
      {d && !form && done && <div style={{marginTop:8}}>
        {d.entries.map(e=>{ const old = replaced.has(e.id); return <div key={e.id} style={{borderTop:`1px solid ${BORDER}`,padding:"8px 0",fontSize:13.5}}>
          <div style={old?{color:INK_MUTED}:undefined}><b>{tf("Nr.")} {e.register_no}</b> · <span data-no-i18n="">{grName(e)}</span>{(e.companions||[]).length>0 && " + "+e.companions.length} · {old ? tf("korrigiert") : e.departed_on ? tf("abgereist am {0}", fmtDate(e.departed_on)) : tf("im Haus")}</div>
          <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:4}}>
            <button style={gsBtn} disabled={busy} onClick={()=>pdf(e)}><Icon n="printer" /> PDF</button>
            {!old && <button style={gsBtn} disabled={busy} onClick={()=>setForm({start:{...e, signature_data:null}, replaces:e.id})}>{tf("Korrigieren")}</button>}
            {!old && !e.departed_on && <button style={gsBtn} disabled={busy} onClick={()=>leave(e, todayIso())}>{tf("Abreise heute eintragen")}</button>}
            {!old && e.departed_on && <button style={{...linkBtn,minHeight:44}} disabled={busy} onClick={()=>leave(e, null)}>{tf("Abreise zurücknehmen")}</button>}
          </div></div>; })}
        <button style={gsBtn} disabled={busy} onClick={()=>setForm({start:null})}>{tf("Weitere Person anmelden")}</button>
      </div>}
      {form && <GrForm key={form.replaces||"neu"} guest={guest} start={form.start} replaces={form.replaces} api={api} onDone={onDone} onCancel={()=>setForm(null)} />}
    </div>
  );
}
// Ausgabe des Verzeichnisses mit Grund und Protokoll
function GrExport({hotel, api}){
  const [x,setX] = useState({from:addDaysIso(todayIso(),-31), to:todayIso(), reason:""}); const [msg,setMsg] = useState(null); const [busy,setBusy] = useState(false); const [log,setLog] = useState(null);
  const run = async () => { setBusy(true); setMsg(null);
    try {
      const list = await api("/api/hotels/"+hotel.id+"/guest-register/export","POST",x);
      if(!list.length){ setMsg({ok:false,text:tf("Keine Eintragungen in diesem Zeitraum.")}); return; }
      const head = ["Nr.","Korrektur von Nr.","Ersetzt","Art","Anreise","Geplante Abreise","Abgereist am","Zimmer","Vorname","Familienname","Geburtsdatum","Geschlecht","Staatsangehörigkeit","Herkunftsland","Straße","PLZ","Ort","Wohnsitzland","Reisedokument","Dokumentnummer","Ausgestellt am","Ausstellende Behörde","Mitreisende","Unterschrieben am"];
      gtCsvDownload([head, ...list.map(e=>[e.register_no, e.replaces_no||"", e.superseded?"X":"", e.kind, e.arrival_date, e.departure_date||"", e.departed_on||"", e.room||"", e.first_name, e.last_name, e.birth_date, e.gender, e.nationality, e.origin_country, e.street, e.zip, e.city, e.address_country, e.id_doc_type||"", e.id_doc_number||"", e.id_doc_issued_on||"", e.id_doc_authority||"",
        (e.companions||[]).map(c=>[c.name,c.birth_date,c.nationality,c.id_doc_type,c.id_doc_number,c.id_doc_authority].filter(Boolean).join(" / ")).join(" | "), e.signed_at.slice(0,16).replace("T"," ")])], "gaesteverzeichnis-"+x.from+"-"+x.to+".csv");
      setMsg({ok:true,text:tf("{0} Eintragungen ausgegeben und protokolliert.", list.length)}); setLog(null);
    } catch(e){ setMsg({ok:false,text:e.message}); } finally { setBusy(false); } };
  const toggleLog = () => log ? setLog(null) : api("/api/hotels/"+hotel.id+"/guest-register/log").then(setLog).catch(e=>setMsg({ok:false,text:e.message}));
  return (
    <div style={{marginBottom:12}}>
      <div className="field-label">{tf("Gästeverzeichnis ausgeben (CSV)")}</div>
      <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"flex-end"}}>
        <Field label={tf("Anreise von")}><input className="input" type="date" value={x.from} onChange={e=>setX({...x,from:e.target.value})} /></Field>
        <Field label={tf("Anreise bis")}><input className="input" type="date" value={x.to} onChange={e=>setX({...x,to:e.target.value})} /></Field>
        <Field label={tf("Grund (Pflicht)")}><input className="input" maxLength={200} value={x.reason} placeholder={tf("z. B. Anfrage der Polizei")} onChange={e=>setX({...x,reason:e.target.value})} /></Field>
        <button style={{...gsBtn,marginBottom:14}} disabled={busy||!x.reason.trim()} onClick={run}>{busy ? "…" : tf("CSV herunterladen")}</button>
      </div>
      {gsMsg(msg)}
      {canManageDept("Rezeption & Empfang") && <button style={{...linkBtn,minHeight:44,paddingInlineStart:0}} onClick={toggleLog}>{log ? tf("Protokoll schließen") : tf("Protokoll der Ausgaben")}</button>}
      {log && <div style={{fontSize:13}}>{log.length ? log.map(l=><div key={l.id} style={{borderTop:`1px solid ${BORDER}`,padding:"6px 0"}}>{fmtDateTime(l.at)} · {fmtDate(l.date_from)} – {fmtDate(l.date_to)} · {tf("{0} Eintragungen", l.entries)} · <span data-no-i18n="">{l.reason}</span></div>) : tf("Noch keine Ausgaben.")}</div>}
    </div>
  );
}

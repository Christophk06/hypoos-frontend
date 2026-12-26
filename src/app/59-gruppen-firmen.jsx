// ============================================================ Migration 055: Gruppen & Firmenkunden (Kontingente, Rooming-List, Firmenraten, Sammelrechnung)
const GF_KINDS = [["firma","Firma"],["reisebuero","Reisebüro"],["agentur","Agentur"],["verein","Verein / Verband"]];
const GF_STATUS = { option:["Option", BRASS_TEXT, PAPER], fest:["Fest", GOOD_TEXT, GOOD_SOFT], storniert:["Storniert", INK_MUTED, PAPER] };
function GfModal({title, onClose, children, width=640}){
  const ref = useDialog(onClose);
  return (
    <div className="no-print" onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(20,24,31,0.45)",zIndex:200,display:"flex",justifyContent:"center",alignItems:"flex-start",padding:"6vh 14px 14px",overflowY:"auto"}}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} onClick={e=>e.stopPropagation()}
        style={{outline:"none",background:CARD,width:"100%",maxWidth:width,borderRadius:12,boxShadow:"0 20px 60px rgba(0,0,0,0.25)",border:`1px solid ${BORDER}`,padding:"18px 20px"}}>
        <h2 className="ui-h" style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:19,fontWeight:600,margin:"0 0 12px"}}>{title}</h2>
        {children}
      </div>
    </div>
  );
}
const gfDe = (iso) => String(iso||"").split("-").reverse().join(".");
const gfNum = (v) => { const s = String(v??"").trim().replace(",", "."); return s==="" ? null : Number(s); };

function GroupsView({hotel, api, role, myDepts, onHotel}){
  const [sub,setSub] = useState("groups");
  const [cats,setCats] = useState([]); const [companies,setCompanies] = useState(null); const [allots,setAllots] = useState(null);
  const [past,setPast] = useState(false); const [err,setErr] = useState(""); const [msg,setMsg] = useState("");
  const [allotForm,setAllotForm] = useState(null); const [coForm,setCoForm] = useState(null); const [rooming,setRooming] = useState(null); const [billing,setBilling] = useState(null);
  const money = moneyOf(hotel), lead = pmsLead(role, myDepts);
  const load = useCallback(()=>{
    Promise.all([api("/api/hotels/"+hotel.id+"/room-categories"), api("/api/hotels/"+hotel.id+"/companies"), api("/api/hotels/"+hotel.id+"/allotments"+(past?"?past=1":""))])
      .then(([c,co,a])=>{ setCats(c); setCompanies(co); setAllots(a); setErr(""); }).catch(e=>setErr(e.message));
  },[api, hotel.id, past]);
  useEffect(()=>{ if(hotel.pms_mode==="intern") load(); },[load, hotel.pms_mode]);
  const catName = (id) => cats.find(c=>c.id===id)?.name || "?";
  const cancelAllot = async (a) => { if(!window.confirm(tf("Kontingent „{0}“ stornieren? Nicht abgerufene Zimmer werden sofort frei; bestehende Reservierungen bleiben.", a.name))) return;
    try { await api("/api/allotments/"+a.id,"PATCH",{status:"storniert"}); load(); } catch(e){ setErr(e.message); } };
  return (
    <PmsGate hotel={hotel} api={api} role={role} onHotel={onHotel}>
      <div>
        <h2 className="ui-h" style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:20,fontWeight:600,margin:"0 0 6px"}}>{tf("Gruppen & Firmen")}</h2>
        <div style={{fontSize:13.5,color:INK_MUTED,marginBottom:10}}>{tf("Kontingente mit Abruffrist für Gruppen, Tagungen und Hochzeiten; Firmenkunden mit eigenen Raten und Sammelrechnung.")}</div>
        <div role="tablist" aria-label={tf("Ansicht")} style={{display:"flex",gap:6,marginBottom:12,flexWrap:"wrap"}}>
          {[["groups","Kontingente"],["companies","Firmenkunden"]].map(([k,l])=><button key={k} role="tab" aria-selected={sub===k} style={{...smallBtn, ...(sub===k?{background:INK,color:"#fff",borderColor:INK}:{})}} onClick={()=>setSub(k)}>{tf(l)}</button>)}
        </div>
        {err && <ErrorText>{err}</ErrorText>}
        {msg && <div role="status" style={{fontSize:13.5,color:GOOD_TEXT,marginBottom:8}}>{msg}</div>}
        {sub==="groups" && <>
          <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:10,flexWrap:"wrap"}}>
            <button className="btn-primary" onClick={()=>setAllotForm({name:"", company_id:"", arrival:"", departure:"", cutoff:"", status:"option", rooms:{}, prices:{}, notes:""})}>{tf("+ Kontingent")}</button>
            <label style={{fontSize:13,display:"flex",gap:6,alignItems:"center"}}><input type="checkbox" checked={past} onChange={e=>setPast(e.target.checked)} /> {tf("vergangene zeigen")}</label>
          </div>
          {!allots && !err && <div style={{color:INK_MUTED}}>{tf("Lädt…")}</div>}
          {allots && !allots.length && <Card style={{color:INK_MUTED,fontSize:14}}>{tf("Noch keine Kontingente. Lege eines an, z. B. für eine Tagung oder Hochzeit – die Zimmer sind dann bis zur Abruffrist für Online-Buchungen gesperrt.")}</Card>}
          {(allots||[]).map(a=>{ const p = a.pickup, st = GF_STATUS[a.status]||GF_STATUS.option, pct = p.total ? Math.round(p.picked/p.total*100) : 0;
            return <Card key={a.id} style={{marginBottom:8,padding:"12px 14px"}}>
              <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
                <b style={{flex:1,minWidth:180}}>{a.name}{a.company_name ? <span style={{fontWeight:400,color:INK_MUTED}}> · {a.company_name}</span> : null}</b>
                <Pill color={st[1]} bg={st[2]}>{tf(st[0])}</Pill>
                {a.status!=="storniert" && <>
                  <button style={smallBtn} onClick={()=>setRooming(a)}>{tf("Rooming-List")}</button>
                  <button style={smallBtn} onClick={()=>setAllotForm({...a, company_id:a.company_id||"", cutoff:a.cutoff||"", notes:a.notes||""})}>{tf("Bearbeiten")}</button>
                  <button style={smallBtn} onClick={()=>cancelAllot(a)}>{tf("Stornieren")}</button></>}
              </div>
              <div style={{fontSize:13,color:INK_MUTED,marginTop:4}}>{fmtDate(a.arrival)} – {fmtDate(a.departure)} · {tfNights(pmsNights(a.arrival,a.departure))}
                {a.cutoff ? <> · <span style={{color:p.cutoff_soon?BAD:p.released?INK_MUTED:INK,fontWeight:p.cutoff_soon?600:400}}>{p.released ? tf("Abruffrist vorbei ({0}) – Rest freigegeben", fmtDate(a.cutoff)) : tf("Abruffrist {0}", fmtDate(a.cutoff))}</span></> : <> · {tf("ohne Abruffrist")}</>}</div>
              <div style={{display:"flex",alignItems:"center",gap:10,marginTop:8}}>
                <div aria-hidden="true" style={{flex:1,height:8,background:PAPER,borderRadius:4,overflow:"hidden",border:`1px solid ${BORDER}`}}><div style={{width:pct+"%",height:"100%",background:BRASS}} /></div>
                <span style={{fontSize:13,whiteSpace:"nowrap"}}>{tf("{0} von {1} Zimmern abgerufen", p.picked, p.total)}</span>
              </div>
              <div style={{fontSize:12.5,color:INK_MUTED,marginTop:4}}>{Object.entries(p.by_category).map(([c,x])=>`${catName(c)}: ${x.picked}/${x.total}`).join(" · ")}{p.held>0 && a.status!=="storniert" ? " · "+tf("{0} gehalten", p.held) : ""}</div>
            </Card>; })}
        </>}
        {sub==="companies" && <>
          <button className="btn-primary" style={{marginBottom:10}} onClick={()=>setCoForm({name:"", kind:"firma", contact_name:"", email:"", phone:"", address:"", vat_id:"", discount_pct:"", rates:{}, payment_days:14, notes:"", active:true})}>{tf("+ Firmenkunde")}</button>
          {!companies && !err && <div style={{color:INK_MUTED}}>{tf("Lädt…")}</div>}
          {companies && !companies.length && <Card style={{color:INK_MUTED,fontSize:14}}>{tf("Noch keine Firmenkunden. Firmen, Reisebüros und Agenturen bekommen eigene Raten oder Rabatte und eine Sammelrechnung über alle Aufenthalte.")}</Card>}
          {companies && companies.length>0 && <div style={{overflowX:"auto"}}><table className="gf-table" style={{width:"100%",fontSize:13.5}}>
            <caption className="sr-only">{tf("Firmenkunden")}</caption>
            <thead><tr><th style={{textAlign:"start"}}>{tf("Firma")}</th><th style={{textAlign:"start"}}>{tf("Konditionen")}</th><th style={{textAlign:"end"}}>{tf("Aufenthalte (12 Monate)")}</th><th style={{textAlign:"end"}}>{tf("Umsatz")}</th><th><span className="sr-only">{tf("Aktionen")}</span></th></tr></thead>
            <tbody>{companies.map(c=>{ const rates = Object.entries(c.rates||{});
              return <tr key={c.id} style={{opacity:c.active?1:0.6}}>
                <td><b>{c.name}</b><div style={{fontSize:12,color:INK_MUTED}}>{tf((GF_KINDS.find(k=>k[0]===c.kind)||GF_KINDS[0])[1])}{c.contact_name ? " · "+c.contact_name : ""}{!c.active ? " · "+tf("inaktiv") : ""}</div></td>
                <td style={{fontSize:12.5}}>{rates.map(([k,v])=>`${catName(k)} ${money(v)}`).join(" · ")}{c.discount_pct ? (rates.length?" · ":"")+tf("{0} % Rabatt", c.discount_pct) : ""}{!rates.length && !c.discount_pct ? "–" : ""}<div style={{color:INK_MUTED}}>{tf("Zahlungsziel {0} Tage", c.payment_days)}</div></td>
                <td style={{textAlign:"end"}}>{c.stats.stays} · {tfNights(c.stats.nights)}</td>
                <td style={{textAlign:"end"}}>{money(c.stats.revenue)}</td>
                <td style={{textAlign:"end",whiteSpace:"nowrap"}}>
                  <button style={smallBtn} onClick={()=>setBilling(c)}>{tf("Sammelrechnung")}{c.stats.to_invoice ? ` (${c.stats.to_invoice})` : ""}</button>{" "}
                  <button style={smallBtn} onClick={()=>setCoForm({...c, discount_pct:c.discount_pct??"", contact_name:c.contact_name||"", email:c.email||"", phone:c.phone||"", address:c.address||"", vat_id:c.vat_id||"", notes:c.notes||""})}>{tf("Bearbeiten")}</button>
                </td></tr>; })}</tbody></table></div>}
        </>}
        {allotForm && <GfAllotmentDialog hotel={hotel} api={api} cats={cats} companies={companies||[]} initial={allotForm} onClose={()=>setAllotForm(null)} onSaved={()=>{ setAllotForm(null); setMsg(tf("Kontingent gespeichert.")); load(); }} />}
        {coForm && <GfCompanyDialog hotel={hotel} api={api} cats={cats} initial={coForm} lead={lead} onClose={()=>setCoForm(null)} onSaved={(t)=>{ setCoForm(null); setMsg(t); load(); }} />}
        {rooming && <GfRoomingDialog api={api} allot={rooming} catName={catName} onClose={()=>setRooming(null)} onDone={(n)=>{ setRooming(null); setMsg(tf("{0} Reservierungen angelegt.", n)); load(); }} />}
        {billing && <GfBillingDialog api={api} hotel={hotel} company={billing} onClose={()=>setBilling(null)} onDone={(inv)=>{ setBilling(null); setMsg(tf("Sammelrechnung {0} erstellt – zu finden unter Rechnungen.", inv.number)); load(); }} />}
      </div>
    </PmsGate>
  );
}

function GfAllotmentDialog({hotel, api, cats, companies, initial, onClose, onSaved}){
  const [f,setF] = useState(()=>({...initial, rooms:{...initial.rooms}, prices:Object.fromEntries(Object.entries(initial.prices||{}).map(([k,v])=>[k,String(v)]))}));
  const [err,setErr] = useState(""); const [busy,setBusy] = useState(false);
  const set = (k,v) => setF(x=>({...x,[k]:v}));
  const save = async () => { setBusy(true); setErr("");
    const body = {...f, company_id:f.company_id||null, cutoff:f.cutoff||null, prices:Object.fromEntries(Object.entries(f.prices).filter(([,v])=>String(v).trim()!==""))};
    try { if(f.id) await api("/api/allotments/"+f.id,"PATCH",body); else await api("/api/hotels/"+hotel.id+"/allotments","POST",body); onSaved(); } catch(e){ setErr(e.message); } finally { setBusy(false); } };
  return (
    <GfModal title={f.id ? tf("Kontingent bearbeiten") : tf("Neues Kontingent")} onClose={onClose}>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(170px, 1fr))",gap:"0 12px"}}>
        <Field label={tf("Name der Gruppe")}><input className="input" value={f.name} onChange={e=>set("name",e.target.value)} placeholder={tf("z. B. Tagung Firma AG")} /></Field>
        <Field label={tf("Firma / Veranstalter")}><select className="input" value={f.company_id} onChange={e=>set("company_id",e.target.value)}><option value="">{tf("– ohne –")}</option>{companies.filter(c=>c.active||c.id===f.company_id).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label={tf("Anreise")}><input className="input" type="date" value={f.arrival} onChange={e=>set("arrival",e.target.value)} /></Field>
        <Field label={tf("Abreise")}><input className="input" type="date" min={f.arrival ? pmsAddDays(f.arrival,1) : undefined} value={f.departure} onChange={e=>set("departure",e.target.value)} /></Field>
        <Field label={tf("Abruffrist")}><input className="input" type="date" max={f.arrival||undefined} value={f.cutoff} onChange={e=>set("cutoff",e.target.value)} /></Field>
        <Field label={tf("Status")}><select className="input" value={f.status} onChange={e=>set("status",e.target.value)}><option value="option">{tf("Option")}</option><option value="fest">{tf("Fest")}</option></select></Field>
      </div>
      <div style={{fontSize:13,fontWeight:600,margin:"6px 0"}}>{tf("Zimmer je Kategorie")}</div>
      <table className="gf-table" style={{width:"100%",fontSize:13.5,marginBottom:8}}>
        <caption className="sr-only">{tf("Zimmer je Kategorie")}</caption>
        <thead><tr><th style={{textAlign:"start"}}>{tf("Kategorie")}</th><th style={{textAlign:"start"}}>{tf("Zimmer")}</th><th style={{textAlign:"start"}}>{tf("Gruppenpreis je Nacht")}</th></tr></thead>
        <tbody>{cats.filter(c=>c.active!==false).map(c=><tr key={c.id}>
          <td>{c.name}</td>
          <td><input className="input" type="number" min="0" max="500" aria-label={tf("Zimmer {0}", c.name)} style={{maxWidth:90}} value={f.rooms[c.id]??""} onChange={e=>setF(x=>({...x, rooms:{...x.rooms, [c.id]: e.target.value===""?undefined:Number(e.target.value)}}))} /></td>
          <td><input className="input" inputMode="decimal" aria-label={tf("Gruppenpreis {0}", c.name)} style={{maxWidth:120}} placeholder={c.base_price!=null ? String(c.base_price) : ""} value={f.prices[c.id]??""} onChange={e=>setF(x=>({...x, prices:{...x.prices, [c.id]: e.target.value}}))} /></td>
        </tr>)}</tbody>
      </table>
      <div style={{fontSize:12.5,color:INK_MUTED,marginBottom:8}}>{tf("Bis zur Abruffrist sind nicht abgerufene Zimmer für Online-Buchungen gesperrt. Danach werden sie automatisch frei; drei Tage vorher kommt eine Erinnerung.")}</div>
      <Field label={tf("Notizen")}><textarea className="input" rows={2} value={f.notes} onChange={e=>set("notes",e.target.value)} /></Field>
      {err && <ErrorText>{err}</ErrorText>}
      <div style={{display:"flex",gap:8,justifyContent:"flex-end",marginTop:8}}>
        <button style={smallBtn} onClick={onClose}>{tf("Abbrechen")}</button>
        <button className="btn-primary" disabled={busy || !f.name.trim() || !f.arrival || !f.departure} onClick={save}>{busy ? tf("Speichert…") : tf("Speichern")}</button>
      </div>
    </GfModal>
  );
}

function GfCompanyDialog({hotel, api, cats, initial, lead, onClose, onSaved}){
  const [f,setF] = useState(()=>({...initial, rates:Object.fromEntries(Object.entries(initial.rates||{}).map(([k,v])=>[k,String(v)]))}));
  const [err,setErr] = useState(""); const [busy,setBusy] = useState(false);
  const set = (k,v) => setF(x=>({...x,[k]:v}));
  const save = async () => { setBusy(true); setErr("");
    const body = {...f, rates:Object.fromEntries(Object.entries(f.rates).filter(([,v])=>String(v).trim()!==""))};
    try { if(f.id) await api("/api/companies/"+f.id,"PATCH",body); else await api("/api/hotels/"+hotel.id+"/companies","POST",body); onSaved(tf("Firmenkunde gespeichert.")); } catch(e){ setErr(e.message); } finally { setBusy(false); } };
  const del = async () => { if(!window.confirm(tf("Firmenkunden „{0}“ löschen? Reservierungen bleiben erhalten, verlieren aber die Zuordnung.", f.name))) return;
    try { await api("/api/companies/"+f.id,"DELETE"); onSaved(tf("Firmenkunde gelöscht.")); } catch(e){ setErr(e.message); } };
  return (
    <GfModal title={f.id ? tf("Firmenkunde bearbeiten") : tf("Neuer Firmenkunde")} onClose={onClose}>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(170px, 1fr))",gap:"0 12px"}}>
        <Field label={tf("Name")}><input className="input" value={f.name} onChange={e=>set("name",e.target.value)} /></Field>
        <Field label={tf("Art")}><select className="input" value={f.kind} onChange={e=>set("kind",e.target.value)}>{GF_KINDS.map(([v,l])=><option key={v} value={v}>{tf(l)}</option>)}</select></Field>
        <Field label={tf("Ansprechperson")}><input className="input" value={f.contact_name} onChange={e=>set("contact_name",e.target.value)} /></Field>
        <Field label={tf("E-Mail")}><input className="input" type="email" value={f.email} onChange={e=>set("email",e.target.value)} /></Field>
        <Field label={tf("Telefon")}><input className="input" type="tel" value={f.phone} onChange={e=>set("phone",e.target.value)} /></Field>
        <Field label={tf("UID-Nummer")}><input className="input" value={f.vat_id} onChange={e=>set("vat_id",e.target.value)} placeholder="ATU12345678" /></Field>
        <Field label={tf("Rabatt auf den Tagespreis (%)")}><input className="input" inputMode="decimal" value={f.discount_pct} onChange={e=>set("discount_pct",e.target.value)} /></Field>
        <Field label={tf("Zahlungsziel (Tage)")}><input className="input" type="number" min="0" max="120" value={f.payment_days} onChange={e=>set("payment_days",e.target.value)} /></Field>
      </div>
      <Field label={tf("Rechnungsadresse")}><textarea className="input" rows={3} value={f.address} onChange={e=>set("address",e.target.value)} /></Field>
      <div style={{fontSize:13,fontWeight:600,margin:"6px 0"}}>{tf("Firmenrate je Nacht (statt Rabatt)")}</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(150px, 1fr))",gap:"0 12px"}}>
        {cats.filter(c=>c.active!==false).map(c=><Field key={c.id} label={c.name}><input className="input" inputMode="decimal" placeholder={c.base_price!=null ? String(c.base_price) : ""} value={f.rates[c.id]??""} onChange={e=>setF(x=>({...x, rates:{...x.rates, [c.id]:e.target.value}}))} /></Field>)}
      </div>
      <Field label={tf("Notizen")}><textarea className="input" rows={2} value={f.notes} onChange={e=>set("notes",e.target.value)} /></Field>
      <label style={{display:"flex",gap:8,alignItems:"center",fontSize:13.5,margin:"2px 0 8px"}}><input type="checkbox" checked={!!f.active} onChange={e=>set("active",e.target.checked)} /> {tf("aktiv")}</label>
      {err && <ErrorText>{err}</ErrorText>}
      <div style={{display:"flex",gap:8,justifyContent:"flex-end",marginTop:8,flexWrap:"wrap"}}>
        {f.id && lead && <button style={{...smallBtn,marginInlineEnd:"auto",color:BAD}} onClick={del}>{tf("Löschen")}</button>}
        <button style={smallBtn} onClick={onClose}>{tf("Abbrechen")}</button>
        <button className="btn-primary" disabled={busy || !f.name.trim()} onClick={save}>{busy ? tf("Speichert…") : tf("Speichern")}</button>
      </div>
    </GfModal>
  );
}

function GfRoomingDialog({api, allot, catName, onClose, onDone}){
  const [text,setText] = useState(""); const [prev,setPrev] = useState(null); const [err,setErr] = useState(""); const [busy,setBusy] = useState(false); const [res,setRes] = useState(null);
  const check = async () => { setBusy(true); setErr(""); try { setPrev(await api("/api/allotments/"+allot.id+"/rooming-list","POST",{text, dry_run:true})); } catch(e){ setErr(e.message); } finally { setBusy(false); } };
  const run = async () => { setBusy(true); setErr(""); try { const r = await api("/api/allotments/"+allot.id+"/rooming-list","POST",{text}); if(r.errors?.length) setRes(r); else onDone(r.created.length); } catch(e){ setErr(e.message); } finally { setBusy(false); } };
  const file = (e) => { const fl = e.target.files?.[0]; if(!fl) return; const rd = new FileReader(); rd.onload = () => { setText(String(rd.result||"")); setPrev(null); }; rd.readAsText(fl); };
  return (
    <GfModal title={tf("Rooming-List: {0}", allot.name)} onClose={onClose} width={720}>
      <div style={{fontSize:13,color:INK_MUTED,marginBottom:8}}>{tf("Eine Zeile je Zimmer, aus Excel kopiert oder als CSV: Name; E-Mail; Kategorie; Anreise; Abreise; Erwachsene; Kinder; Notiz. Ohne Datum gilt der Zeitraum des Kontingents.")}</div>
      <textarea className="input" rows={8} aria-label={tf("Rooming-List")} value={text} onChange={e=>{ setText(e.target.value); setPrev(null); }} placeholder={"Anna Muster; anna@example.com; "+(catName(Object.keys(allot.rooms)[0])||"DZ")+"; "+gfDe(allot.arrival)+"; "+gfDe(allot.departure)+"; 2"} style={{fontFamily:"ui-monospace, monospace",fontSize:12.5}} />
      <label style={{fontSize:13,display:"inline-flex",gap:6,alignItems:"center",margin:"6px 0"}}>{tf("oder CSV-Datei:")} <input type="file" accept=".csv,.txt,text/csv,text/plain" onChange={file} /></label>
      {prev && <div style={{margin:"8px 0",fontSize:13}}>
        <div><b>{tf("{0} Zeilen bereit", prev.rows.length)}</b>{prev.errors.length ? " · "+tf("{0} mit Fehlern", prev.errors.length) : ""}</div>
        {prev.rows.slice(0,8).map((r,i)=><div key={i} style={{color:INK_MUTED}}>{r.guest_name} · {catName(r.category_id)} · {fmtDate(r.arrival)} – {fmtDate(r.departure)}</div>)}
        {prev.rows.length>8 && <div style={{color:INK_MUTED}}>…</div>}
        {prev.errors.map((e,i)=><div key={"e"+i} style={{color:BAD}}>{tf("Zeile {0}", e.line)}: {e.guest_name} – {tf(e.error)}</div>)}
      </div>}
      {res && <div role="status" style={{margin:"8px 0",fontSize:13}}><b>{tf("{0} Reservierungen angelegt.", res.created.length)}</b>{res.errors.map((e,i)=><div key={i} style={{color:BAD}}>{e.guest_name}: {tf(e.error)}</div>)}</div>}
      {err && <ErrorText>{err}</ErrorText>}
      <div style={{display:"flex",gap:8,justifyContent:"flex-end",marginTop:8}}>
        <button style={smallBtn} onClick={res ? ()=>onDone(res.created.length) : onClose}>{res ? tf("Schließen") : tf("Abbrechen")}</button>
        {!res && <button style={smallBtn} disabled={busy || !text.trim()} onClick={check}>{tf("Prüfen")}</button>}
        {!res && <button className="btn-primary" disabled={busy || !prev || !prev.rows.length} onClick={run}>{busy ? tf("Legt an…") : tf("{0} Reservierungen anlegen", prev ? prev.rows.length : 0)}</button>}
      </div>
    </GfModal>
  );
}

function GfBillingDialog({api, hotel, company, onClose, onDone}){
  const [list,setList] = useState(null); const [sel,setSel] = useState({}); const [err,setErr] = useState(""); const [busy,setBusy] = useState(false);
  const money = moneyOf(hotel);
  useEffect(()=>{ api("/api/companies/"+company.id+"/billable").then(l=>{ setList(l); setSel(Object.fromEntries(l.filter(r=>r.status==="ausgecheckt" && r.folio_items>0).map(r=>[r.id,true]))); }).catch(e=>setErr(e.message)); },[api, company.id]);
  const chosen = (list||[]).filter(r=>sel[r.id]), sum = chosen.reduce((s,r)=>s+r.folio_gross,0), open = chosen.reduce((s,r)=>s+r.open,0);
  const run = async () => { setBusy(true); setErr(""); try { onDone(await api("/api/companies/"+company.id+"/invoice","POST",{reservation_ids:chosen.map(r=>r.id)})); } catch(e){ setErr(e.message); } finally { setBusy(false); } };
  return (
    <GfModal title={tf("Sammelrechnung: {0}", company.name)} onClose={onClose} width={720}>
      <div style={{fontSize:13,color:INK_MUTED,marginBottom:8}}>{tf("Alle Posten der ausgewählten Gästerechnungen (Folios) kommen auf eine Rechnung an die Firma; die Folios werden danach gesperrt.")}</div>
      {!list && !err && <div style={{color:INK_MUTED}}>{tf("Lädt…")}</div>}
      {list && !list.length && <div style={{color:INK_MUTED,fontSize:14}}>{tf("Keine offenen Aufenthalte dieser Firma.")}</div>}
      {list && list.length>0 && <table className="gf-table" style={{width:"100%",fontSize:13.5}}>
        <caption className="sr-only">{tf("Aufenthalte")}</caption>
        <thead><tr><th><span className="sr-only">{tf("Auswahl")}</span></th><th style={{textAlign:"start"}}>{tf("Gast")}</th><th style={{textAlign:"start"}}>{tf("Zeitraum")}</th><th style={{textAlign:"end"}}>{tf("Folio")}</th><th style={{textAlign:"end"}}>{tf("Offen")}</th></tr></thead>
        <tbody>{list.map(r=><tr key={r.id}>
          <td><input type="checkbox" aria-label={r.guest_name} disabled={!r.folio_items} checked={!!sel[r.id]} onChange={e=>setSel(x=>({...x,[r.id]:e.target.checked}))} /></td>
          <td>{r.guest_name}<div style={{fontSize:12,color:INK_MUTED}}>{r.ref}{r.status==="eingecheckt" ? " · "+tf("noch im Haus") : ""}{!r.folio_items ? " · "+tf("Folio leer") : ""}</div></td>
          <td>{fmtDate(r.arrival)} – {fmtDate(r.departure)}</td>
          <td style={{textAlign:"end"}}>{money(r.folio_gross)}</td><td style={{textAlign:"end"}}>{money(r.open)}</td></tr>)}</tbody>
      </table>}
      {chosen.length>0 && <div style={{fontSize:14,margin:"8px 0"}}>{tf("{0} Aufenthalte · Summe {1} · offen {2}", chosen.length, money(sum), money(open))}</div>}
      {err && <ErrorText>{err}</ErrorText>}
      <div style={{display:"flex",gap:8,justifyContent:"flex-end",marginTop:8}}>
        <button style={smallBtn} onClick={onClose}>{tf("Abbrechen")}</button>
        <button className="btn-primary" disabled={busy || !chosen.length} onClick={run}>{busy ? tf("Erstellt…") : tf("Sammelrechnung erstellen")}</button>
      </div>
    </GfModal>
  );
}

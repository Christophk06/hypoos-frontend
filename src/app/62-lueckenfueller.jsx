// ============================================================ Paket 060: KI-Lückenfüller (schwache Nächte füllen)
function GapFillerCard({hotel, api}){
  const [d,setD] = useState(null); const [err,setErr] = useState(""); const [msg,setMsg] = useState(""); const [busy,setBusy] = useState(""); const [draft,setDraft] = useState(null);
  const money = moneyOf(hotel);
  const load = useCallback(()=>api("/api/hotels/"+hotel.id+"/gaps").then(setD).catch(e=>setErr(e.message)),[api, hotel.id]);
  useEffect(()=>{ load(); },[load]);
  if(!d || d.pms_mode!=="intern") return err ? <Card style={{marginTop:14}}><ErrorText>{err}</ErrorText></Card> : null;
  const suggest = async (g) => { setBusy("s"+g.from); setErr(""); setMsg("");
    try { const r = await api("/api/hotels/"+hotel.id+"/gaps/suggest","POST",{from:g.from, to:g.to}); setDraft({...r.offer, from:g.from, to:g.to, source:r.source, apply_season:true}); }
    catch(e){ setErr(e.message); } finally { setBusy(""); } };
  const save = async () => { setBusy("save"); setErr(""); try { await api("/api/hotels/"+hotel.id+"/gaps/offers","POST",draft); setDraft(null); setMsg(tf("Angebot gespeichert.")); load(); } catch(e){ setErr(e.message); } finally { setBusy(""); } };
  const send = async (o) => { if(!window.confirm(tf("Angebot „{0}“ an alle Stammgäste mit Einwilligung schicken? Jeder Gast bekommt höchstens eine Werbe-Mail in 30 Tagen.", o.title))) return;
    setBusy("send"+o.id); setErr(""); try { const r = await api("/api/hotels/"+hotel.id+"/gaps/offers/"+o.id+"/send","POST",{}); setMsg(tf("{0} Mails verschickt ({1} Empfänger mit Einwilligung).", r.sent, r.recipients)); load(); } catch(e){ setErr(e.message); } finally { setBusy(""); } };
  const del = async (o) => { if(!window.confirm(tf("Angebot „{0}“ löschen? Ein eingetragener Saisonpreis wird ebenfalls entfernt.", o.title))) return;
    try { await api("/api/hotels/"+hotel.id+"/gaps/offers/"+o.id,"DELETE"); load(); } catch(e){ setErr(e.message); } };
  const copy = (t) => { try { navigator.clipboard.writeText(t); setMsg(tf("Text kopiert.")); } catch { /* */ } };
  const maxOcc = 100;
  return (
    <Card style={{marginTop:14}}>
      <h3 className="ui-h" style={{fontSize:17,fontWeight:600,margin:0}}>{tf("Lückenfüller")}</h3>
      <div style={{fontSize:13,color:INK_MUTED,margin:"4px 0 10px"}}>{tf("Schwache Nächte der nächsten 30 Tage mit einem passenden Angebot füllen: als Saisonpreis eintragen (gilt sofort online und in den Portalen), an Stammgäste mit Einwilligung schicken und als Text für Instagram oder die Website nutzen.")}</div>
      <div role="img" aria-label={tf("Belegung der nächsten 30 Tage")} style={{display:"flex",alignItems:"flex-end",gap:2,height:70,marginBottom:4}}>
        {d.days.map(x=><div key={x.day} title={`${fmtDate(x.day)}: ${x.occupancy} %`} style={{flex:1,height:Math.max(3, x.occupancy/maxOcc*70),background:x.occupancy<d.settings.threshold?WARN:BRASS,borderRadius:2,opacity:x.occupancy<d.settings.threshold?1:0.55}} />)}
      </div>
      <div style={{fontSize:12,color:INK_MUTED,marginBottom:10}}>{tf("Orange: unter {0} % Belegung", d.settings.threshold)}</div>
      {err && <ErrorText>{err}</ErrorText>}
      {msg && <div role="status" style={{fontSize:13.5,color:GOOD_TEXT,marginBottom:6}}>{msg}</div>}
      {!d.gaps.length && <div style={{fontSize:13.5,color:GOOD_TEXT}}>{tf("Keine schwachen Nächte in den nächsten 30 Tagen.")}</div>}
      {d.gaps.map(g=><div key={g.from} style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap",padding:"6px 0",borderBottom:`1px solid ${BORDER}`,fontSize:13.5}}>
        <b style={{flex:1,minWidth:200}}>{fmtDate(g.from)} – {fmtDate(g.to)} <span style={{fontWeight:400,color:INK_MUTED}}>· {tfNights(g.nights)} · {tf("Ø {0} % belegt", String(g.occupancy).replace(".", ","))} · {tf("{0} Zimmer frei", g.free_rooms)}</span></b>
        {d.can_edit && <button style={smallBtn} disabled={!!busy} onClick={()=>suggest(g)}>{busy==="s"+g.from ? tf("Denkt nach…") : d.ai ? tf("Angebot von der KI") : tf("Angebot vorschlagen")}</button>}
      </div>)}
      {draft && <div style={{border:`1px solid ${BORDER}`,borderRadius:10,padding:12,marginTop:10}}>
        <div style={{fontSize:12,color:INK_MUTED,marginBottom:6}}>{draft.source==="ki" ? tf("Vorschlag der KI – bitte prüfen und anpassen.") : tf("Vorschlag nach Regeln – bitte prüfen und anpassen.")} {fmtDate(draft.from)} – {fmtDate(draft.to)}</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(160px, 1fr))",gap:"0 12px"}}>
          <Field label={tf("Titel")}><input className="input" value={draft.title} onChange={e=>setDraft(x=>({...x,title:e.target.value}))} /></Field>
          <Field label={tf("Nachlass (%)")}><input className="input" type="number" min="0" max="50" value={draft.discount_pct} onChange={e=>setDraft(x=>({...x,discount_pct:e.target.value}))} /></Field>
          <Field label={tf("Mindestaufenthalt (Nächte)")}><input className="input" type="number" min="1" max="14" value={draft.min_nights} onChange={e=>setDraft(x=>({...x,min_nights:e.target.value}))} /></Field>
        </div>
        <Field label={tf("Betreff der Mail")}><input className="input" value={draft.mail_subject||""} onChange={e=>setDraft(x=>({...x,mail_subject:e.target.value}))} /></Field>
        <Field label={tf("Text der Mail an Stammgäste")}><textarea className="input" rows={4} value={draft.mail_text||""} onChange={e=>setDraft(x=>({...x,mail_text:e.target.value}))} /></Field>
        <Field label={tf("Text für Instagram / Website")}><textarea className="input" rows={3} value={draft.social_text||""} onChange={e=>setDraft(x=>({...x,social_text:e.target.value}))} /></Field>
        <label style={{display:"flex",gap:8,alignItems:"center",fontSize:13.5,margin:"4px 0 8px"}}><input type="checkbox" checked={!!draft.apply_season} onChange={e=>setDraft(x=>({...x,apply_season:e.target.checked}))} /> {tf("Nachlass als Saisonpreis eintragen (Online-Buchung und Portale)")}</label>
        <div style={{display:"flex",gap:8,justifyContent:"flex-end"}}>
          <button style={smallBtn} onClick={()=>setDraft(null)}>{tf("Abbrechen")}</button>
          <button className="btn-primary" disabled={busy==="save"} onClick={save}>{busy==="save" ? tf("Speichert…") : tf("Angebot speichern")}</button>
        </div>
      </div>}
      {d.offers.length>0 && <div style={{marginTop:12}}>
        <div style={{fontSize:13,fontWeight:600,marginBottom:4}}>{tf("Angebote")}</div>
        {d.offers.map(o=><div key={o.id} style={{fontSize:13.5,padding:"6px 0",borderBottom:`1px solid ${BORDER}`}}>
          <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
            <b style={{flex:1}}>{o.title}</b>
            <span style={{color:INK_MUTED}}>{fmtDate(o.from)} – {fmtDate(o.to)} · −{o.discount_pct} %{o.season ? " · "+tf("Saisonpreis aktiv") : ""}</span>
          </div>
          <div style={{color:INK_MUTED,fontSize:12.5}}>{tf("{0} Buchungen seither · {1}", o.bookings, money(o.revenue))}{o.sent ? " · "+tf("{0} Mails verschickt", o.sent) : ""}</div>
          {d.can_edit && <div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:4}}>
            {o.mail_text && <button style={smallBtn} disabled={!!busy} onClick={()=>send(o)}>{busy==="send"+o.id ? tf("Verschickt…") : tf("An Stammgäste schicken")}</button>}
            {o.social_text && <button style={smallBtn} onClick={()=>copy(o.social_text)}>{tf("Instagram-Text kopieren")}</button>}
            <button style={{...smallBtn,color:BAD}} onClick={()=>del(o)}>{tf("Löschen")}</button>
          </div>}
        </div>)}
      </div>}
    </Card>
  );
}

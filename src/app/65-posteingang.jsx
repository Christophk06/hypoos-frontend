// ============================================================ Paket 065: KI-Posteingang (Gästeanfragen beantworten mit echter Verfügbarkeit)
const INBOX_ART = { buchungsanfrage:"Buchungsanfrage", frage:"Frage", aenderung:"Änderung", storno:"Stornierung", beschwerde:"Beschwerde", sonstiges:"Sonstiges" };
function InboxView({hotel, api}){
  const [text,setText] = useState(""); const [d,setD] = useState(null); const [err,setErr] = useState(""); const [msg,setMsg] = useState(""); const [busy,setBusy] = useState("");
  const [to,setTo] = useState(""); const [form,setForm] = useState(null); const [pmsData,setPmsData] = useState(null);
  const money = moneyOf(hotel);
  const draft = async () => { setBusy("draft"); setErr(""); setMsg(""); setD(null);
    try { const r = await api("/api/hotels/"+hotel.id+"/inbox/draft","POST",{text}); setD(r); setTo(r.extracted.email||""); } catch(e){ setErr(e.message); } finally { setBusy(""); } };
  const copy = () => { try { navigator.clipboard.writeText(d.reply.text + (d.book_url ? "\n\n"+d.book_url : "")); setMsg(tf("Antwort kopiert.")); } catch { /* */ } };
  const send = async () => { setBusy("send"); setErr(""); try { const r = await api("/api/hotels/"+hotel.id+"/inbox/send","POST",{to, subject:d.reply.subject, text:d.reply.text, book_url:d.book_url}); setMsg(r.reply_to ? tf("Antwort verschickt. Rückfragen des Gastes gehen an {0}.", r.reply_to) : tf("Antwort verschickt. Tipp: E-Mail-Adresse des Hotels in den Rechnungsdaten eintragen, damit Rückfragen bei euch landen.")); } catch(e){ setErr(e.message); } finally { setBusy(""); } };
  const book = async (o) => {
    if(!pmsData){ try { const [c,g] = await Promise.all([api("/api/hotels/"+hotel.id+"/room-categories"), api("/api/hotels/"+hotel.id+"/pms/grid?days=1")]); setPmsData({cats:c, rooms:g.rooms}); } catch(e){ setErr(e.message); return; } }
    const x = d.extracted;
    setForm({guest_name:x.name||"", email:x.email||"", arrival:x.anreise, departure:x.abreise, adults:x.erwachsene||2, children:x.kinder||0, category_id:o?.category_id||"", price_total:o?.total!=null?String(o.total):"", source:"mail", status:"angefragt", notes:[...(x.wuensche||[])].join(" · ")});
  };
  const x = d?.extracted;
  return (
    <div>
      <h2 className="ui-h" style={{fontSize:20,fontWeight:600,margin:"0 0 6px"}}>{tf("KI-Posteingang")}</h2>
      <div style={{fontSize:13.5,color:INK_MUTED,marginBottom:12}}>{tf("Gästeanfrage einfügen – die KI liest Daten und Wünsche, Ouverture prüft echte Verfügbarkeit und Preise, und die Antwort entsteht in der Sprache des Gastes. Du prüfst und schickst sie ab.")}</div>
      <Card>
        <label className="field-label" htmlFor="inbox-text">{tf("Text der Anfrage (E-Mail, Formular, WhatsApp …)")}</label>
        <textarea id="inbox-text" className="input" rows={8} value={text} onChange={e=>setText(e.target.value)} placeholder={tf("z. B. „Hallo, habt ihr vom 12. bis 15. März ein Doppelzimmer für 2 Erwachsene und einen Hund? Was kostet das mit Frühstück?“")} />
        <div style={{display:"flex",gap:8,alignItems:"center",marginTop:8,flexWrap:"wrap"}}>
          <button className="btn-primary" disabled={!!busy || text.trim().length<20} onClick={draft}>{busy==="draft" ? tf("Liest und schreibt…") : tf("Antwort entwerfen")}</button>
          {d && <button style={smallBtn} onClick={()=>{ setText(""); setD(null); setMsg(""); }}>{tf("Neue Anfrage")}</button>}
          <span style={{fontSize:12,color:INK_MUTED}}>{tf("Die Anfrage wird nicht gespeichert.")}</span>
        </div>
        {err && <ErrorText style={{marginTop:8}}>{err}</ErrorText>}
      </Card>
      {d && <>
        <Card style={{marginTop:12}}>
          <div style={{fontSize:13,fontWeight:600,marginBottom:6}}>{tf("Gelesen")}</div>
          <div style={{display:"flex",gap:6,flexWrap:"wrap",fontSize:13}}>
            <Pill color={BRASS_TEXT} bg={BRASS_SOFT}>{tf(INBOX_ART[x.art]||x.art)}</Pill>
            <Pill color={INK} bg={PAPER}><span data-no-i18n="">{String(x.sprache||"").toUpperCase()}</span></Pill>
            {x.name && <Pill color={INK} bg={PAPER}><span data-no-i18n="">{x.name}</span></Pill>}
            {x.anreise && x.abreise && <Pill color={INK} bg={PAPER}>{fmtDate(x.anreise)} – {fmtDate(x.abreise)} · {tfNights(pmsNights(x.anreise,x.abreise))}</Pill>}
            {x.erwachsene!=null && <Pill color={INK} bg={PAPER}>{tf("{0} Erwachsene", x.erwachsene)}{x.kinder ? " · "+(x.kinder===1 ? tf("1 Kind") : tf("{0} Kinder", x.kinder)) : ""}</Pill>}
            {(x.wuensche||[]).map((w,i)=><Pill key={i} color={WARN_TEXT} bg={WARN_SOFT}><span data-no-i18n="">{w}</span></Pill>)}
          </div>
          {d.offers.length>0 && <table className="gf-table" style={{width:"100%",fontSize:13,marginTop:10}}>
            <caption className="sr-only">{tf("Verfügbarkeit und Preise")}</caption>
            <thead><tr><th style={{textAlign:"start"}}>{tf("Kategorie")}</th><th style={{textAlign:"end"}}>{tf("frei")}</th><th style={{textAlign:"end"}}>{tf("Preis gesamt")}</th><th><span className="sr-only">{tf("Aktionen")}</span></th></tr></thead>
            <tbody>{d.offers.map(o=><tr key={o.category_id} style={{opacity:o.bookable?1:0.55}}>
              <td>{o.name}{!o.fits ? <div style={{fontSize:12,color:INK_MUTED}}>{tf("zu klein für diese Personenzahl")}</div> : null}</td>
              <td style={{textAlign:"end"}} data-no-i18n="">{o.free}</td>
              <td style={{textAlign:"end"}} data-no-i18n="">{o.total!=null ? money(o.total) : "–"}</td>
              <td style={{textAlign:"end"}}>{o.bookable && <button style={smallBtn} onClick={()=>book(o)}>{tf("Reservierung anlegen")}</button>}</td></tr>)}</tbody>
          </table>}
          {!d.pms && <div style={{fontSize:12.5,color:INK_MUTED,marginTop:8}}>{tf("Ohne Ouverture als PMS kennt die KI keine Verfügbarkeit – die Antwort fragt dann nicht nach Preisen, sondern bleibt allgemein.")}</div>}
        </Card>
        <Card style={{marginTop:12}}>
          <div style={{fontSize:12,color:INK_MUTED,marginBottom:6}}>{tf("Entwurf der KI – bitte prüfen und anpassen.")}</div>
          <Field label={tf("Betreff")}><input className="input" value={d.reply.subject} onChange={e=>setD(v=>({...v, reply:{...v.reply, subject:e.target.value}}))} /></Field>
          <Field label={tf("Antwort")}><textarea className="input" rows={10} value={d.reply.text} onChange={e=>setD(v=>({...v, reply:{...v.reply, text:e.target.value}}))} /></Field>
          {d.book_url && <div style={{fontSize:12.5,color:INK_MUTED,marginBottom:8}}>{tf("Der Link zur Online-Buchung wird unter der Antwort angefügt.")}</div>}
          <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"flex-end"}}>
            <button style={smallBtn} onClick={copy}>{tf("Kopieren")}</button>
            <div style={{flex:1,minWidth:220}}><Field label={tf("An")}><input className="input" type="email" value={to} onChange={e=>setTo(e.target.value)} placeholder="gast@example.com" /></Field></div>
            <button className="btn-primary" style={{marginBottom:10}} disabled={!!busy || !to} onClick={send}>{busy==="send" ? tf("Verschickt…") : tf("Antwort senden")}</button>
          </div>
          {msg && <div role="status" style={{fontSize:13.5,color:GOOD_TEXT}}>{msg}</div>}
        </Card>
      </>}
      {form && pmsData && <PmsReservationDialog hotel={hotel} api={api} initial={form} categories={pmsData.cats} rooms={pmsData.rooms} onClose={()=>setForm(null)} onSaved={(r)=>{ setForm(null); setMsg(tf("Reservierung {0} angelegt (angefragt).", r.ref||"")); }} />}
    </div>
  );
}

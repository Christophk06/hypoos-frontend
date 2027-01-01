// ============================================================ Paket 057: Gäste-Reise – alle automatischen Stationen auf einen Blick
const GJ_STEPS = {
  booking:      ["Online-Zimmerbuchung", "Gäste buchen auf der Website und bestätigen per E-Mail; mit Anzahlung sofort bestätigt."],
  pre_arrival:  ["Mail vor der Anreise", "{0} Tage vorher: Anreisezeit, Extras zum Dazubuchen, Wünsche und Allergien."],
  registration: ["Online-Meldeschein", "Gäste füllen den Meldeschein vorab aus; unterschrieben wird bei der Ankunft."],
  spa_table:    ["Spa, Tisch und Speisekarte", "In der Mail vor der Anreise verlinkt – soweit online freigegeben."],
  in_stay:      ["Während des Aufenthalts", "Gäste-QR im Zimmer: Wünsche, Bestellungen aufs Zimmer, Chat mit der Rezeption."],
  feedback:     ["Feedback nach der Abreise", "Am Tag nach der Abreise eine kurze Bitte um Bewertung."],
  occasion:     ["Anlass-Mails", "Jahrestag des Aufenthalts und Geburtstag (mit Einwilligung) – mit Angebot."],
};
const GJ_PHASES = [["vorher","Vor der Anreise"],["während","Im Haus"],["nachher","Nach der Abreise"]];
function GuestJourneyView({hotel, api, setTab}){
  const [d,setD] = useState(null); const [err,setErr] = useState("");
  useEffect(()=>{ api("/api/hotels/"+hotel.id+"/guest-journey").then(setD).catch(e=>setErr(e.message)); },[api, hotel.id]);
  const money = moneyOf(hotel);
  const stat = (s) => { const st = s.stats || {};
    if(s.key==="booking") return tf("{0} Online-Anfragen, {1} bestätigt (30 Tage)", st.online||0, st.confirmed||0);
    if(s.key==="pre_arrival") return tf("{0} Mails, {1} beantwortet, {2} mit Extras (30 Tage)", st.sent||0, st.answered||0, st.extras||0);
    if(s.key==="in_stay") return tf("{0} Bestellungen · {1} (30 Tage)", st.orders||0, money(st.orders_value||0));
    if(s.key==="feedback") return tf("{0} Mails (30 Tage)", st.sent||0);
    return null; };
  return (
    <div>
      <h2 className="ui-h" style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:20,fontWeight:600,margin:"0 0 6px"}}>{tf("Gäste-Reise")}</h2>
      <div style={{fontSize:13.5,color:INK_MUTED,marginBottom:12}}>{tf("Was Gäste automatisch von deinem Haus bekommen – von der Buchung bis nach der Abreise. Mit Ouverture als PMS entstehen die Anreisen dafür von selbst aus den Reservierungen.")}</div>
      <ExpressCheckoutCard hotel={hotel} api={api} />
      {err && <ErrorText>{err}</ErrorText>}
      {!d && !err && <div style={{color:INK_MUTED}}>{tf("Lädt…")}</div>}
      {d && d.rate!=null && <div style={{fontSize:13.5,marginBottom:10}}>{tf("Antwortquote auf die Mail vor der Anreise: {0} %", d.rate)}</div>}
      {d && GJ_PHASES.map(([ph,label])=>{ const list = d.steps.filter(s=>s.phase===ph); if(!list.length) return null;
        return <div key={ph} style={{marginBottom:14}}>
          <div style={{fontSize:12,fontWeight:700,color:BRASS_TEXT,textTransform:"uppercase",letterSpacing:".05em",margin:"6px 0"}}>{tf(label)}</div>
          <div style={{borderInlineStart:`2px solid ${BORDER}`,paddingInlineStart:14}}>
            {list.map(s=>{ const [t,desc] = GJ_STEPS[s.key]||[s.key,""];
              return <Card key={s.key} style={{marginBottom:8,padding:"10px 14px",opacity:s.on?1:0.75}}>
                <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
                  <b style={{flex:1}}>{tf(t)}</b>
                  <Pill color={s.on?GOOD_TEXT:INK_MUTED} bg={s.on?GOOD_SOFT:PAPER}>{s.on ? tf("aktiv") : tf("aus")}</Pill>
                  {s.tab && setTab && <button style={smallBtn} onClick={()=>setTab(s.tab)}>{tf("Einstellen")}</button>}
                </div>
                <div style={{fontSize:13,color:INK_MUTED,marginTop:4}}>{tf(desc, s.days||3)}</div>
                {s.on && stat(s) && <div style={{fontSize:13,marginTop:4}}>{stat(s)}</div>}
              </Card>; })}
          </div>
        </div>; })}
      <CampaignCard hotel={hotel} api={api} />
    </div>
  );
}

// ============================================================ Paket 061: KI-Stammgast-Kampagnen
const CAMP_SEG = { alle:"Alle Gäste mit Einwilligung", familien:"Familien", paare:"Paare", geschaeftlich:"Geschäftsreisende", laengere_aufenthalte:"Längere Aufenthalte (ab 4 Nächten)", stammgaeste:"Stammgäste (2+ Aufenthalte)" };
function CampaignCard({hotel, api}){
  const [d,setD] = useState(null); const [err,setErr] = useState(""); const [msg,setMsg] = useState(""); const [busy,setBusy] = useState("");
  const [seg,setSeg] = useState("alle"); const [idea,setIdea] = useState(""); const [draft,setDraft] = useState(null);
  const money = moneyOf(hotel);
  const load = useCallback(()=>api("/api/hotels/"+hotel.id+"/campaigns").then(setD).catch(e=>setErr(e.message)),[api, hotel.id]);
  useEffect(()=>{ load(); },[load]);
  if(!d) return err && !/sehen die Leitung/.test(err) ? <Card style={{marginTop:14}}><ErrorText>{err}</ErrorText></Card> : null;
  const write = async () => { setBusy("draft"); setErr(""); setMsg(""); try { setDraft(await api("/api/hotels/"+hotel.id+"/campaigns/draft","POST",{segment:seg, idea})); } catch(e){ setErr(e.message); } finally { setBusy(""); } };
  const send = async () => { const n = d.segments[seg]?.ready||0;
    if(!window.confirm(tf("Kampagne an {0} Gäste schicken? Jeder Gast bekommt höchstens eine Werbe-Mail in 30 Tagen.", n))) return;
    setBusy("send"); setErr(""); try { const r = await api("/api/hotels/"+hotel.id+"/campaigns/send","POST",{segment:seg, subject:draft.subject, text:draft.text}); setDraft(null); setMsg(tf("{0} Mails verschickt.", r.sent)); load(); } catch(e){ setErr(e.message); } finally { setBusy(""); } };
  const total = d.segments.alle?.total || 0;
  return (
    <Card style={{marginTop:14}}>
      <h3 className="ui-h" style={{fontSize:17,fontWeight:600,margin:0}}>{tf("Stammgast-Kampagnen")}</h3>
      <div style={{fontSize:13,color:INK_MUTED,margin:"4px 0 10px"}}>{tf("Frühere Gäste mit Einwilligung gezielt ansprechen – in ihrer Sprache und mit Abmeldelink. Jede Direktbuchung spart die Provision der Buchungsportale.")}</div>
      {total===0 ? <div style={{fontSize:13.5,color:INK_MUTED}}>{tf("Noch keine Gäste mit bestätigter Einwilligung. Gäste können bei der Anreise oder an der Rezeption zustimmen (Anlass-Mails / Gästeprofil).")}</div> : <>
        <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:10}}>
          {Object.entries(d.segments).filter(([,v])=>v.total>0).map(([k,v])=><button key={k} aria-pressed={seg===k} onClick={()=>{ setSeg(k); setDraft(null); }}
            style={{...smallBtn, ...(seg===k?{background:INK,color:"#fff",borderColor:INK}:{})}}>{tf(CAMP_SEG[k]||v.label)} <span data-no-i18n="">({v.ready}/{v.total})</span></button>)}
        </div>
        <div style={{fontSize:12,color:INK_MUTED,marginBottom:8}}>{tf("Zahlen: erreichbar jetzt / gesamt (wer in den letzten 30 Tagen schon eine Werbe-Mail bekam, wartet).")}</div>
        {d.can_edit && !draft && <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"flex-end"}}>
          <div style={{flex:1,minWidth:240}}><Field label={tf("Idee oder Anlass (optional)")}><input className="input" value={idea} onChange={e=>setIdea(e.target.value)} placeholder={tf("z. B. Frühlings-Wellness, Skisaison, Pfingstferien, 10 % für Direktbucher")} /></Field></div>
          <button className="btn-primary" style={{marginBottom:10}} disabled={!!busy} onClick={write}>{busy==="draft" ? tf("Schreibt…") : d.ai ? tf("Text von der KI schreiben lassen") : tf("Textvorlage laden")}</button>
        </div>}
        {draft && <div style={{border:`1px solid ${BORDER}`,borderRadius:10,padding:12}}>
          <div style={{fontSize:12,color:INK_MUTED,marginBottom:6}}>{draft.source==="ki" ? tf("Vorschlag der KI – bitte prüfen und anpassen. Gäste in anderen Sprachen bekommen eine Übersetzung.") : tf("Textvorlage – bitte anpassen.")}</div>
          <Field label={tf("Betreff")}><input className="input" value={draft.subject} onChange={e=>setDraft(x=>({...x,subject:e.target.value}))} /></Field>
          <Field label={tf("Text")}><textarea className="input" rows={6} value={draft.text} onChange={e=>setDraft(x=>({...x,text:e.target.value}))} /></Field>
          <div style={{display:"flex",gap:8,justifyContent:"flex-end"}}>
            <button style={smallBtn} onClick={()=>setDraft(null)}>{tf("Abbrechen")}</button>
            <button className="btn-primary" disabled={!!busy || !(d.segments[seg]?.ready>0)} onClick={send}>{busy==="send" ? tf("Verschickt…") : tf("An {0} Gäste schicken", d.segments[seg]?.ready||0)}</button>
          </div>
        </div>}
      </>}
      {err && <ErrorText>{err}</ErrorText>}
      {msg && <div role="status" style={{fontSize:13.5,color:GOOD_TEXT,marginTop:6}}>{msg}</div>}
      {d.campaigns.length>0 && <div style={{marginTop:12}}>
        <div style={{fontSize:13,fontWeight:600,marginBottom:4}}>{tf("Verschickte Kampagnen")}</div>
        {d.campaigns.map(c=><div key={c.id} style={{fontSize:13,padding:"5px 0",borderBottom:`1px solid ${BORDER}`}}>
          <b data-no-i18n="">{c.subject}</b> <span style={{color:INK_MUTED}}>· {fmtDate(c.at.slice(0,10))} · {tf(CAMP_SEG[c.segment] || c.segment)} · {tf("{0} Mails", c.sent)} · {tf("{0} Direktbuchungen · {1}", c.bookings, money(c.revenue))}</span>
        </div>)}
      </div>}
    </Card>
  );
}

// Paket 069: Express-Check-out am Abreisetag und Vorauszahlung beim Online-Check-in
function ExpressCheckoutCard({hotel, api}){
  const [d,setD] = useState(null); const [err,setErr] = useState(""); const [busy,setBusy] = useState(false);
  useEffect(()=>{ api("/api/hotels/"+hotel.id+"/express-checkout").then(setD).catch(()=>setD(false)); },[api, hotel.id]);
  if(!d) return null;
  const set = async (patch) => { setBusy(true); setErr("");
    try { const r = await api("/api/hotels/"+hotel.id+"/express-checkout","PUT",{enabled:d.enabled, prepay:d.prepay, ...patch}); setD({...d, ...r}); }
    catch(e){ setErr(e.message); } finally { setBusy(false); } };
  const row = (key, title, desc) => (
    <label style={{display:"flex",gap:10,alignItems:"flex-start",padding:"8px 0",borderTop:`1px solid ${BORDER}`,cursor:d.can_edit?"pointer":"default"}}>
      <input type="checkbox" style={{marginTop:3}} checked={!!d[key]} disabled={!d.can_edit || busy} onChange={e=>set({[key]:e.target.checked})} />
      <span><b style={{fontWeight:600}}>{title}</b><div style={{fontSize:13,color:INK_MUTED}}>{desc}</div></span>
    </label>);
  return (
    <Card style={{marginBottom:14}}>
      <b>{tf("Online bezahlen ohne Warten")}</b>
      {!d.stripe_ready && <div style={{fontSize:13,color:WARN_TEXT,margin:"4px 0 6px"}}>{tf("Dafür braucht das Hotel ein verbundenes Stripe-Konto (Spa & Restaurant → Gutscheine → Online-Zahlung).")}</div>}
      <div style={{marginTop:6}}>
        {row("enabled", tf("Express-Check-out am Abreisetag"), tf("Am Morgen der Abreise bekommt jeder Gast mit offenem Betrag automatisch einen Zahlungslink. Zusätzlich können Gäste in der Gäste-App im Zimmer (QR-Code) ihre Rechnung ansehen, bezahlen und die Abreise melden – keine Schlange an der Rezeption."))}
        {row("prepay", tf("Vorab bezahlen beim Online-Check-in"), tf("Auf der Seite für den Online-Check-in (Mail vor der Anreise) können Gäste den Aufenthalt gleich online bezahlen."))}
      </div>
      {d.enabled && d.sent_today>0 && <div style={{fontSize:12.5,color:GOOD_TEXT}}>{tf("Heute {0} Abreisen geprüft.", d.sent_today)}</div>}
      {d.fee && d.fee.bps>0 && <div style={{fontSize:12,color:INK_MUTED,marginTop:4}}>{tf("Ouverture-Servicegebühr je Online-Zahlung: {0} % (wird von Stripe automatisch einbehalten).", String(d.fee.percent).replace(".", ","))}</div>}
      {err && <ErrorText>{err}</ErrorText>}
    </Card>
  );
}

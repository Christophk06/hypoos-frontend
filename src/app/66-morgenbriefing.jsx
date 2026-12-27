// ============================================================ Paket 066: KI-Morgenbriefing für die Leitung (mit Vorlesen)
function MorningBriefingCard({hotel, api}){
  const [d,setD] = useState(null); const [busy,setBusy] = useState(false); const [err,setErr] = useState(""); const [speaking,setSpeaking] = useState(false);
  const load = useCallback(()=>api("/api/hotels/"+hotel.id+"/morning-briefing").then(setD).catch(e=>setErr(e.message)),[api, hotel.id]);
  useEffect(()=>{ load(); return ()=>{ try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch { /* */ } }; },[load]);
  if(!d) return null;
  const b = d.briefing;
  const make = async () => { setBusy(true); setErr(""); try { const r = await api("/api/hotels/"+hotel.id+"/morning-briefing","POST",{lang:UI_LANG}); setD(x=>({...x, briefing:r.briefing})); } catch(e){ setErr(e.message); } finally { setBusy(false); } };
  const speak = () => {
    const ss = window.speechSynthesis; if(!ss || !b) return;
    if(speaking){ ss.cancel(); setSpeaking(false); return; }
    const u = new SpeechSynthesisUtterance([b.ueberschrift, ...b.punkte.map(p=>p.thema+": "+p.text), b.empfehlung].filter(Boolean).join(". "));
    u.lang = b.lang || UI_LANG; u.rate = 1; u.onend = ()=>setSpeaking(false); u.onerror = ()=>setSpeaking(false);
    ss.cancel(); ss.speak(u); setSpeaking(true);
  };
  const saveMail = async (v) => { try { const r = await api("/api/hotels/"+hotel.id+"/morning-briefing","PUT",{mail:v}); setD(x=>({...x, settings:r.settings})); } catch(e){ setErr(e.message); } };
  return (
    <Card style={{marginBottom:14,borderColor:b?BRASS:BORDER}}>
      <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
        <b style={{flex:1,minWidth:200}}><Icon n="sparkle" /> {tf("Morgenbriefing")}{b ? <span style={{fontWeight:400,color:INK_MUTED,fontSize:12.5}}> · {b.source==="ki" ? tf("von der KI") : tf("aus den Daten")} · {new Date(b.at).toLocaleTimeString(undefined,{hour:"2-digit",minute:"2-digit"})}</span> : null}</b>
        {b && "speechSynthesis" in window && <button style={smallBtn} onClick={speak} aria-pressed={speaking}>{speaking ? tf("Vorlesen stoppen") : tf("Vorlesen")}</button>}
        <button className={b ? undefined : "btn-primary"} style={b ? smallBtn : {padding:"7px 12px",fontSize:12.5}} disabled={busy} onClick={make}>{busy ? tf("Wird erstellt…") : b ? tf("Aktualisieren") : tf("Briefing für heute erstellen")}</button>
      </div>
      {!b && !busy && <div style={{fontSize:12.5,color:INK_MUTED,marginTop:4}}>{tf("Die wichtigsten Zahlen und Aufgaben des Tages in wenigen Punkten: Belegung, Anreisen und VIPs, Gruppen, offene Punkte aus dem Nachtabschluss, dringende Meldungen, unbesetzte Schichten.")}</div>}
      {err && <ErrorText style={{marginTop:6}}>{err}</ErrorText>}
      {b && <div style={{marginTop:8}}>
        <div style={{fontSize:14.5,fontWeight:600,marginBottom:6}} data-no-i18n="">{b.ueberschrift}</div>
        <ul style={{margin:0,paddingInlineStart:20,fontSize:13.5,lineHeight:1.55}}>
          {b.punkte.map((p,i)=><li key={i} data-no-i18n="" style={{color:p.wichtig?INK:INK_MUTED}}>{p.wichtig ? <b>{p.thema}:</b> : <span>{p.thema}:</span>} {p.text}</li>)}
        </ul>
        {b.empfehlung && <div style={{fontSize:13.5,marginTop:6}} data-no-i18n=""><b>{tf("Empfehlung")}:</b> {b.empfehlung}</div>}
      </div>}
      {d.can_edit && <label style={{display:"flex",gap:6,alignItems:"center",fontSize:12.5,color:INK_MUTED,marginTop:8}}><input type="checkbox" checked={!!d.settings.mail} onChange={e=>saveMail(e.target.checked)} /> {tf("jeden Morgen per E-Mail an Admins und Gesamtleitung")}</label>}
    </Card>
  );
}

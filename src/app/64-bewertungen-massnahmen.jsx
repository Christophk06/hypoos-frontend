// ============================================================ Paket 063: Bewertungen → Maßnahmen (Aufgaben aus der KI-Auswertung, Wirkung verfolgen)
const RA_TREND = { offen:["noch keine neue Auswertung", INK_MUTED, PAPER], weniger:["seltener genannt", GOOD_TEXT, GOOD_SOFT], nicht_mehr_genannt:["nicht mehr genannt", GOOD_TEXT, GOOD_SOFT], gleich:["unverändert", WARN_TEXT, WARN_SOFT], mehr:["häufiger genannt", BAD, BAD_SOFT] };
function ReviewActionsCard({hotel, api, summaryId, problems}){
  const [d,setD] = useState(null); const [sel,setSel] = useState({}); const [err,setErr] = useState(""); const [msg,setMsg] = useState(""); const [busy,setBusy] = useState(false);
  const load = useCallback(()=>api("/api/hotels/"+hotel.id+"/review-actions").then(setD).catch(e=>setErr(e.message)),[api, hotel.id]);
  useEffect(()=>{ load(); },[load, summaryId]);
  if(!d) return null;
  const done = new Set(d.actions.filter(a=>a.summary_id===summaryId).map(a=>a.thema));
  const open = problems.filter(p=>!done.has(p.thema));
  const create = async () => { setBusy(true); setErr(""); setMsg("");
    try { const r = await api("/api/hotels/"+hotel.id+"/review-actions","POST",{summary_id:summaryId, topics:Object.keys(sel).filter(k=>sel[k])}); setSel({}); setMsg(tf("{0} Aufgaben angelegt – zu finden unter Aufgaben bzw. Meine Aufgaben der Abteilung.", r.created)); load(); }
    catch(e){ setErr(e.message); } finally { setBusy(false); } };
  if(!d.actions.length && !(d.can_edit && summaryId && open.length)) return null;
  return (
    <Card style={{marginBottom:14}}>
      <h3 className="ui-h" style={{fontSize:16,fontWeight:600,margin:0}}>{tf("Maßnahmen aus Bewertungen")}</h3>
      <div style={{fontSize:13,color:INK_MUTED,margin:"4px 0 10px"}}>{tf("Wiederkehrende Probleme als Aufgabe an die zuständige Abteilung geben (Frist 14 Tage). Nach der nächsten KI-Auswertung siehst du, ob das Thema seltener genannt wird.")}</div>
      {d.can_edit && summaryId && open.length>0 && <div style={{marginBottom:10}}>
        {open.map(p=><label key={p.thema} style={{display:"flex",gap:8,alignItems:"flex-start",fontSize:13.5,padding:"4px 0"}}>
          <input type="checkbox" checked={!!sel[p.thema]} onChange={e=>setSel(x=>({...x,[p.thema]:e.target.checked}))} style={{marginTop:3}} />
          <span><b data-no-i18n="">{p.thema}</b> <span style={{color:INK_MUTED}}>· {tf("{0}×", p.anzahl)}</span><br/><span data-no-i18n="" style={{color:INK_MUTED}}>→ {p.vorschlag}</span></span></label>)}
        <button className="btn-primary" style={{marginTop:6}} disabled={busy || !Object.values(sel).some(Boolean)} onClick={create}>{busy ? tf("Legt an…") : tf("Als Aufgaben anlegen")}</button>
      </div>}
      {err && <ErrorText>{err}</ErrorText>}
      {msg && <div role="status" style={{fontSize:13.5,color:GOOD_TEXT,marginBottom:6}}>{msg}</div>}
      {d.actions.length>0 && <table className="gf-table" style={{width:"100%",fontSize:13}}>
        <caption className="sr-only">{tf("Maßnahmen aus Bewertungen")}</caption>
        <thead><tr><th style={{textAlign:"start"}}>{tf("Thema")}</th><th style={{textAlign:"start"}}>{tf("Abteilung")}</th><th style={{textAlign:"start"}}>{tf("Aufgabe")}</th><th style={{textAlign:"start"}}>{tf("Wirkung")}</th></tr></thead>
        <tbody>{d.actions.map((a,i)=>{ const t = RA_TREND[a.trend]||RA_TREND.offen; return <tr key={i}>
          <td><b data-no-i18n="">{a.thema}</b><div style={{fontSize:12,color:INK_MUTED}}>{fmtDate(a.created_at.slice(0,10))} · {tf("{0}× genannt", a.anzahl)}</div></td>
          <td>{tf(a.abteilung)}</td>
          <td>{a.task_status ? tf(a.task_status) : tf("gelöscht")}{a.due_date && a.task_status!=="Abgeschlossen" ? <div style={{fontSize:12,color:INK_MUTED}}>{tf("bis {0}", fmtDate(a.due_date))}</div> : null}</td>
          <td><Pill color={t[1]} bg={t[2]}>{tf(t[0])}</Pill>{a.now_count!=null && a.trend!=="offen" ? <div style={{fontSize:12,color:INK_MUTED}}>{tf("jetzt {0}×", a.now_count)}</div> : null}</td></tr>; })}</tbody>
      </table>}
    </Card>
  );
}

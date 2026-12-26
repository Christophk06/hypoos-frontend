// ============================================================ Migration 056: Channel-Manager (Channex) – Einrichtung für Admins
function ChannelManagerCard({hotel, api, cats}){
  const [d,setD] = useState(null); const [f,setF] = useState(null); const [remote,setRemote] = useState(null);
  const [err,setErr] = useState(""); const [msg,setMsg] = useState(""); const [busy,setBusy] = useState(""); const [secret,setSecret] = useState(null);
  const load = useCallback(()=>api("/api/hotels/"+hotel.id+"/channel").then(r=>{ setD(r); const c = r.connection;
    setF({environment:c?.environment||"staging", property_id:c?.property_id||"", api_key:"", enabled:!!c?.enabled, mapping:c?.mapping||{}}); }).catch(e=>setErr(e.message)),[api, hotel.id]);
  useEffect(()=>{ load(); },[load]);
  if(!d || !f) return err ? <Card style={{marginTop:14}}><ErrorText>{err}</ErrorText></Card> : null;
  const c = d.connection, set = (k,v)=>setF(x=>({...x,[k]:v}));
  const save = async (extra={}) => { setBusy("save"); setErr(""); setMsg("");
    try { const r = await api("/api/hotels/"+hotel.id+"/channel","PUT",{...f, ...extra}); setD(x=>({...x, connection:r.connection})); setF(x=>({...x, api_key:"", enabled:r.connection.enabled})); setMsg(tf("Gespeichert.")); }
    catch(e){ setErr(e.message); } finally { setBusy(""); } };
  const loadRemote = async () => { setBusy("remote"); setErr(""); try { setRemote(await api("/api/hotels/"+hotel.id+"/channel/remote")); } catch(e){ setErr(e.message); } finally { setBusy(""); } };
  const sync = async () => { setBusy("sync"); setErr(""); setMsg(""); try { const r = await api("/api/hotels/"+hotel.id+"/channel/sync","POST",{});
    setMsg(tf("Abgeglichen: {0} neue, {1} geänderte, {2} stornierte Buchungen; {3} Verfügbarkeits- und {4} Preis-Einträge gesendet.", r.pull?.new||0, r.pull?.modified||0, r.pull?.cancelled||0, r.ari?.availability||0, r.ari?.restrictions||0)); load(); }
    catch(e){ setErr(e.message); } finally { setBusy(""); } };
  const showSecret = async () => { try { setSecret(await api("/api/hotels/"+hotel.id+"/channel/webhook-secret")); } catch(e){ setErr(e.message); } };
  const del = async () => { if(!window.confirm(tf("Verbindung zum Channel-Manager trennen? Bereits übernommene Buchungen bleiben erhalten."))) return;
    try { await api("/api/hotels/"+hotel.id+"/channel","DELETE"); setRemote(null); load(); } catch(e){ setErr(e.message); } };
  const lr = c?.last_result || {};
  const when = (iso) => iso ? new Date(iso).toLocaleString(undefined,{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}) : "–";
  return (
    <Card style={{marginTop:14}}>
      <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
        <h3 className="ui-h" style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:17,fontWeight:600,margin:0,flex:1}}>{tf("Channel-Manager (Booking.com, Expedia & Co.)")}</h3>
        {c && <Pill color={c.enabled?GOOD_TEXT:INK_MUTED} bg={c.enabled?GOOD_SOFT:PAPER}>{c.enabled ? tf("aktiv") : tf("aus")}</Pill>}
      </div>
      <div style={{fontSize:13,color:INK_MUTED,margin:"4px 0 10px"}}>{tf("Über Channex: Verfügbarkeit und Preise gehen automatisch an alle verbundenen Portale, Buchungen kommen sofort als Reservierung herein. Die Portale selbst verbindest du in deinem Channex-Konto.")}</div>
      <details style={{fontSize:13,marginBottom:10}}><summary style={{cursor:"pointer"}}>{tf("So richtest du es ein")}</summary>
        <ol style={{margin:"6px 0 0",paddingInlineStart:20,lineHeight:1.6}}>
          <li>{tf("Konto bei Channex anlegen (zum Testen die Testumgebung staging.channex.io).")}</li>
          <li>{tf("Dort die Unterkunft mit Zimmertypen und Raten anlegen und einen API-Schlüssel erzeugen (Profil → API Key).")}</li>
          <li>{tf("Hier Umgebung, Property-ID und API-Schlüssel speichern, dann Zimmertypen laden und den Kategorien zuordnen.")}</li>
          <li>{tf("In Channex einen Webhook mit der unten angezeigten Adresse und dem Geheimnis als Kopfzeile anlegen (Ereignis „booking“).")}</li>
          <li>{tf("Einschalten und „Jetzt abgleichen“ – danach läuft alles automatisch.")}</li>
        </ol></details>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(190px, 1fr))",gap:"0 12px"}}>
        <Field label={tf("Umgebung")}><select className="input" value={f.environment} onChange={e=>set("environment",e.target.value)}><option value="staging">{tf("Testumgebung (staging)")}</option><option value="production">{tf("Live (Produktion)")}</option></select></Field>
        <Field label={tf("Property-ID")}><input className="input" value={f.property_id} onChange={e=>set("property_id",e.target.value.trim())} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" autoComplete="off" spellCheck={false} /></Field>
        <Field label={tf("API-Schlüssel")}><input className="input" type="password" value={f.api_key} onChange={e=>set("api_key",e.target.value)} placeholder={c?.has_key ? tf("gespeichert – nur zum Ändern ausfüllen") : ""} autoComplete="new-password" /></Field>
      </div>
      {c?.has_key && c?.property_id && <div style={{margin:"6px 0 10px"}}>
        <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap",marginBottom:6}}>
          <b style={{fontSize:13.5}}>{tf("Zuordnung")}</b>
          <button style={smallBtn} disabled={!!busy} onClick={loadRemote}>{busy==="remote" ? tf("Lädt…") : tf("Zimmertypen aus Channex laden")}</button>
        </div>
        <table className="gf-table" style={{width:"100%",fontSize:13.5}}>
          <caption className="sr-only">{tf("Zuordnung")}</caption>
          <thead><tr><th style={{textAlign:"start"}}>{tf("Kategorie")}</th><th style={{textAlign:"start"}}>{tf("Zimmertyp in Channex")}</th><th style={{textAlign:"start"}}>{tf("Rate in Channex")}</th></tr></thead>
          <tbody>{cats.filter(x=>x.active!==false).map(k=>{ const m = f.mapping[k.id]||{}; const rts = remote?.room_types || [], rps = (remote?.rate_plans||[]).filter(p=>!m.room_type_id || p.room_type_id===m.room_type_id);
            const setM = (patch) => setF(x=>{ const cur = {...(x.mapping[k.id]||{}), ...patch}; const mp = {...x.mapping}; if(cur.room_type_id) mp[k.id]=cur; else delete mp[k.id]; return {...x, mapping:mp}; });
            return <tr key={k.id}><td>{k.name}</td>
              <td>{remote ? <select className="input" aria-label={tf("Zimmertyp für {0}", k.name)} value={m.room_type_id||""} onChange={e=>setM({room_type_id:e.target.value||null, rate_plan_id:null})}><option value="">{tf("– nicht anbieten –")}</option>{rts.map(r=><option key={r.id} value={r.id}>{r.title}{r.count!=null ? ` (${r.count})` : ""}</option>)}</select>
                : <span style={{color:INK_MUTED}}>{m.room_type_id ? tf("zugeordnet") : "–"}</span>}</td>
              <td>{remote ? <select className="input" aria-label={tf("Rate für {0}", k.name)} disabled={!m.room_type_id} value={m.rate_plan_id||""} onChange={e=>setM({rate_plan_id:e.target.value||null})}><option value="">{tf("– Preise nicht senden –")}</option>{rps.map(r=><option key={r.id} value={r.id}>{r.title}{r.currency ? " · "+r.currency : ""}</option>)}</select>
                : <span style={{color:INK_MUTED}}>{m.rate_plan_id ? tf("zugeordnet") : "–"}</span>}</td></tr>; })}</tbody>
        </table>
        <div style={{fontSize:12.5,color:INK_MUTED,marginTop:4}}>{tf("Gesendet wird die freie Zimmeranzahl je Kategorie (abzüglich Sperren und gehaltener Kontingente) und der Preis je Nacht aus deiner Preisliste – für 365 Tage.")}</div>
      </div>}
      <label style={{display:"flex",gap:8,alignItems:"center",fontSize:13.5,margin:"4px 0 8px"}}><input type="checkbox" checked={f.enabled} disabled={!c?.has_key && !f.api_key} onChange={e=>set("enabled",e.target.checked)} /> {tf("Abgleich eingeschaltet")}</label>
      {err && <ErrorText>{err}</ErrorText>}
      {msg && <div role="status" style={{fontSize:13.5,color:GOOD_TEXT,marginBottom:6}}>{msg}</div>}
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
        <button className="btn-primary" disabled={!!busy || !f.property_id} onClick={()=>save()}>{busy==="save" ? tf("Prüft und speichert…") : tf("Speichern")}</button>
        {c?.enabled && <button style={smallBtn} disabled={!!busy} onClick={sync}>{busy==="sync" ? tf("Gleicht ab…") : tf("Jetzt abgleichen")}</button>}
        {c && <button style={{...smallBtn,marginInlineStart:"auto",color:BAD}} onClick={del}>{tf("Verbindung trennen")}</button>}
      </div>
      {c && <div style={{marginTop:12,fontSize:13,borderTop:`1px solid ${BORDER}`,paddingTop:10}}>
        <div>{tf("Letzte Übertragung Verfügbarkeit/Preise: {0}", when(c.last_ari_at))} · {tf("Letzter Buchungsabruf: {0}", when(c.last_pull_at))}</div>
        {lr.pull && <div style={{color:INK_MUTED}}>{tf("Zuletzt: {0} neue, {1} geänderte, {2} stornierte Buchungen", lr.pull.new||0, lr.pull.modified||0, lr.pull.cancelled||0)}{lr.pull.unmapped ? " · "+tf("{0} ohne zugeordnete Kategorie", lr.pull.unmapped) : ""}</div>}
        {lr.error && <div style={{color:BAD}}>{tf("Fehler: {0}", lr.error)}</div>}
        {c.webhook_url && <div style={{marginTop:8}}>
          <div>{tf("Webhook-Adresse für Channex:")} <code data-no-i18n="" style={{wordBreak:"break-all",fontSize:12}}>{c.webhook_url}</code></div>
          {!secret ? <button style={{...smallBtn,marginTop:4}} onClick={showSecret}>{tf("Geheimnis für die Kopfzeile anzeigen")}</button>
            : <div style={{marginTop:4}}>{tf("Kopfzeile:")} <code data-no-i18n="" style={{fontSize:12}}>{secret.header}</code> = <code data-no-i18n="" style={{wordBreak:"break-all",fontSize:12}}>{secret.secret}</code></div>}
        </div>}
      </div>}
    </Card>
  );
}

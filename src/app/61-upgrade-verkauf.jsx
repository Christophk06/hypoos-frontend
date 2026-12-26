// ============================================================ Paket 059 (Migration 057): KI-Upgrade-Verkäufer
const UPG_STATUS = { offen:["offen", BRASS_TEXT, BRASS_SOFT], angenommen:["angenommen", GOOD_TEXT, GOOD_SOFT], abgelehnt:["abgelehnt", INK_MUTED, PAPER], abgelaufen:["abgelaufen", INK_MUTED, PAPER], zurueckgezogen:["zurückgezogen", INK_MUTED, PAPER] };
function UpsellCard({hotel, api}){
  const [d,setD] = useState(null); const [err,setErr] = useState(""); const [msg,setMsg] = useState(""); const [busy,setBusy] = useState(""); const [plan,setPlan] = useState(null);
  const money = moneyOf(hotel);
  const load = useCallback(()=>api("/api/hotels/"+hotel.id+"/upsell").then(setD).catch(e=>setErr(e.message)),[api, hotel.id]);
  useEffect(()=>{ load(); },[load]);
  if(!d) return err ? <Card style={{marginTop:14}}><ErrorText>{err}</ErrorText></Card> : null;
  const s = d.settings;
  const save = async (patch) => { setErr(""); try { const r = await api("/api/hotels/"+hotel.id+"/upsell","PUT",{...s, ...patch}); setD(x=>({...x, settings:r.settings})); } catch(e){ setErr(e.message); } };
  const preview = async () => { setBusy("plan"); setErr(""); setMsg(""); try { setPlan(await api("/api/hotels/"+hotel.id+"/upsell/run","POST",{dry_run:true})); } catch(e){ setErr(e.message); } finally { setBusy(""); } };
  const send = async () => { setBusy("send"); setErr(""); try { const r = await api("/api/hotels/"+hotel.id+"/upsell/run","POST",{}); setPlan(null); setMsg(tf("{0} Upgrade-Angebote verschickt.", r.sent||0)); load(); } catch(e){ setErr(e.message); } finally { setBusy(""); } };
  const withdraw = async (o) => { try { await api("/api/room-upgrade-offers/"+o.id+"/withdraw","POST",{}); load(); } catch(e){ setErr(e.message); } };
  const num = (k, lo, hi) => <input className="input" type="number" min={lo} max={hi} style={{maxWidth:90}} value={s[k]} disabled={!d.can_edit} onChange={e=>setD(x=>({...x, settings:{...x.settings, [k]:e.target.value}}))} onBlur={e=>save({[k]:e.target.value})} />;
  return (
    <Card style={{marginTop:14}}>
      <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
        <h3 className="ui-h" style={{fontSize:17,fontWeight:600,margin:0,flex:1}}>{tf("Upgrade-Verkäufer")}</h3>
        <Pill color={s.enabled?GOOD_TEXT:INK_MUTED} bg={s.enabled?GOOD_SOFT:PAPER}>{s.enabled ? tf("automatisch") : tf("aus")}</Pill>
      </div>
      <div style={{fontSize:13,color:INK_MUTED,margin:"4px 0 10px"}}>{tf("Vor der Anreise bekommen Gäste ein Upgrade in die nächsthöhere freie Kategorie angeboten – zu einem Teil des Listenpreis-Unterschieds. Bei viel Leerstand fällt der Nachlass größer aus. Angenommen wird per Klick in der Mail; Kategorie und Preis der Reservierung ändern sich dann automatisch.")}</div>
      <div style={{display:"flex",gap:16,flexWrap:"wrap",marginBottom:10}}>
        {[[tf("Angebote (60 Tage)"), d.stats.offered],[tf("Angenommen"), d.stats.accepted + (d.stats.rate!=null ? ` · ${d.stats.rate} %` : "")],[tf("Zusatzumsatz"), money(d.stats.revenue)]].map(([a,b],i)=>
          <div key={i}><div style={{fontSize:12,color:INK_MUTED}}>{a}</div><div style={{fontSize:20,fontWeight:700}} data-no-i18n="">{b}</div></div>)}
      </div>
      {d.can_edit && <div style={{display:"flex",gap:14,flexWrap:"wrap",alignItems:"flex-end",fontSize:13.5,marginBottom:10}}>
        <label style={{display:"flex",gap:6,alignItems:"center"}}><input type="checkbox" checked={s.enabled} onChange={e=>save({enabled:e.target.checked})} /> {tf("jeden Tag automatisch verschicken")}</label>
        <label>{tf("Tage vor Anreise")}<br/>{num("days_before",1,14)}</label>
        <label>{tf("Nachlass auf den Aufpreis (%)")}<br/>{num("discount_pct",0,90)}</label>
        <label>{tf("Mindestpreis je Nacht")}<br/>{num("min_price",1,500)}</label>
        <label>{tf("höchstens je Tag")}<br/>{num("max_per_day",1,200)}</label>
        <label style={{display:"flex",gap:6,alignItems:"center"}}><input type="checkbox" checked={s.ai} onChange={e=>save({ai:e.target.checked})} /> {tf("Text persönlich von der KI schreiben lassen")}</label>
      </div>}
      {s.ai && !d.ai && <div style={{fontSize:12.5,color:WARN_TEXT,marginBottom:8}}>{tf("KI ist derzeit nicht verfügbar – es wird eine feste Textvorlage verwendet.")}</div>}
      {err && <ErrorText>{err}</ErrorText>}
      {msg && <div role="status" style={{fontSize:13.5,color:GOOD_TEXT,marginBottom:6}}>{msg}</div>}
      {d.can_edit && <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
        <button style={smallBtn} disabled={!!busy} onClick={preview}>{busy==="plan" ? tf("Lädt…") : tf("Vorschau für die Anreisen in {0} Tagen", s.days_before)}</button>
        {plan && plan.planned.length>0 && <button className="btn-primary" disabled={!!busy} onClick={send}>{busy==="send" ? tf("Verschickt…") : tf("{0} Angebote jetzt verschicken", plan.planned.length)}</button>}
      </div>}
      {plan && <div style={{marginTop:8,fontSize:13}}>
        {!plan.planned.length ? <div style={{color:INK_MUTED}}>{tf("Für {0} gibt es keine passenden Upgrades (keine höhere Kategorie frei oder keine E-Mail-Adressen).", fmtDate(plan.day))}</div>
          : plan.planned.map(p=><div key={p.reservation_id} data-no-i18n="">{p.ref} {p.guest_name}: {p.from} → <b>{p.to}</b> · {money(p.price_per_night)} × {p.nights} = {money(p.total)} <span style={{color:INK_MUTED}}>({tf("Liste")} {money(p.list_difference)})</span></div>)}
      </div>}
      {d.offers.length>0 && <details style={{marginTop:10}}><summary style={{cursor:"pointer",fontSize:13}}>{tf("Angebote")}</summary>
        <table className="gf-table" style={{width:"100%",fontSize:13,marginTop:6}}>
          <caption className="sr-only">{tf("Angebote")}</caption>
          <thead><tr><th style={{textAlign:"start"}}>{tf("Gast")}</th><th style={{textAlign:"start"}}>{tf("Anreise")}</th><th style={{textAlign:"end"}}>{tf("Preis")}</th><th style={{textAlign:"start"}}>{tf("Status")}</th><th><span className="sr-only">{tf("Aktionen")}</span></th></tr></thead>
          <tbody>{d.offers.map(o=>{ const st = UPG_STATUS[o.status]||UPG_STATUS.offen; return <tr key={o.id}>
            <td data-no-i18n="">{o.reservations?.guest_name}<div style={{fontSize:12,color:INK_MUTED}}>{o.reservations?.ref}</div></td>
            <td>{o.reservations ? fmtDate(o.reservations.arrival) : ""}</td>
            <td style={{textAlign:"end"}} data-no-i18n="">{money(o.total)}</td>
            <td><Pill color={st[1]} bg={st[2]}>{tf(st[0])}</Pill></td>
            <td style={{textAlign:"end"}}>{o.status==="offen" && <button style={smallBtn} onClick={()=>withdraw(o)}>{tf("Zurückziehen")}</button>}</td></tr>; })}</tbody>
        </table></details>}
    </Card>
  );
}

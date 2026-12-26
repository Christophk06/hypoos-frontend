// ============================================================ Paket 062: Prognose Frühstück/Einkauf und Energie (aus den Reservierungen)
function PrognosisCard({hotel, api, part}){
  const [d,setD] = useState(null); const [err,setErr] = useState(""); const [days,setDays] = useState(7); const [tips,setTips] = useState(null); const [busy,setBusy] = useState(false); const [edit,setEdit] = useState(false);
  const money = moneyOf(hotel);
  const load = useCallback(()=>api("/api/hotels/"+hotel.id+"/prognosis?days="+days).then(setD).catch(e=>setErr(e.message)),[api, hotel.id, days]);
  useEffect(()=>{ load(); },[load]);
  if(!d || d.pms_mode!=="intern") return err && !/sehen Leitung/.test(err) ? <Card style={{marginBottom:14}}><ErrorText>{err}</ErrorText></Card> : null;
  const s = d.settings;
  const save = async (patch) => { setErr(""); try { const r = await api("/api/hotels/"+hotel.id+"/prognosis","PUT",{...s, ...patch}); setD(x=>({...x, settings:r.settings})); load(); } catch(e){ setErr(e.message); } };
  const askTips = async () => { setBusy(true); setErr(""); try { setTips((await api("/api/hotels/"+hotel.id+"/prognosis/tips","POST",{breakfast:d.breakfast, floors:d.floors, energy:d.energy})).tips); } catch(e){ setErr(e.message); } finally { setBusy(false); } };
  const max = Math.max(1, ...d.breakfast.map(x=>x.breakfast));
  const wd = (iso) => new Date(iso+"T12:00:00Z").toLocaleDateString(undefined,{weekday:"short",day:"2-digit",month:"2-digit",timeZone:"UTC"});
  return (
    <Card style={{marginBottom:14}}>
      <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
        <h3 className="ui-h" style={{fontSize:17,fontWeight:600,margin:0,flex:1}}>{part==="breakfast" ? tf("Prognose: Frühstück und Einkauf") : tf("Prognose: Etagen und Energie")}</h3>
        <select className="input" style={{width:"auto"}} aria-label={tf("Zeitraum")} value={days} onChange={e=>setDays(Number(e.target.value))}>{[7,14].map(n=><option key={n} value={n}>{tf("nächste {0} Tage", n)}</option>)}</select>
      </div>
      <div style={{fontSize:13,color:INK_MUTED,margin:"4px 0 10px"}}>{part==="breakfast" ? tf("Aus den Reservierungen: wie viele Gäste morgens frühstücken und was dafür eingekauft werden muss – weniger Reste, weniger Engpässe.") : tf("Aus den Reservierungen: welche Etagen nachts leer bleiben. Dort Heizung bzw. Klima absenken und neue Gäste auf belegte Etagen verteilen.")}</div>
      {err && <ErrorText>{err}</ErrorText>}
      {part==="breakfast" && <>
        <div role="img" aria-label={tf("Frühstücksgäste je Tag")} style={{display:"flex",alignItems:"flex-end",gap:6,height:90,marginBottom:4}}>
          {d.breakfast.map(x=><div key={x.day} style={{flex:1,textAlign:"center"}}><div style={{fontSize:11,fontWeight:600}} data-no-i18n="">{x.breakfast}</div><div style={{height:Math.max(3, x.breakfast/max*65),background:BRASS,borderRadius:3,opacity:.8}} /><div style={{fontSize:10.5,color:INK_MUTED,marginTop:2}} data-no-i18n="">{wd(x.day)}</div></div>)}
        </div>
        <div style={{fontSize:12,color:INK_MUTED,marginBottom:10}}>{tf("Frühstücksgäste je Morgen ({0} % der Hausgäste)", s.breakfast_pct)}</div>
        <div style={{fontSize:13.5,fontWeight:600,marginBottom:4}}>{tf("Einkaufsliste für den Zeitraum (inkl. {0} % Reserve)", s.margin_pct)}</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill, minmax(190px, 1fr))",gap:"2px 16px",fontSize:13.5}}>
          {d.shopping.map(x=><div key={x.name} style={{display:"flex",justifyContent:"space-between",borderBottom:`1px solid ${BORDER}`,padding:"3px 0"}}><span>{tf(x.name)}</span><b data-no-i18n="">{String(x.quantity).replace(".", ",")} {x.unit}</b></div>)}
        </div>
      </>}
      {part==="energy" && <>
        <div style={{display:"flex",gap:16,flexWrap:"wrap",marginBottom:10}}>
          {[[tf("Leere Zimmernächte auf ganzen Etagen"), d.energy.empty_room_nights],[tf("Geschätzte Einsparung"), "≈ "+d.energy.kwh+" kWh · "+money(d.energy.saving)]].map(([a,b],i)=>
            <div key={i}><div style={{fontSize:12,color:INK_MUTED}}>{a}</div><div style={{fontSize:19,fontWeight:700}} data-no-i18n="">{b}</div></div>)}
        </div>
        <table className="gf-table" style={{width:"100%",fontSize:13}}>
          <caption className="sr-only">{tf("Etagen je Nacht")}</caption>
          <thead><tr><th style={{textAlign:"start"}}>{tf("Nacht")}</th><th style={{textAlign:"end"}}>{tf("belegt")}</th><th style={{textAlign:"start"}}>{tf("Etagen absenken")}</th><th style={{textAlign:"start"}}>{tf("schwach belegt")}</th></tr></thead>
          <tbody>{d.floors.map(f=><tr key={f.day}><td data-no-i18n="">{wd(f.day)}</td><td style={{textAlign:"end"}} data-no-i18n="">{f.occupied}{f.unassigned ? ` + ${f.unassigned}` : ""}</td>
            <td style={{color:f.empty_floors.length?GOOD_TEXT:INK_MUTED,fontWeight:f.empty_floors.length?600:400}}>{f.empty_floors.length ? tf("Etage {0}", f.empty_floors.join(", ")) : "–"}</td>
            <td style={{color:INK_MUTED}}>{f.weak_floors.length ? tf("Etage {0}", f.weak_floors.join(", ")) : "–"}</td></tr>)}</tbody>
        </table>
        <div style={{fontSize:12,color:INK_MUTED,marginTop:4}}>{tf("„+ n“ = Gäste noch ohne Zimmer; Etagen werden nur vorgeschlagen, wenn diese Gäste anderswo Platz haben. Tipp: beim Zuteilen zuerst belegte Etagen auffüllen.")}</div>
      </>}
      <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:10}}>
        {d.ai && <button style={smallBtn} disabled={busy} onClick={askTips}>{busy ? tf("Denkt nach…") : tf("Hinweise der KI für die Tage")}</button>}
        {d.can_edit && <button style={smallBtn} onClick={()=>setEdit(x=>!x)}>{edit ? tf("Einstellungen schließen") : tf("Einstellungen")}</button>}
      </div>
      {tips && <ul style={{fontSize:13.5,margin:"8px 0 0",paddingInlineStart:20}}>{tips.map((t,i)=><li key={i} data-no-i18n="">{t}</li>)}</ul>}
      {edit && <div style={{marginTop:10,borderTop:`1px solid ${BORDER}`,paddingTop:10}}>
        {part==="breakfast" ? <>
          <div style={{display:"flex",gap:12,flexWrap:"wrap"}}>
            <Field label={tf("Frühstücksquote (%)")}><input className="input" type="number" min="0" max="100" style={{maxWidth:100}} defaultValue={s.breakfast_pct} onBlur={e=>save({breakfast_pct:e.target.value})} /></Field>
            <Field label={tf("Reserve (%)")}><input className="input" type="number" min="0" max="50" style={{maxWidth:100}} defaultValue={s.margin_pct} onBlur={e=>save({margin_pct:e.target.value})} /></Field>
          </div>
          <div style={{fontSize:13,fontWeight:600,margin:"6px 0"}}>{tf("Warenkorb je Gast")}</div>
          {s.basket.map((b,i)=><div key={i} style={{display:"flex",gap:6,marginBottom:4}}>
            <input className="input" aria-label={tf("Artikel")} defaultValue={b.name} onBlur={e=>save({basket:s.basket.map((x,j)=>j===i?{...x,name:e.target.value}:x)})} />
            <input className="input" aria-label={tf("Menge je Gast")} style={{maxWidth:90}} defaultValue={b.per_guest} onBlur={e=>save({basket:s.basket.map((x,j)=>j===i?{...x,per_guest:e.target.value}:x)})} />
            <input className="input" aria-label={tf("Einheit")} style={{maxWidth:70}} defaultValue={b.unit} onBlur={e=>save({basket:s.basket.map((x,j)=>j===i?{...x,unit:e.target.value}:x)})} />
            <button style={smallBtn} aria-label={tf("Entfernen")} onClick={()=>save({basket:s.basket.filter((_,j)=>j!==i)})}>×</button>
          </div>)}
          <button style={smallBtn} onClick={()=>save({basket:[...s.basket, {name:tf("Neuer Artikel"), unit:"Stk", per_guest:1}]})}>{tf("+ Artikel")}</button>
        </> : <div style={{display:"flex",gap:12,flexWrap:"wrap"}}>
          <Field label={tf("kWh je Zimmernacht")}><input className="input" type="number" min="0" max="200" style={{maxWidth:100}} defaultValue={s.kwh_per_room_night} onBlur={e=>save({kwh_per_room_night:e.target.value})} /></Field>
          <Field label={tf("Strompreis je kWh")}><input className="input" inputMode="decimal" style={{maxWidth:100}} defaultValue={s.kwh_price} onBlur={e=>save({kwh_price:e.target.value})} /></Field>
          <Field label={tf("„Schwach belegt“ bis Zimmer")}><input className="input" type="number" min="0" max="50" style={{maxWidth:100}} defaultValue={s.min_floor_rooms} onBlur={e=>save({min_floor_rooms:e.target.value})} /></Field>
        </div>}
      </div>}
    </Card>
  );
}
// Standard-Warenkorb (Namen kommen vom Server) – hier nur, damit die Übersetzung sie kennt
// eslint-disable-next-line no-unused-vars
function progBasketNames(){ return [tf("Eier"), tf("Gebäck / Semmeln"), tf("Brot"), tf("Butter"), tf("Marmelade / Honig"), tf("Wurst und Käse"), tf("Joghurt"), tf("Obst"), tf("Müsli / Cerealien"), tf("Kaffee (Bohnen)"), tf("Milch"), tf("Orangensaft")]; }

// ============================================================ Paket 049: Kassenabschluss je Schicht und Rezeptkalkulation
const CC_DENOMS = ["500","200","100","50","20","10","5","2","1","0.5","0.2","0.1","0.05","0.02","0.01"];
const CC_SHIFTS = ["Früh","Spät","Nacht","Tag"];
const ccNum = (v) => { const n = Number(String(v==null?"":v).replace(",", ".")); return Number.isFinite(n) ? n : 0; };
const ccR2 = (n) => Math.round(n*100)/100;

function CashClosingView({hotel, api, role, myDepts}){
  const money = moneyOf(hotel);
  const lead = role==="admin" || role==="manager";
  const depts = lead && (role==="admin" || !(myDepts||[]).length) ? DEPARTMENTS : (myDepts||[]);
  const [month,setMonth] = useState(()=>new Date().toISOString().slice(0,7));
  const [d,setD] = useState(null); const [err,setErr] = useState(""); const [form,setForm] = useState(null);
  const base = "/api/hotels/"+hotel.id;
  const load = useCallback((keepErr)=>{ api(base+"/cash-closings?month="+month).then(r=>{ setD(r); if(!keepErr) setErr(""); }).catch(e=>setErr(e.message)); },[api, base, month]);
  useEffect(()=>{ load(); },[load]);
  const shiftMonth = (n) => { const [y,m] = month.split("-").map(Number); const x = new Date(Date.UTC(y, m-1+n, 1)); setMonth(x.toISOString().slice(0,7)); };
  const confirm = async (c) => { try { await api("/api/cash-closings/"+c.id+"/confirm","POST",{updated_at:c.updated_at}); load(); } catch(e){ setErr(e.message); load(true); } };
  const voidIt = async (c) => { const why = window.prompt(tf("Kassenabschluss stornieren – bitte den Grund angeben (bleibt als Nachweis sichtbar):")); if(why===null) return; try { await api("/api/cash-closings/"+c.id+"/void","POST",{reason:why}); load(); } catch(e){ setErr(e.message); } };
  const list = (d && d.closings) || [];
  const sumDiff = ccR2(list.filter(c=>!c.voided_at).reduce((a,c)=>a+Number(c.difference||0),0));
  return (
    <div>
      <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap",marginBottom:6}}>
        <h2 className="ui-h" style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:20,fontWeight:600,margin:0,flex:1}}>{tf("Kassenabschluss")}</h2>
        {!form && <button className="btn-primary" onClick={()=>setForm({})}>{tf("+ Abschluss erfassen")}</button>}
      </div>
      <div style={{fontSize:13,color:INK_MUTED,marginBottom:12}}>{tf("Am Schichtende Bargeld zählen: Ouverture rechnet das Soll aus Wechselgeld, Barumsatz und den Ein- und Auszahlungen im Kassenbuch und zeigt die Differenz. Die Leitung zeichnet gegen.")}</div>
      {err && <ErrorText>{err}</ErrorText>}
      {form && <CashClosingForm hotel={hotel} api={api} depts={depts} money={money} onDone={(saved)=>{ setForm(null); if(saved) load(); }} />}
      <div style={{display:"flex",gap:8,alignItems:"center",margin:"14px 0 8px"}}>
        <button style={smallBtn} onClick={()=>shiftMonth(-1)} aria-label={tf("Vormonat")}>‹</button>
        <b data-no-i18n="">{new Date(month+"-15").toLocaleDateString(UI_LOCALE,{month:"long",year:"numeric"})}</b>
        <button style={smallBtn} onClick={()=>shiftMonth(1)} aria-label={tf("Nächster Monat")}>›</button>
        {list.length>0 && <span style={{marginInlineStart:"auto",fontSize:13,color:Math.abs(sumDiff)>=1?BAD:INK_MUTED}}>{tf("Differenzen im Monat: {0}", money(sumDiff))}</span>}
      </div>
      {!d && !err && <div style={{color:INK_MUTED}}>{tf("Lädt…")}</div>}
      {d && !list.length && <div style={{fontSize:13.5,color:INK_MUTED}}>{tf("In diesem Monat noch keine Kassenabschlüsse.")}</div>}
      {list.length>0 && <Card style={{padding:0,overflowX:"auto"}}>
        <table style={{width:"100%",borderCollapse:"collapse",fontSize:13.5,minWidth:640}}>
          <caption className="sr-only">{tf("Kassenabschlüsse im Monat")}</caption>
          <thead><tr style={{color:INK_MUTED,fontSize:12}}>
            <th scope="col" style={{padding:10,textAlign:"start"}}>{tf("Datum")}</th><th scope="col" style={{textAlign:"start"}}>{tf("Kasse")}</th><th scope="col" style={{textAlign:"start"}}>{tf("Schicht")}</th>
            <th scope="col" style={{textAlign:"end"}}>{tf("Soll")}</th><th scope="col" style={{textAlign:"end"}}>{tf("Gezählt")}</th><th scope="col" style={{textAlign:"end"}}>{tf("Differenz")}</th><th scope="col" style={{padding:10,textAlign:"end"}}>{tf("Status")}</th>
          </tr></thead>
          <tbody>{list.map(c=>{ const diff = Number(c.difference||0);
            return <tr key={c.id} style={{borderTop:`1px solid ${BORDER}`,opacity:c.voided_at?0.6:1,textDecoration:c.voided_at?"line-through":undefined}}>
              <td style={{padding:10}}>{fmtDate(c.closing_date)}</td><td>{tf(c.department)}</td><td data-no-i18n="">{c.shift}</td>
              <td style={{textAlign:"end"}}>{money(c.expected_total)}</td><td style={{textAlign:"end"}}>{money(c.counted_total)}</td>
              <td style={{textAlign:"end",fontWeight:600,color:Math.abs(diff)>=1?BAD:GOOD_TEXT}} title={c.note||""}>{diff>0?"+":""}{money(diff)}</td>
              <td style={{padding:10,textAlign:"end",whiteSpace:"nowrap"}}>
                {c.voided_at ? <span style={{color:BAD,display:"inline-block",textDecoration:"none"}} title={c.void_reason||""}>{tf("storniert")}{c.void_reason ? ": " : ""}<span data-no-i18n="">{c.void_reason||""}</span></span>
                : c.confirmed_at ? <span style={{color:GOOD_TEXT}}>✓ {tf("gegengezeichnet")}</span>
                  : <>{lead && <button style={smallBtn} onClick={()=>confirm(c)}>{tf("Gegenzeichnen")}</button>}
                      {!lead && <span style={{color:INK_MUTED}}>{tf("offen")}</span>}
                      {lead && <button style={{...linkBtn,color:BAD}} onClick={()=>voidIt(c)}>{tf("Stornieren")}</button>}</>}
              </td></tr>; })}</tbody>
        </table></Card>}
    </div>
  );
}

function CashClosingForm({hotel, api, depts, money, onDone}){
  const today = todayIso();
  const [f,setF] = useState({department:depts.includes("Food & Beverage") ? "Food & Beverage" : (depts[0]||""), shift:tf("Spät"), closing_date:today, opening_float:"", cash_sales:"", card_sales:"", note:"", counted:{}});
  const [pre,setPre] = useState({cash_in:0, cash_out:0}); const [msg,setMsg] = useState(""); const [busy,setBusy] = useState(false);
  useEffect(()=>{ if(!f.department) return; let on = true;
    api("/api/hotels/"+hotel.id+"/cash-closings/prefill?date="+f.closing_date+"&department="+encodeURIComponent(f.department)).then(r=>{ if(!on) return; setPre(r);
      setF(x=>x.opening_float==="" && r.opening_float!=null ? {...x, opening_float:String(r.opening_float)} : x); }).catch(()=>{});
    return ()=>{ on = false; }; },[f.department, f.closing_date]);
  const counted = ccR2(CC_DENOMS.reduce((a,k)=>a+Number(k)*Math.max(0,Math.floor(ccNum(f.counted[k]))),0));
  const expected = ccR2(ccNum(f.opening_float)+ccNum(f.cash_sales)+ccNum(pre.cash_in)-ccNum(pre.cash_out));
  const diff = ccR2(counted-expected);
  const save = async () => { setBusy(true); setMsg("");
    try { await api("/api/hotels/"+hotel.id+"/cash-closings","POST",{...f, counted:Object.fromEntries(CC_DENOMS.filter(k=>ccNum(f.counted[k])>0).map(k=>[k, Math.floor(ccNum(f.counted[k]))]))}); onDone(true); }
    catch(e){ setMsg(e.message); } setBusy(false); };
  const set = (k) => (e) => setF({...f, [k]:e.target.value});
  return (
    <Card style={{borderColor:BRASS,marginBottom:10}}>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(150px, 1fr))",gap:"0 12px"}}>
        <Field label={tf("Abteilung")}><select className="input" value={f.department} onChange={set("department")}>{depts.map(x=><option key={x} value={x}>{x}</option>)}</select></Field>
        <Field label={tf("Schicht bzw. Kasse (z. B. „Bar Spät“)")}><input className="input" list="cc-shifts" maxLength={40} value={f.shift} onChange={set("shift")} /></Field>
        <datalist id="cc-shifts">{CC_SHIFTS.map(s=><option key={s} value={tf(s)} />)}</datalist>
        <Field label={tf("Datum")}><input className="input" type="date" max={today} value={f.closing_date} onChange={set("closing_date")} /></Field>
        <Field label={tf("Wechselgeld zu Beginn")}><input className="input" inputMode="decimal" value={f.opening_float} onChange={set("opening_float")} /></Field>
        <Field label={tf("Barumsatz laut Kasse")}><input className="input" inputMode="decimal" value={f.cash_sales} onChange={set("cash_sales")} /></Field>
        <Field label={tf("Kartenumsatz (nur Info)")}><input className="input" inputMode="decimal" value={f.card_sales} onChange={set("card_sales")} /></Field>
      </div>
      <div style={{fontSize:12.5,color:INK_MUTED,margin:"0 0 8px"}}>{tf("Aus dem Kassenbuch an diesem Tag: Einzahlungen {0}, Auszahlungen {1}", money(pre.cash_in||0), money(pre.cash_out||0))}</div>
      <fieldset style={{border:`1px solid ${BORDER}`,borderRadius:10,padding:"8px 12px 4px",margin:"0 0 10px"}}>
        <legend style={{fontSize:13,fontWeight:600,padding:"0 4px"}}>{tf("Gezähltes Bargeld (Anzahl je Schein/Münze)")}</legend>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill, minmax(92px, 1fr))",gap:"6px 10px"}}>
          {CC_DENOMS.map(k=><label key={k} style={{fontSize:12.5}}><span data-no-i18n="">{money(Number(k))}</span>
            <input className="input" inputMode="numeric" style={{marginTop:2}} value={f.counted[k]||""} onChange={e=>setF({...f, counted:{...f.counted, [k]:e.target.value.replace(/[^0-9]/g,"")}})} /></label>)}
        </div>
      </fieldset>
      <div role="status" style={{display:"flex",gap:18,flexWrap:"wrap",fontSize:14,marginBottom:10}}>
        <span>{tf("Soll")}: <b data-no-i18n="">{money(expected)}</b></span>
        <span>{tf("Gezählt")}: <b data-no-i18n="">{money(counted)}</b></span>
        <span style={{color:Math.abs(diff)>=1?BAD:GOOD_TEXT}}>{tf("Differenz")}: <b data-no-i18n="">{diff>0?"+":""}{money(diff)}</b></span>
      </div>
      <Field label={Math.abs(diff)>=1 ? tf("Begründung der Differenz (Pflicht)") : tf("Notiz (optional)")}><textarea className="input" rows={2} maxLength={500} value={f.note} onChange={set("note")} /></Field>
      {msg && <ErrorText>{msg}</ErrorText>}
      <div style={{display:"flex",gap:8}}>
        <button className="btn-primary" onClick={save} disabled={busy || !f.department || (Math.abs(diff)>=1 && !f.note.trim())}>{busy ? tf("Speichert…") : tf("Abschluss speichern")}</button>
        <button style={smallBtn} onClick={()=>onDone(false)}>{tf("Abbrechen")}</button>
      </div>
    </Card>
  );
}

// ------------------------------------------------------------ Rezeptkalkulation
function RecipesView({hotel, api, role}){
  const money = moneyOf(hotel);
  const [d,setD] = useState(null); const [err,setErr] = useState(""); const [sel,setSel] = useState(null); const [onlyOver,setOnlyOver] = useState(false);
  const load = useCallback(()=>{ api("/api/hotels/"+hotel.id+"/recipes").then(r=>{ setD(r); setErr(""); }).catch(e=>setErr(e.message)); },[api, hotel.id]);
  useEffect(()=>{ load(); },[load]);
  if(sel) return <RecipeEditor hotel={hotel} api={api} item={sel} money={money} onBack={(saved)=>{ setSel(null); if(saved) load(); }} />;
  const items = (d && d.items) || [];
  const withRecipe = items.filter(i=>i.calc && i.calc.cost_pct!=null);
  const avg = withRecipe.length ? Math.round(withRecipe.reduce((a,i)=>a+i.calc.cost_pct,0)/withRecipe.length*10)/10 : null;
  const over = items.filter(i=>i.calc && i.calc.over_target).length;
  const shown = onlyOver ? items.filter(i=>i.calc && i.calc.over_target) : items;
  const pct = (v) => v==null ? "–" : v.toLocaleString(UI_LOCALE,{maximumFractionDigits:1})+" %";
  return (
    <div>
      <h2 className="ui-h" style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:20,fontWeight:600,margin:"0 0 4px"}}>{tf("Rezeptkalkulation")}</h2>
      <div style={{fontSize:13,color:INK_MUTED,marginBottom:12}}>{tf("Zutaten mit Einkaufspreis je Gericht der Speisekarte: Ouverture rechnet Wareneinsatz, Rohertrag und warnt, wenn ein Gericht über dem Ziel liegt.")}</div>
      {err && <ErrorText>{err}</ErrorText>}
      {!d && !err && <div style={{color:INK_MUTED}}>{tf("Lädt…")}</div>}
      {d && !items.length && <div style={{fontSize:13.5,color:INK_MUTED}}>{tf("Noch keine Gerichte. Lege zuerst eine Speisekarte an.")}</div>}
      {items.length>0 && <>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(150px, 1fr))",gap:10,marginBottom:12}}>
          <Card><div style={{fontSize:12,color:INK_MUTED}}>{tf("Gerichte mit Rezept")}</div><div style={{fontSize:22,fontWeight:700}}>{withRecipe.length} / {items.length}</div></Card>
          <Card><div style={{fontSize:12,color:INK_MUTED}}>{tf("Wareneinsatz im Schnitt")}</div><div style={{fontSize:22,fontWeight:700}}>{pct(avg)}</div></Card>
          <Card><div style={{fontSize:12,color:INK_MUTED}}>{tf("Über dem Ziel")}</div><div style={{fontSize:22,fontWeight:700,color:over?BAD:INK}}>{over}</div></Card>
        </div>
        <label style={{display:"flex",gap:8,alignItems:"center",fontSize:13.5,marginBottom:8,cursor:"pointer"}}><input type="checkbox" checked={onlyOver} onChange={e=>setOnlyOver(e.target.checked)} /> {tf("Nur Gerichte über dem Ziel")}</label>
        <Card style={{padding:0,overflowX:"auto"}}>
          <table style={{width:"100%",borderCollapse:"collapse",fontSize:13.5,minWidth:620}}>
            <caption className="sr-only">{tf("Gerichte mit Wareneinsatz")}</caption>
            <thead><tr style={{color:INK_MUTED,fontSize:12}}>
              <th scope="col" style={{padding:10,textAlign:"start"}}>{tf("Gericht")}</th><th scope="col" style={{textAlign:"end"}}>{tf("Preis")}</th><th scope="col" style={{textAlign:"end"}}>{tf("Wareneinsatz")}</th>
              <th scope="col" style={{textAlign:"end"}}>{tf("in %")}</th><th scope="col" style={{textAlign:"end"}}>{tf("Ziel")}</th><th scope="col" style={{padding:10,textAlign:"end"}}>{tf("Rohertrag")}</th>
            </tr></thead>
            <tbody>{shown.map(i=>{ const c = i.calc || {};
              return <tr key={i.id} {...pressable(()=>setSel(i))} style={{borderTop:`1px solid ${BORDER}`,cursor:"pointer",opacity:i.active===false?0.6:1}}>
                <td style={{padding:10}}><b data-no-i18n="">{i.name}</b><div style={{fontSize:12,color:INK_MUTED}} data-no-i18n="">{[i.card, i.section].filter(Boolean).join(" · ")}</div></td>
                <td style={{textAlign:"end"}}>{money(i.price)}</td>
                <td style={{textAlign:"end"}}>{i.ingredients.length ? money(c.cost) : <span style={{color:INK_MUTED}}>{tf("kein Rezept")}</span>}</td>
                <td style={{textAlign:"end",fontWeight:600,color:c.over_target?BAD:INK}}>{pct(c.cost_pct)}</td>
                <td style={{textAlign:"end",color:INK_MUTED}}>{pct(i.target_cost_pct==null?null:Number(i.target_cost_pct))}</td>
                <td style={{padding:10,textAlign:"end"}}>{c.margin==null ? "–" : money(c.margin)}</td>
              </tr>; })}</tbody>
          </table>
        </Card>
        <div style={{fontSize:12,color:INK_MUTED,marginTop:8}}>{tf("Wareneinsatz in % vom Nettopreis (Preis ohne Umsatzsteuer). Rohertrag = Nettopreis minus Wareneinsatz je Portion.")}</div>
      </>}
    </div>
  );
}

function RecipeEditor({hotel, api, item, money, onBack}){
  const [f,setF] = useState(()=>({vat_rate:String(item.vat_rate==null?10:item.vat_rate), target_cost_pct:item.target_cost_pct==null?"":String(item.target_cost_pct), portions:String(item.portions||1),
    rows:(item.ingredients||[]).map(x=>({name:x.name, quantity:String(x.quantity), unit:x.unit||"", unit_cost:String(x.unit_cost), stock_item_id:x.stock_item_id||null}))}));
  const [msg,setMsg] = useState(""); const [busy,setBusy] = useState(false); const [hints,setHints] = useState({i:-1, list:[]});
  const rows = f.rows.filter(r=>r.name.trim());
  const portions = ccNum(f.portions) > 0 ? ccNum(f.portions) : 1;
  const cost = ccR2(rows.reduce((a,r)=>a+ccNum(r.quantity)*ccNum(r.unit_cost),0)/portions);
  const vat = ccNum(f.vat_rate), net = item.price==null ? null : ccR2(Number(item.price)/(1+vat/100));
  const pct = net && rows.length ? Math.round(cost/net*1000)/10 : null;
  const target = f.target_cost_pct==="" ? null : ccNum(f.target_cost_pct);
  const setRow = (i, k, v) => setF({...f, rows:f.rows.map((r,j)=>j===i ? {...r, [k]:v} : r)});
  const lookup = (i, q) => { if(String(q).trim().length<2){ setHints({i:-1,list:[]}); return; }
    api("/api/hotels/"+hotel.id+"/recipes/price-hints?q="+encodeURIComponent(q)).then(r=>setHints({i, list:r.hints||[]})).catch(()=>{}); };
  const save = async () => { setBusy(true); setMsg("");
    try { await api("/api/menu-items/"+item.id+"/recipe","PUT",{vat_rate:f.vat_rate, target_cost_pct:f.target_cost_pct, portions:f.portions, ingredients:rows}); onBack(true); }
    catch(e){ setMsg(e.message); } setBusy(false); };
  return (
    <div>
      <button style={{...linkBtn,marginBottom:10}} onClick={()=>onBack(false)}>‹ {tf("Zurück zur Übersicht")}</button>
      <h2 className="ui-h" style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:22,fontWeight:600,margin:"0 0 2px"}} data-no-i18n="">{item.name}</h2>
      <div style={{fontSize:13,color:INK_MUTED,marginBottom:12}}>{tf("Preis auf der Karte: {0}", money(item.price))}</div>
      <Card>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(150px, 1fr))",gap:"0 12px"}}>
          <Field label={tf("Umsatzsteuer %")}><input className="input" list="rc-vat" inputMode="decimal" value={f.vat_rate} onChange={e=>setF({...f, vat_rate:e.target.value})} /></Field>
          <datalist id="rc-vat">{["10","13","20","7","19"].map(v=><option key={v} value={v} />)}</datalist>
          <Field label={tf("Ziel-Wareneinsatz %")}><input className="input" inputMode="decimal" placeholder="30" value={f.target_cost_pct} onChange={e=>setF({...f, target_cost_pct:e.target.value})} /></Field>
          <Field label={tf("Rezept ergibt Portionen")}><input className="input" inputMode="decimal" value={f.portions} onChange={e=>setF({...f, portions:e.target.value})} /></Field>
        </div>
        <div style={{fontWeight:600,margin:"6px 0 6px"}}>{tf("Zutaten")}</div>
        <div style={{fontSize:12,color:INK_MUTED,marginBottom:6}}>{tf("Einkaufspreis netto je Einheit, z. B. je kg oder je Stück. Beim Tippen schlägt Ouverture Preise aus der Preisbeobachtung vor.")}</div>
        {f.rows.map((r,i)=>(
          <div key={i} style={{display:"grid",gridTemplateColumns:"minmax(140px,2fr) minmax(70px,1fr) minmax(60px,0.8fr) minmax(80px,1fr) auto",gap:6,alignItems:"start",marginBottom:6}}>
            <div style={{position:"relative"}}>
              <input className="input" aria-label={tf("Zutat")} placeholder={tf("Zutat")} value={r.name} onChange={e=>{ setRow(i,"name",e.target.value); lookup(i, e.target.value); }} onBlur={()=>setTimeout(()=>setHints({i:-1,list:[]}),200)} />
              {hints.i===i && hints.list.length>0 && <div role="listbox" aria-label={tf("Preisvorschläge")} style={{position:"absolute",zIndex:5,insetInlineStart:0,top:"100%",background:CARD,border:`1px solid ${BORDER}`,borderRadius:8,boxShadow:"0 6px 18px rgba(0,0,0,.08)",minWidth:260}}>
                {hints.list.map(h=><button key={h.item_key} type="button" role="option" style={{display:"block",width:"100%",textAlign:"start",background:"none",border:"none",padding:"7px 10px",cursor:"pointer",fontSize:13}}
                  onMouseDown={()=>{ setF(x=>({...x, rows:x.rows.map((rr,j)=>j===i ? {...rr, name:h.item_name, unit:h.unit||rr.unit, unit_cost:String(h.unit_price)} : rr)})); setHints({i:-1,list:[]}); }}>
                  <b data-no-i18n="">{h.item_name}</b> <span style={{color:INK_MUTED}} data-no-i18n="">{money(h.unit_price)}{h.unit ? " / "+h.unit : ""}{h.supplier_name ? " · "+h.supplier_name : ""}</span></button>)}
              </div>}
            </div>
            <input className="input" aria-label={tf("Menge")} placeholder={tf("Menge")} inputMode="decimal" value={r.quantity} onChange={e=>setRow(i,"quantity",e.target.value)} />
            <input className="input" aria-label={tf("Einheit")} placeholder="kg" value={r.unit} onChange={e=>setRow(i,"unit",e.target.value)} />
            <input className="input" aria-label={tf("Preis je Einheit")} placeholder={tf("Preis")} inputMode="decimal" value={r.unit_cost} onChange={e=>setRow(i,"unit_cost",e.target.value)} />
            <button style={{...linkBtn,color:BAD,padding:"10px 6px"}} aria-label={tf("Zutat entfernen")} onClick={()=>setF({...f, rows:f.rows.filter((_,j)=>j!==i)})}>✕</button>
          </div>))}
        <button style={smallBtn} onClick={()=>setF({...f, rows:[...f.rows, {name:"",quantity:"",unit:"",unit_cost:"",stock_item_id:null}]})}>{tf("+ Zutat")}</button>
        <div role="status" style={{display:"flex",gap:18,flexWrap:"wrap",fontSize:14,margin:"14px 0 10px"}}>
          <span>{tf("Wareneinsatz je Portion")}: <b data-no-i18n="">{money(cost)}</b></span>
          <span style={{color:pct!=null && target!=null && pct>target ? BAD : INK}}>{tf("in % vom Nettopreis")}: <b data-no-i18n="">{pct==null ? "–" : pct.toLocaleString(UI_LOCALE)+" %"}</b></span>
          {net!=null && rows.length>0 && <span>{tf("Rohertrag")}: <b data-no-i18n="">{money(ccR2(net-cost))}</b></span>}
          {pct!=null && target && pct>target && <span style={{color:BAD}}>{tf("Für {0} % Ziel wäre ein Preis von {1} nötig.", target, money(Math.round(cost/(target/100)*(1+vat/100)*10)/10))}</span>}
        </div>
        {msg && <ErrorText>{msg}</ErrorText>}
        <button className="btn-primary" onClick={save} disabled={busy}>{busy ? tf("Speichert…") : tf("Rezept speichern")}</button>
      </Card>
    </div>
  );
}

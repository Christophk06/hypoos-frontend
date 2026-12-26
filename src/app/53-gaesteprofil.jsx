// ============================================================ Migration 047: Gästeprofil
// Suche über alle Gästedaten (Anreisen, Spa, Tische, Arrangements, Gutscheine) und ein Profil je Gast mit Verlauf und Notizen der Rezeption.

const GP_KIND = {stay:{l:"Aufenthalt", icon:"bed"}, spa:{l:"Spa", icon:"drop"}, table:{l:"Tisch", icon:"concierge"}, package:{l:"Arrangement", icon:"star"}, voucher:{l:"Gutschein", icon:"receipt"}};

function GuestProfilesView({hotel, api, role}){
  const [q,setQ] = useState(""); const [list,setList] = useState(null); const [err,setErr] = useState("");
  const [sel,setSel] = useState(null);
  useEffect(()=>{
    const s = q.trim(); if(s.length<2){ setList(null); return; }
    let on = true; const tm = setTimeout(()=>{ api("/api/hotels/"+hotel.id+"/guests?q="+encodeURIComponent(s)).then(r=>{ if(on){ setList(r.guests||[]); setErr(""); } }).catch(e=>{ if(on) setErr(e.message); }); }, 300);
    return ()=>{ on = false; clearTimeout(tm); };
  },[q, hotel.id]);
  if(sel) return <GuestProfileDetail hotel={hotel} api={api} role={role} sel={sel} onBack={()=>setSel(null)} />;
  return (
    <div>
      <h2 className="ui-h" style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:20,fontWeight:600,margin:"0 0 4px"}}>{tf("Gästeprofile")}</h2>
      <div style={{fontSize:13,color:INK_MUTED,marginBottom:12}}>{tf("Ein Gast mit allen Aufenthalten, Spa-Terminen, Tischen, Arrangements und Gutscheinen auf einen Blick – plus Vorlieben und Hinweise der Rezeption.")}</div>
      <input className="input" autoFocus value={q} onChange={e=>setQ(e.target.value)} placeholder={tf("Name oder E-Mail suchen …")} aria-label={tf("Gast suchen")} style={{maxWidth:420,marginBottom:12}} />
      {err && <ErrorText>{err}</ErrorText>}
      {list && !list.length && <div style={{fontSize:13.5,color:INK_MUTED}}>{tf("Kein Gast gefunden.")}</div>}
      {list && list.length>0 && <Card style={{padding:"4px 16px"}}>
        {list.map((g,i)=>(
          <div key={g.key} {...pressable(()=>setSel(g))} style={{display:"flex",gap:12,alignItems:"center",padding:"10px 0",borderTop:i?`1px solid ${BORDER}`:"none",cursor:"pointer"}}>
            <div style={{width:34,height:34,borderRadius:"50%",background:BRASS_SOFT,color:"#1E40AF",display:"flex",alignItems:"center",justifyContent:"center",fontWeight:600,fontSize:13,flexShrink:0}} aria-hidden="true">{(g.name||g.email||"?").trim().slice(0,1).toUpperCase()}</div>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontWeight:600}} data-no-i18n="">{g.name || g.email}{g.vip && <span style={{marginInlineStart:8,fontSize:11,padding:"1px 7px",borderRadius:5,background:INK,color:"#fff",fontWeight:500}}>VIP</span>}</div>
              <div style={{fontSize:12.5,color:INK_MUTED}}><span data-no-i18n="">{g.email || tf("ohne E-Mail")}</span> · {g.visits===1 ? tf("1 Eintrag") : tf("{0} Einträge", g.visits)}{g.last ? " · " + tf("zuletzt {0}", fmtDate(g.last)) : ""}</div>
            </div>
            <div style={{display:"flex",gap:6,color:INK_MUTED}}>{Object.keys(g.sources||{}).map(k=>GP_KIND[k] && <span key={k} title={tf(GP_KIND[k].l)}><Icon n={GP_KIND[k].icon} /></span>)}</div>
          </div>))}
      </Card>}
      {!list && <div style={{fontSize:12.5,color:INK_MUTED}}>{tf("Mindestens zwei Buchstaben eingeben. Gesundheitsangaben aus dem Spa-Fragebogen erscheinen hier nie.")}</div>}
    </div>
  );
}

function GuestProfileDetail({hotel, api, role, sel, onBack}){
  const [d,setD] = useState(null); const [f,setF] = useState(null); const [msg,setMsg] = useState(null); const [busy,setBusy] = useState(false);
  const qs = sel.email ? "email="+encodeURIComponent(sel.email) : "name="+encodeURIComponent(sel.name||"");
  const load = () => api("/api/hotels/"+hotel.id+"/guests/history?"+qs).then(r=>{ setD(r); const p = r.profile || {};
    setF({display_name:p.display_name||r.name||"", phone:p.phone||r.phone||"", vip:!!p.vip, tags:(p.tags||[]).join(", "), preferences:p.preferences||"", notes:p.notes||""}); }).catch(e=>setD({error:e.message}));
  useEffect(()=>{ load(); },[qs]);
  const money = moneyOf(hotel);
  const save = async () => { setBusy(true); setMsg(null);
    try { await api("/api/hotels/"+hotel.id+"/guests/profile","PUT",{...f, email:d.email}); setMsg({ok:true,text:tf("Gespeichert.")}); load(); }
    catch(e){ setMsg({ok:false,text:e.message}); } setBusy(false); };
  const del = async () => { if(!window.confirm(tf("Notizen zu diesem Gast löschen? Der Verlauf (Buchungen, Aufenthalte) bleibt erhalten."))) return;
    try { await api("/api/hotels/"+hotel.id+"/guests/profile?email="+encodeURIComponent(d.email),"DELETE"); setMsg({ok:true,text:tf("Notizen gelöscht.")}); load(); }
    catch(e){ setMsg({ok:false,text:e.message}); } };
  const back = <button style={{...linkBtn,marginBottom:10}} onClick={onBack}>‹ {tf("Zurück zur Suche")}</button>;
  if(!d) return <div>{back}<div style={{color:INK_MUTED}}>{tf("Lädt…")}</div></div>;
  if(d.error) return <div>{back}<ErrorText>{d.error}</ErrorText></div>;
  const s = d.stats || {};
  const Stat = ({l,v}) => <div style={{background:CARD,border:`1px solid ${BORDER}`,borderRadius:10,padding:"10px 12px"}}><div style={{fontSize:12,color:INK_MUTED}}>{l}</div><div style={{fontSize:20,fontWeight:600}}>{v}</div></div>;
  const hm = (m) => m==null ? "" : " · " + String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
  return (
    <div>
      {back}
      <div style={{display:"flex",gap:14,alignItems:"center",marginBottom:14,flexWrap:"wrap"}}>
        <div style={{width:52,height:52,borderRadius:"50%",background:BRASS_SOFT,color:"#1E40AF",display:"flex",alignItems:"center",justifyContent:"center",fontWeight:600,fontSize:20}} aria-hidden="true">{(d.name||d.email||"?").trim().slice(0,1).toUpperCase()}</div>
        <div style={{flex:1,minWidth:200}}>
          <h2 className="ui-h" style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:22,fontWeight:600,margin:0}} data-no-i18n="">{d.name || d.email}{d.vip && <span style={{marginInlineStart:10,fontSize:12,padding:"2px 8px",borderRadius:5,background:INK,color:"#fff",fontFamily:"Inter, sans-serif",fontWeight:500,verticalAlign:"middle"}}>VIP</span>}</h2>
          <div style={{fontSize:13,color:INK_MUTED}} data-no-i18n="">{[d.email, d.phone, d.language && d.language.toUpperCase()].filter(Boolean).join(" · ")}</div>
        </div>
      </div>
      {d.by_name && <div role="note" style={{background:BRASS_SOFT,borderRadius:10,padding:"8px 12px",marginBottom:12,fontSize:13}}>{tf("Treffer nur nach Namen (ohne E-Mail) – Gäste mit gleichem Namen können hier zusammengefasst sein.")}</div>}
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(120px, 1fr))",gap:10,marginBottom:14}}>
        <Stat l={tf("Aufenthalte")} v={s.stays||0} /><Stat l={tf("Nächte")} v={Math.round(s.nights||0)} /><Stat l={tf("Spa-Termine")} v={s.spa||0} />
        <Stat l={tf("Tische")} v={s.tables||0} /><Stat l={tf("Nicht erschienen")} v={s.noshow||0} /><Stat l={tf("Gast seit")} v={s.first ? fmtDate(s.first) : "–"} />
      </div>
      {d.allergies && d.allergies.length>0 && <div role="note" style={{border:`1px solid ${BAD}`,background:"#FBEDEB",color:"#7A2A22",borderRadius:10,padding:"10px 14px",marginBottom:14,fontSize:13.5}}>
        <b>{tf("Allergien laut Buchungen")}:</b> <span data-no-i18n="">{d.allergies.map(a=>{ const m = ALLERGENS.find(x=>x[0]===String(a).toUpperCase()); return m ? m[0]+" – "+tf(m[1]) : a; }).join(", ")}</span></div>}
      {d.consent && <Card style={{marginBottom:14}}>
        <b>{tf("Vorlieben mit Einwilligung")}</b>
        <div style={{fontSize:13.5,marginTop:4}} data-no-i18n="">{d.consent.preferences || "–"}</div>
        <div style={{fontSize:12,color:INK_MUTED,marginTop:4}}>{tf("Eingewilligt am {0}", fmtDate(String(d.consent.since||"").slice(0,10)))}{d.consent.marketing ? " · " + tf("möchte Angebote per Mail") : ""}</div>
      </Card>}
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(300px, 1fr))",gap:14,alignItems:"start"}}>
        <Card>
          <b>{tf("Vorlieben und Hinweise")}</b>
          {!d.email && <div style={{fontSize:13,color:INK_MUTED,marginTop:6}}>{tf("Notizen lassen sich nur zu Gästen mit E-Mail-Adresse speichern.")}</div>}
          {d.email && f && d.can_write===false && <div style={{marginTop:8,fontSize:13.5}}>
            {!d.profile && <div style={{color:INK_MUTED}}>{tf("Noch keine Notizen.")}</div>}
            {d.profile && <>
              {(d.profile.tags||[]).length>0 && <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:8}} data-no-i18n="">{d.profile.tags.map(t=><span key={t} style={{fontSize:12,padding:"2px 8px",borderRadius:5,background:BRASS_SOFT}}>{t}</span>)}</div>}
              <div style={{fontSize:12,color:INK_MUTED}}>{tf("Vorlieben")}</div><div style={{marginBottom:8,whiteSpace:"pre-wrap"}} data-no-i18n="">{d.profile.preferences || "–"}</div>
              <div style={{fontSize:12,color:INK_MUTED}}>{tf("Interne Hinweise")}</div><div style={{marginBottom:8,whiteSpace:"pre-wrap"}} data-no-i18n="">{d.profile.notes || "–"}</div>
            </>}
            <div style={{fontSize:12,color:INK_MUTED}}>{tf("Notizen pflegen Rezeption und Gesamtleitung.")}</div>
          </div>}
          {d.email && f && d.can_write!==false && <div style={{marginTop:8}}>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0 10px"}}>
              <Field label={tf("Name")}><input className="input" value={f.display_name} onChange={e=>setF({...f,display_name:e.target.value})} /></Field>
              <Field label={tf("Telefon")}><input className="input" value={f.phone} onChange={e=>setF({...f,phone:e.target.value})} /></Field>
            </div>
            <Field label={tf("Schlagworte (mit Komma getrennt)")}><input className="input" value={f.tags} placeholder={tf("Stammgast, Hochzeitstag im Mai")} onChange={e=>setF({...f,tags:e.target.value})} /></Field>
            <Field label={tf("Vorlieben")}><textarea className="input" rows={2} value={f.preferences} placeholder={tf("z. B. ruhiges Zimmer, festes Kissen, Lieblingstisch am Fenster")} onChange={e=>setF({...f,preferences:e.target.value})} /></Field>
            <Field label={tf("Interne Hinweise")}><textarea className="input" rows={2} value={f.notes} onChange={e=>setF({...f,notes:e.target.value})} /></Field>
            <label style={{display:"flex",gap:8,alignItems:"center",fontSize:13.5,margin:"4px 0 10px",cursor:"pointer"}}><input type="checkbox" checked={f.vip} onChange={e=>setF({...f,vip:e.target.checked})} /> {tf("VIP-Gast")}</label>
            <div style={{fontSize:12,color:INK_MUTED,marginBottom:10}}>{tf("Keine Gesundheitsangaben eintragen. Der Gast hat ein Recht auf Auskunft – sachlich formulieren. Ohne Aufenthalt werden die Notizen nach 3 Jahren gelöscht.")}</div>
            <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
              <button className="btn-primary" onClick={save} disabled={busy}>{busy ? tf("Speichert…") : tf("Speichern")}</button>
              {d.profile && (d.can_delete!=null ? d.can_delete : (role==="admin" || role==="manager")) && <button style={{...linkBtn,color:BAD}} onClick={del}>{tf("Notizen löschen")}</button>}
            </div>
          </div>}
          {msg && <div style={{marginTop:8,fontSize:13,color:msg.ok?GOOD:BAD}}>{msg.text}</div>}
        </Card>
        <Card>
          <b>{tf("Verlauf")}</b>
          {!d.entries.length && <div style={{fontSize:13,color:INK_MUTED,marginTop:6}}>{tf("Noch keine Einträge.")}</div>}
          <div style={{marginTop:4}}>
            {d.entries.map((e,i)=>{ const k = GP_KIND[e.kind] || GP_KIND.stay; const off = ["storniert","nicht_erschienen"].includes(e.status);
              return (
                <div key={i} style={{display:"flex",gap:10,alignItems:"flex-start",padding:"8px 0",borderTop:i?`1px solid ${BORDER}`:"none",opacity:off?0.6:1}}>
                  <span style={{color:BRASS,marginTop:2}}><Icon n={k.icon} /></span>
                  <div style={{flex:1,minWidth:0,fontSize:13.5}}>
                    <div><b>{tf(k.l)}</b>{e.title && <span data-no-i18n=""> · {e.title}</span>}{e.vip && " · VIP"}</div>
                    <div style={{fontSize:12.5,color:INK_MUTED}}>{fmtDate(e.day)}{e.until ? " – " + fmtDate(e.until) : hm(e.min)}{e.persons>1 ? " · " + tf("{0} Pers.", e.persons) : ""}{e.room ? " · " + tf("Zi. {0}", e.room) : ""}{e.price!=null && e.price!=="" ? " · " + money(e.price) : ""}{e.status ? " · " + tf(statusLabelGp(e.status)) : ""}</div>
                  </div>
                </div>); })}
          </div>
        </Card>
      </div>
    </div>
  );
}
function statusLabelGp(s){ return ({angefragt:"Angefragt", "bestätigt":"Bestätigt", angekommen:"Angekommen", erledigt:"Erledigt", storniert:"Storniert", nicht_erschienen:"Nicht erschienen", aktiv:"Aktiv", "eingelöst":"Eingelöst", ausstehend:"Ausstehend"})[s] || s; }

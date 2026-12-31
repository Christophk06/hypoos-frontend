function fmtEurPlain(n){ return Number(n).toLocaleString(UI_LOCALE,{style:"currency",currency:"EUR",maximumFractionDigits:0}); }

function BillingBanner({billing, onOpen}){
  if(!billing) return null;
  let tone = null, text = "";
  if(!billing.active){ tone = BAD; text = billing.status==="trialing" ? "Die Testphase ist abgelaufen. Ouverture ist im Nur-Lesen-Modus – alle Daten bleiben erhalten." : "Kein aktives Abo. Ouverture ist im Nur-Lesen-Modus – alle Daten bleiben erhalten."; }
  else if(billing.status==="past_due"){ tone = WARN; text = "Die letzte Zahlung ist fehlgeschlagen. Bitte die Zahlungsart aktualisieren."; }
  else if(billing.status==="trialing"){ tone = BRASS; text = billing.trial_days_left===1 ? tf("Testphase: noch 1 Tag.") : tf("Testphase: noch {0} Tage.", billing.trial_days_left); }
  if(!tone) return null;
  return (
    <div className="no-print" style={{display:"flex",alignItems:"center",gap:12,flexWrap:"wrap",border:`1px solid ${tone}`,background:tone===BAD?BAD_SOFT:tone===WARN?WARN_SOFT:BRASS_SOFT,color:INK,borderRadius:8,padding:"9px 14px",marginBottom:16,fontSize:13.5}}>
      <div style={{flex:1,minWidth:200}}>{text}</div>
      <button className="btn-primary" style={{padding:"6px 12px",fontSize:12.5}} onClick={onOpen}>{billing.status==="past_due" ? "Zahlungsart ändern" : "Tarif wählen"}</button>
    </div>
  );
}

const BILLING_NOTICES = {
  success: {ok:true, text:"Danke! Die Zahlung war erfolgreich. Das Abo wird in wenigen Sekunden aktiviert."},
  cancel: {ok:false, text:"Die Bezahlung wurde abgebrochen. Es wurde nichts berechnet."},
  pack: {ok:true, text:"Danke! Das Vorlagen-Paket ist gekauft. Unten unter „Vorlagen-Pakete“ kannst du es in ein Hotel übernehmen."},
  extra: {ok:true, text:"Danke! Die Zahlung war erfolgreich. Die Freischaltung (Top-Stellenanzeige oder Zertifikat) erscheint in wenigen Sekunden."},
};

// Vorschlag für die Abo-Währung aus dem Land des Browsers (gleiche Regel wie billing.js)
function suggestBillingCurrency(){
  const REGION = {ch:"CHF",li:"CHF",gb:"GBP",us:"USD",ca:"CAD",au:"AUD",nz:"NZD",jp:"JPY",cn:"CNY",hk:"HKD",sg:"SGD",kr:"KRW",ae:"AED",sa:"SAR",qa:"QAR",
    bh:"USD",kw:"USD",om:"USD",tr:"TRY",br:"BRL",mx:"MXN",za:"ZAR",se:"SEK",no:"NOK",dk:"DKK",pl:"PLN",cz:"CZK",hu:"HUF"};
  const LANG = {ja:"JPY",zh:"CNY",ko:"KRW",tr:"TRY",ar:"AED",sv:"SEK",nb:"NOK",no:"NOK",da:"DKK",pl:"PLN",cs:"CZK",hu:"HUF"};
  const [l, r] = (navigator.language || "").toLowerCase().split(/[-_]/);
  return REGION[r] || LANG[UI_LANG] || LANG[l] || "EUR";
}
function fmtPrice(n, cur){ return Number(n).toLocaleString(UI_LOCALE,{style:"currency",currency:cur,maximumFractionDigits:0}); }
// Preis eines Tarifs in der gewählten Währung, monatlich oder jährlich (10 Monatspreise)
function planPrice(p, cur, period){
  const c = p.monthly && p.monthly[cur] ? cur : "EUR";
  const monthly = (p.monthly && p.monthly[c]) || p.monthlyEur;
  return fmtPrice(period==="year" ? ((p.yearly && p.yearly[c]) || monthly*10) : monthly, c);
}

// Empfehlungsprogramm (Migration 035): eigener Link, Liste der geworbenen Hotels
function ReferralCard({orgId, api}){
  const [d,setD] = useState(null); const [msg,setMsg] = useState("");
  useEffect(()=>{ api("/api/organizations/"+orgId+"/referral").then(setD).catch(()=>setD(false)); },[orgId]);
  if(!d) return null;
  const copy = async () => { try { await navigator.clipboard.writeText(d.link); setMsg(tf("Link kopiert.")); } catch(e){ setMsg(tf("Kopieren nicht möglich – bitte den Link markieren.")); } };
  const share = async () => { try { await navigator.share({title:"Ouverture", text:tf("Ich nutze Ouverture für unser Hotel – mit diesem Link testest du 30 statt 14 Tage kostenlos."), url:d.link}); } catch(e){} };
  return (
    <Card style={{marginBottom:18,borderColor:BRASS}}>
      <b><Icon n="users" /> {tf("Empfehlen und einen Monat gratis bekommen")}</b>
      <div style={{fontSize:13,color:INK_MUTED,margin:"4px 0 10px"}}>{tf("Wer über Ihren Link startet, testet 30 statt 14 Tage. Sobald das empfohlene Hotel zum ersten Mal bezahlt, schreiben wir Ihnen einen Monat gut.")}</div>
      <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>
        <input className="input" readOnly value={d.link} style={{flex:1,minWidth:220}} onFocus={e=>e.target.select()} aria-label={tf("Ihr Empfehlungslink")} />
        <button style={smallBtn} onClick={copy}>{tf("Kopieren")}</button>
        {navigator.share && <button style={smallBtn} onClick={share}>{tf("Teilen")}</button>}
      </div>
      {msg && <div style={{fontSize:12.5,color:GOOD,marginTop:6}}>{msg}</div>}
      {d.referrals.length>0 && <div style={{marginTop:10,fontSize:13}}>
        {d.referrals.map((r,i)=><div key={i} style={{display:"flex",gap:10,padding:"5px 0",borderTop:`1px solid ${BORDER}`}}>
          <span style={{flex:1}}>{tf("Empfehlung vom {0}", fmtDate(r.created_at.slice(0,10)))}</span>
          <span style={{color:r.rewarded_at?GOOD:INK_MUTED}}>{r.rewarded_at ? tf("Gutgeschrieben") : tf("Testet noch")}</span></div>)}
      </div>}
    </Card>
  );
}
function BillingView({billing, orgId, api, isAdmin, notice, onReload, hotel}){
  const [cur,setCur] = useState(() => { try { return window.localStorage.getItem("hpoos_billing_currency") || (DISPLAY_CURRENCY && billing && (billing.currencies||[]).includes(DISPLAY_CURRENCY) ? DISPLAY_CURRENCY : suggestBillingCurrency()); } catch(e){ return suggestBillingCurrency(); } });
  const pickCur = (c) => { setCur(c); try { window.localStorage.setItem("hpoos_billing_currency", c); } catch(e){} };
  const [busy,setBusy] = useState(null);
  const [error,setError] = useState("");
  const [period,setPeriod] = useState("month"); // Jahresabo: 2 Monate gratis
  if(!billing) return <div style={{color:INK_MUTED}}>Abo-Daten werden geladen…</div>;

  const paid = billing.active && billing.plan!=="trial" && billing.has_customer;
  const go = async (path, body, key) => {
    setBusy(key); setError("");
    try { const r = await api("/api/organizations/"+orgId+"/billing/"+path, "POST", body); window.location.href = r.url; }
    catch(e){ setError(e.message); setBusy(null); }
  };
  const statusText = {
    trialing: billing.active ? tf("Testphase bis {0}", fmtDate(billing.trial_ends_at)) : tf("Testphase abgelaufen am {0}", fmtDate(billing.trial_ends_at)),
    active: billing.cancel_at_period_end ? tf("Gekündigt – läuft bis {0}", fmtDate(billing.current_period_end)) : (billing.current_period_end ? tf("Aktiv · nächste Abrechnung {0}", fmtDate(billing.current_period_end)) : tf("Aktiv")),
    past_due: "Zahlung offen – bitte Zahlungsart aktualisieren",
    canceled: "Beendet", unpaid: "Unbezahlt", incomplete: "Zahlung nicht abgeschlossen",
  }[billing.status] || billing.status;
  const n = notice && BILLING_NOTICES[notice];

  return (
    <div>
      {n && <div style={{color:n.ok?GOOD:WARN_TEXT,fontSize:13.5,marginBottom:14}}>{n.text}</div>}
      {isAdmin && <ReferralCard orgId={orgId} api={api} />}
      <Card style={{marginBottom:18}}>
        <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap",alignItems:"center"}}>
          <div>
            <div style={{fontSize:12.5,color:INK_MUTED,fontWeight:600}}>AKTUELLER TARIF</div>
            <div style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:22,fontWeight:600}}>{billing.plan_name}</div>
            <div style={{fontSize:13.5,color:billing.active?INK:BAD}}>{statusText}</div>
            <div style={{fontSize:13,color:INK_MUTED,marginTop:4}}>{tf("{0} von {1} Hotels genutzt", billing.hotel_count, billing.hotel_limit)}</div>
          </div>
          {isAdmin && billing.has_customer && billing.stripe_enabled && (
            <button onClick={()=>go("portal", null, "portal")} disabled={!!busy} style={{background:"none",border:`1px solid ${BORDER}`,borderRadius:8,padding:"8px 14px",fontSize:13,cursor:"pointer"}}>
              {busy==="portal" ? "Öffnet…" : "Abo verwalten (Rechnungen, Zahlungsart, Kündigung)"}
            </button>
          )}
        </div>
        {error && <ErrorText style={{marginTop:10}}>{error}</ErrorText>}
        {!isAdmin && <div style={{fontSize:12.5,color:INK_MUTED,marginTop:10}}>Nur Admins der Organisation können das Abo ändern.</div>}
        {!billing.stripe_enabled && <div style={{fontSize:12.5,color:INK_MUTED,marginTop:10}}>Die Online-Bezahlung wird gerade eingerichtet.{CONTACT_EMAIL ? <span> Für ein Abo schreib an <a href={"mailto:"+CONTACT_EMAIL}>{CONTACT_EMAIL}</a>.</span> : null}</div>}
      </Card>

      {(billing.currencies||[]).length > 1 && (
        <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:14,flexWrap:"wrap"}}>
          <span style={{fontSize:13,color:INK_MUTED}}>{tf("Bezahlen in")}</span>
          <select className="input" style={{width:"auto",minWidth:240}} value={(billing.currencies||[]).includes(cur) ? cur : "EUR"} onChange={e=>pickCur(e.target.value)} data-no-i18n="">
            {billing.currencies.map(c=><option key={c} value={c}>{currencyName(c)} ({c})</option>)}
          </select>
          <span style={{fontSize:12,color:INK_MUTED}}>{tf("Abgebucht wird genau in dieser Währung.")}</span>
        </div>
      )}
      <div role="radiogroup" aria-label={tf("Abrechnung")} style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:18}}>
        {[["month", tf("Monatlich")], ["year", tf("Jährlich – 2 Monate gratis")]].map(([k,l])=>(
          <button key={k} type="button" role="radio" aria-checked={period===k} onClick={()=>setPeriod(k)}
            style={{border:`1px solid ${period===k?INK:BORDER}`,background:period===k?INK:"#fff",color:period===k?"#fff":INK,borderRadius:999,padding:"8px 16px",fontSize:13.5,fontWeight:600,cursor:"pointer",minHeight:40}}>{l}</button>
        ))}
      </div>
      <div style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:20,fontWeight:600,margin:"6px 0 2px"}}>{tf("Eröffnung")}</div>
      <div style={{fontSize:13,color:INK_MUTED,marginBottom:12}}>{tf("Für Hotels vor und während der Eröffnung: Pre-Opening-Plan, KI-Lagebericht und alle Betriebsbereiche. Läuft das Haus, wechselst du in den günstigeren Betriebs-Tarif.")}</div>
      <div className="stack" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(240px, 1fr))",gap:18}}>
        {(billing.plans||[]).filter(p=>(p.group||"opening")==="opening").map(p=>{
          const current = billing.plan===p.key && billing.active;
          return (
            <Card key={p.key} style={{display:"flex",flexDirection:"column",borderColor:current?BRASS:BORDER}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                <div style={{fontWeight:700,fontSize:16}}>{p.name}</div>
                {current && <Pill color={BRASS_TEXT} bg={BRASS_SOFT}>Aktuell</Pill>}
              </div>
              <div style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:26,fontWeight:600,margin:"8px 0 2px"}}>{planPrice(p, cur, period)}</div>
              <div style={{fontSize:12,color:INK_MUTED,marginBottom:10}}>{period==="year" ? tf("pro Jahr zzgl. USt., 12 Monate Laufzeit") : "pro Monat zzgl. USt., monatlich kündbar"}</div>
              <ul style={{margin:"0 0 14px",paddingLeft:18,fontSize:13.5,lineHeight:1.6,flex:1}}>{p.features.map(f=><li key={f}>{f}</li>)}</ul>
              {isAdmin && billing.stripe_enabled && !current && (
                paid
                  ? <button onClick={()=>go("portal", null, "portal")} disabled={!!busy} style={{background:"none",border:`1px solid ${BORDER}`,borderRadius:8,padding:"9px 14px",fontSize:13.5,cursor:"pointer"}}>Über „Abo verwalten“ wechseln</button>
                  : <button className="btn-primary" onClick={()=>go("checkout", {plan:p.key, currency:cur, interval:period}, p.key)} disabled={!!busy || !p.available}>{busy===p.key ? "Öffnet Bezahlseite…" : p.available ? p.name+" wählen" : "Bald verfügbar"}</button>
              )}
            </Card>
          );
        })}
        <Card style={{display:"flex",flexDirection:"column"}}>
          <h2 className="ui-h" style={{fontWeight:700,fontSize:16}}>Enterprise</h2>
          <div style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:22,fontWeight:600,margin:"8px 0 2px"}}>auf Anfrage</div>
          <div style={{fontSize:12,color:INK_MUTED,marginBottom:10}}>Jahresvertrag</div>
          <ul style={{margin:"0 0 14px",paddingLeft:18,fontSize:13.5,lineHeight:1.6,flex:1}}>
            <li>Mehr als 5 Hotels</li><li>Eigene Vorlagen je Marke</li><li>Onboarding und Schulung</li>
          </ul>
          {CONTACT_EMAIL && <a href={"mailto:"+CONTACT_EMAIL+"?subject=Ouverture%20Enterprise"} style={{textAlign:"center",border:`1px solid ${BORDER}`,borderRadius:8,padding:"9px 14px",fontSize:13.5,color:INK,textDecoration:"none"}}>Kontakt aufnehmen</a>}
        </Card>
      </div>
      <OperationsPlans billing={billing} cur={cur} period={period} hotel={hotel} isAdmin={isAdmin} paid={paid} busy={busy} go={go} />
      <SmallPlans billing={billing} cur={cur} period={period} hotel={hotel} isAdmin={isAdmin} paid={paid} busy={busy} go={go} api={api} orgId={orgId} onReload={onReload} />
      <BillingExtras billing={billing} orgId={orgId} api={api} isAdmin={isAdmin} hotel={hotel} cur={cur} onReload={onReload} />
      <div style={{fontSize:12,color:INK_MUTED,marginTop:14}}>
        Die Bezahlung läuft sicher über Stripe. Rechnungen kommen per E-Mail und sind unter „Abo verwalten“ abrufbar.
        <button style={{...linkBtn,marginLeft:6}} onClick={onReload}>Status aktualisieren</button>
      </div>
    </div>
  );
}

// Betriebs-Tarife (ohne Pre-Opening), Preis nach Zimmerzahl. Die Stufe legt der Server fest.
function OperationsPlans({billing, cur, period, hotel, isAdmin, paid, busy, go}){
  const tiers = (billing.plans||[]).filter(p=>p.group==="operations");
  if(!tiers.length) return null;
  const rooms = Number(hotel && hotel.rooms) || 0;
  const mine = rooms ? tiers.find(t=>!t.maxRooms || rooms<=t.maxRooms) : null;
  const current = tiers.find(t=>t.key===billing.plan && billing.active);
  const range = (t, i) => i===0 ? tf("bis {0} Zimmer", t.maxRooms) : t.maxRooms ? tf("{0} bis {1} Zimmer", tiers[i-1].maxRooms+1, t.maxRooms) : tf("ab {0} Zimmern", tiers[i-1].maxRooms+1);
  const price = (t) => planPrice(t, cur, period);
  return (
    <div style={{marginTop:28}}>
      <div style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:20,fontWeight:600,margin:"0 0 2px"}}>{tf("Betrieb")}</div>
      <div style={{fontSize:13,color:INK_MUTED,marginBottom:12}}>{tf("Für Hotels im laufenden Betrieb: Dienstplan, Zeiterfassung, Zimmer, Meldungen, Übergabebuch, Gäste und Rechnungen – ohne Eröffnungsplanung. Ein Hotel, Preis nach Zimmerzahl.")}</div>
      <Card style={{borderColor:current?BRASS:BORDER}}>
        <div className="stack" style={{display:"grid",gridTemplateColumns:"1.2fr 1fr",gap:22,alignItems:"start"}}>
          <table style={{width:"100%",borderCollapse:"collapse",fontSize:14}}>
            <tbody>
              {tiers.map((t,i)=>(
                <tr key={t.key} style={{borderTop:i?`1px solid ${BORDER}`:"none",background:mine&&mine.key===t.key?BRASS_SOFT:"transparent"}}>
                  <td style={{padding:"10px 8px",fontWeight:600}}>{t.name}</td>
                  <td style={{padding:"10px 8px",color:INK_MUTED}}>{range(t,i)}</td>
                  <td style={{padding:"10px 8px",textAlign:"end",fontFamily:"'Space Grotesk', sans-serif",fontSize:18,fontWeight:600}} data-no-i18n="">{price(t)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div>
            {current && <Pill color={BRASS_TEXT} bg={BRASS_SOFT}>Aktuell</Pill>}
            <div style={{fontSize:13.5,margin:"6px 0 12px"}}>
              {tiers.length>0 && <div style={{fontSize:12.5,color:INK_MUTED,marginBottom:8}}>{tf("Weitere Hotels: je 20 % günstiger als die Stufe des größten Hauses.")}</div>}
              {mine ? (period==="year" ? tf("Für {0} Zimmer gilt {1}: {2} pro Jahr zzgl. USt. (2 Monate gratis).", rooms, mine.name, price(mine)) : tf("Für {0} Zimmer gilt {1}: {2} pro Monat zzgl. USt., monatlich kündbar.", rooms, mine.name, price(mine))) : tf("Trag unter „Hotel bearbeiten“ die Zimmerzahl ein – danach richtet sich der Preis.")}
            </div>
            {isAdmin && billing.stripe_enabled && !current && mine && (
              paid
                ? <button onClick={()=>go("portal", null, "portal")} disabled={!!busy} style={{background:"none",border:`1px solid ${BORDER}`,borderRadius:8,padding:"9px 14px",fontSize:13.5,cursor:"pointer"}}>Über „Abo verwalten“ wechseln</button>
                : <button className="btn-primary" onClick={()=>go("checkout", {plan:"betrieb", currency:cur, interval:period}, "betrieb")} disabled={!!busy || !mine.available}>{busy==="betrieb" ? "Öffnet Bezahlseite…" : mine.available ? tf("{0} wählen", mine.name) : "Bald verfügbar"}</button>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}

// Zusatzpakete, weitere Hotels, Saisonpause und Vorlagen-Shop (Migration 030)
const MONTHS_SHORT = (i) => new Date(2024, i, 1).toLocaleDateString(UI_LOCALE, {month:"short"});
function BillingExtras({billing, orgId, api, isAdmin, hotel, cur, onReload}){
  const [busy,setBusy] = useState(null); const [msg,setMsg] = useState(null);
  const [months,setMonths] = useState(billing.season_months || []);
  const [packs,setPacks] = useState(null);
  useEffect(()=>{ api("/api/organizations/"+orgId+"/template-packs").then(setPacks).catch(()=>setPacks([])); },[orgId]);
  if(billing.season_months===undefined) return null; // Server ohne Migration 030
  const run = async (key, fn, after) => {
    setBusy(key); setMsg(null);
    try { const r = await fn(); if(r && r.url){ window.location.href = r.url; return; } setMsg({ok:true, text:after}); onReload && onReload(); }
    catch(e){ setMsg({ok:false, text:e.message}); }
    setBusy(null);
  };
  const live = billing.has_subscription && billing.active;
  const opsPlan = (billing.plans||[]).some(p=>p.key===billing.plan && p.group==="operations");
  const ki = (billing.addons ? billing.addons : []).includes("ki");
  const kiOffer = (billing.addon_offers || []).find(a=>a.key==="ki") || null;
  const priceOf = (a) => a ? fmtPrice((a.monthly && a.monthly[cur]) || a.monthlyEur, a.monthly && a.monthly[cur] ? cur : "EUR") : "";
  const card = {marginTop:18};
  return (
    <div style={{marginTop:28}}>
      {msg && <div style={{color:msg.ok?GOOD:BAD,fontSize:13.5,marginBottom:10}}>{msg.text}</div>}
      <div style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:20,fontWeight:600,margin:"0 0 2px"}}>{tf("Zusätze")}</div>

      {opsPlan && (
        <Card style={card}>
          <h2 className="ui-h" style={{fontWeight:700,marginBottom:4}}>{tf("Weiteres Hotel hinzubuchen")}</h2>
          <div style={{fontSize:13,color:INK_MUTED,marginBottom:10}}>{tf("Im Betriebs-Tarif kostet jedes weitere Hotel 20 % weniger. Gebucht: {0} weitere Hotels.", billing.extra_hotels||0)}</div>
          {isAdmin && live && <button className="btn-primary" disabled={!!busy} onClick={()=>run("extra", ()=>api("/api/organizations/"+orgId+"/billing/extra-hotel","POST",{}), tf("Ein weiteres Hotel ist gebucht. Du kannst es jetzt anlegen."))}>{busy==="extra" ? tf("Speichert…") : tf("Hotel hinzubuchen")}</button>}
        </Card>
      )}

      <Card style={card}>
        <div style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap",alignItems:"baseline"}}>
          <h2 className="ui-h" style={{fontWeight:700}}>{tf("KI-Paket")}</h2>
          {ki && <Pill color={BRASS_TEXT} bg={BRASS_SOFT}>Aktuell</Pill>}
        </div>
        <div style={{fontSize:13,color:INK_MUTED,margin:"4px 0 10px"}}>{tf("Fünfmal so viele KI-Lageberichte, Bewertungs-Auswertungen und Übersetzungen wie im Tarif enthalten. {0} pro Monat zzgl. USt., monatlich kündbar.", priceOf(kiOffer) || fmtPrice(49,"EUR"))}</div>
        {isAdmin && live && (ki
          ? <button style={{background:"none",border:`1px solid ${BORDER}`,borderRadius:8,padding:"8px 14px",fontSize:13.5,cursor:"pointer"}} disabled={!!busy} onClick={()=>run("ki", ()=>api("/api/organizations/"+orgId+"/billing/addon/ki","DELETE"), tf("Das KI-Paket ist gekündigt."))}>{tf("KI-Paket kündigen")}</button>
          : <button className="btn-primary" disabled={!!busy} onClick={()=>run("ki", ()=>api("/api/organizations/"+orgId+"/billing/addon","POST",{addon:"ki"}), tf("Das KI-Paket ist gebucht."))}>{busy==="ki" ? tf("Speichert…") : tf("KI-Paket buchen")}</button>)}
        {!live && <div style={{fontSize:12.5,color:INK_MUTED}}>{tf("Zusätze lassen sich zu einem laufenden Abo buchen.")}</div>}
      </Card>

      <ExtraAddonCards billing={billing} orgId={orgId} api={api} isAdmin={isAdmin} hotel={hotel} live={live} busy={busy} run={run} priceOf={priceOf} />

      <Card style={card}>
        <h2 className="ui-h" style={{fontWeight:700,marginBottom:4}}>{tf("Saisonpause")}</h2>
        <div style={{fontSize:13,color:INK_MUTED,marginBottom:10}}>{tf("Für Saisonhotels: In den markierten Monaten wird nichts abgebucht. Alle Daten bleiben lesbar, Änderungen sind in dieser Zeit gesperrt. Gilt für Monatsabos.")}</div>
        {billing.paused && <div style={{fontSize:13,color:WARN_TEXT,marginBottom:8}}>{tf("Saisonpause aktiv – Ouverture ist im Nur-Lesen-Modus.")}</div>}
        <div role="group" aria-label={tf("Schließmonate")} style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:10}}>
          {Array.from({length:12},(_,i)=>i+1).map(m=>{ const on = months.includes(m); return (
            <button key={m} type="button" aria-pressed={on} disabled={!isAdmin} onClick={()=>setMonths(on ? months.filter(x=>x!==m) : [...months, m].sort((a,b)=>a-b))}
              style={{minWidth:52,minHeight:40,border:`1px solid ${on?INK:BORDER}`,background:on?INK:"#fff",color:on?"#fff":INK,borderRadius:8,fontSize:13,cursor:isAdmin?"pointer":"default"}} data-no-i18n="">{MONTHS_SHORT(m-1)}</button>
          ); })}
        </div>
        {isAdmin && <button className="btn-primary" disabled={!!busy || months.length>11} onClick={()=>run("season", ()=>api("/api/organizations/"+orgId+"/billing/season","PUT",{months}), tf("Saisonpause gespeichert."))}>{busy==="season" ? tf("Speichert…") : tf("Schließmonate speichern")}</button>}
      </Card>

      <Card style={card}>
        <h2 className="ui-h" style={{fontWeight:700,marginBottom:4}}>{tf("Vorlagen-Pakete")}</h2>
        <div style={{fontSize:13,color:INK_MUTED,marginBottom:10}}>{tf("Fertige Aufgaben und Checklisten für besondere Vorhaben – einmal kaufen, in jedes Hotel der Organisation übernehmen.")}</div>
        {packs===null ? <div style={{fontSize:13,color:INK_MUTED}}>…</div> : (
          <div className="stack" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(220px, 1fr))",gap:12}}>
            {packs.map(p=>(
              <div key={p.key} style={{border:`1px solid ${BORDER}`,borderRadius:8,padding:14,display:"flex",flexDirection:"column"}}>
                <div style={{fontWeight:700}} data-no-i18n="">{p.title}</div>
                <div style={{fontSize:12.5,color:INK_MUTED,margin:"4px 0 8px",flex:1}} data-no-i18n="">{p.description}</div>
                <div style={{fontSize:12.5,marginBottom:10}}>{tf("{0} Aufgaben, {1} Checklisten", p.tasks, p.checklists)}</div>
                {p.purchased
                  ? <button className="btn-primary" disabled={!!busy || !hotel} onClick={()=>run("apply-"+p.key, ()=>api("/api/hotels/"+hotel.id+"/template-packs/"+p.key+"/apply","POST",{}).then(r=>({applied:r})), tf("Übernommen. Die Aufgaben stehen unter „Aufgaben“, die Checklisten unter „Checklisten“."))}>{tf("In dieses Hotel übernehmen")}</button>
                  : isAdmin && billing.stripe_enabled && <button style={{background:"none",border:`1px solid ${BORDER}`,borderRadius:8,padding:"8px 14px",fontSize:13.5,cursor:"pointer"}} disabled={!!busy} onClick={()=>run("buy-"+p.key, ()=>api("/api/organizations/"+orgId+"/template-packs/"+p.key+"/checkout","POST",{}), "")}>{tf("Kaufen für {0}", fmtPrice(p.priceEur,"EUR"))}</button>}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

/* -------------------------------- Dienstplan --------------------------------
   Wochenplan je Abteilung. Planen dürfen Admins und die Abteilungsleitung;
   Mitarbeitende sehen den Plan ihrer Abteilung und stellen Anträge. */
const SHIFT_KINDS = ["Früh","Spät","Nacht","Zwischen","Frei","Urlaub","Krank"];
const WORK_KINDS = ["Früh","Spät","Nacht","Zwischen"];
const SHIFT_TIMES = {"Früh":["06:00","14:30"],"Spät":["14:00","22:30"],"Nacht":["22:00","06:30"],"Zwischen":["10:00","18:30"]};
const SHIFT_STYLE = {
  "Früh":{bg:"#EEF2FF",fg:"#1E40AF"}, "Spät":{bg:"#F5E1D0",fg:"#8A4B1E"}, "Nacht":{bg:"#DCE1EA",fg:"#0F172A"},
  "Zwischen":{bg:"#D1FAE5",fg:"#047857"}, "Frei":{bg:"#F4F6F9",fg:"#475569"}, "Urlaub":{bg:"#E6EEF7",fg:"#2F5D8A"}, "Krank":{bg:"#FEE2E2",fg:"#B91C1C"},
};
const REQUEST_STATUS_STYLE = {"Offen":{color:WARN_TEXT,bg:WARN_SOFT}, "Genehmigt":{color:GOOD_TEXT,bg:GOOD_SOFT}, "Abgelehnt":{color:BAD,bg:BAD_SOFT}, "Zurückgezogen":{color:INK_MUTED,bg:PAPER}};


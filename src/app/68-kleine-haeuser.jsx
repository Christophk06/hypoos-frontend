/* -------------------------------- Paket 071: Tarife für kleine Häuser --------------------------------
   „Pension“ (fester Monatspreis) und „Provision“ (keine Grundgebühr, 3 % je Online-Zimmerbuchung).
   Beide zeigen nur die Bereiche, die ein kleines Haus braucht (SMALL_PLAN_TABS). */
const SMALL_PLANS = ["pension", "provision"];
const SMALL_PLAN_MAX_ROOMS = 20;
// Bereiche in den kleinen Tarifen (alles andere blendet das Menü aus)
const SMALL_PLAN_TABS = ["dashboard","mine","rooms","tickets","logbook","checklists","pmsplan","reservations","roomcats","cockpit","journey","frontdesk","arrivals",
  "guestchat","guestprofiles","vouchers","invoices","letters","tourismtax","reviews","feedback","lostfound","team","docs","help","account","billing","wishes","integrations","chat"];
let SMALL_PLAN_ACTIVE = false; // setzt die App, sobald das Abo geladen ist
const smallPlanFilter = (list) => SMALL_PLAN_ACTIVE ? list.filter(n=>SMALL_PLAN_TABS.includes(n.key)) : list;

function SmallPlans({billing, cur, period, hotel, isAdmin, paid, busy, go, api, orgId, onReload}){
  const [msg,setMsg] = useState(null); const [working,setWorking] = useState(false);
  const pension = (billing.plans||[]).find(p=>p.key==="pension");
  if(!pension) return null; // Server ohne Paket 071
  const rooms = Number(hotel && hotel.rooms) || 0;
  const current = SMALL_PLANS.includes(billing.plan) && billing.active ? billing.plan : null;
  if(!current && rooms > SMALL_PLAN_MAX_ROOMS) return null; // nur für kleine Häuser anbieten
  const provision = async (on) => {
    if(!on && !window.confirm(tf("Provisions-Tarif beenden? Danach ist Ouverture nur noch lesbar, bis du einen anderen Tarif wählst."))) return;
    setWorking(true); setMsg(null);
    try { await api("/api/organizations/"+orgId+"/billing/provision", on ? "POST" : "DELETE", on ? {} : undefined); setMsg({ok:true, text: on ? tf("Der Provisions-Tarif ist aktiv.") : tf("Der Provisions-Tarif ist beendet.")}); onReload && onReload(); }
    catch(e){ setMsg({ok:false, text:e.message}); }
    setWorking(false);
  };
  const outline = {background:"none",border:`1px solid ${BORDER}`,borderRadius:8,padding:"9px 14px",fontSize:13.5,cursor:"pointer"};
  return (
    <div style={{marginTop:28}}>
      <div style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:20,fontWeight:600,margin:"0 0 2px"}}>{tf("Kleine Häuser")}</div>
      <div style={{fontSize:13,color:INK_MUTED,marginBottom:12}}>{tf("Für Pensionen, Ferienwohnungen und kleine Hotels bis {0} Zimmer: Online-Zimmerbuchung, Reservierungen, Gästerechnung, Gutscheine, Meldungen und Checklisten – ohne Dienstplan und Eröffnungsplanung.", SMALL_PLAN_MAX_ROOMS)}</div>
      <div className="stack" style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
        <Card style={{borderColor:current==="pension"?BRASS:BORDER}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",gap:8}}>
            <h2 className="ui-h" style={{fontWeight:700}}>{tf("Pension")}</h2>
            {current==="pension" && <Pill color={BRASS_TEXT} bg={BRASS_SOFT}>{tf("Aktuell")}</Pill>}
          </div>
          <div style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:26,fontWeight:700,margin:"6px 0 2px"}} data-no-i18n="">{planPrice(pension, cur, period)}</div>
          <div style={{fontSize:12.5,color:INK_MUTED,marginBottom:10}}>{period==="year" ? tf("pro Jahr zzgl. USt. (2 Monate gratis)") : tf("pro Monat zzgl. USt., monatlich kündbar")}</div>
          <div style={{fontSize:13,marginBottom:12}}>{tf("Fester Preis, keine Provision auf Buchungen.")}</div>
          {isAdmin && billing.stripe_enabled && !current && (paid
            ? <button style={outline} disabled={!!busy} onClick={()=>go("portal", null, "portal")}>{tf("Über „Abo verwalten“ wechseln")}</button>
            : <button className="btn-primary" disabled={!!busy || !rooms} onClick={()=>go("checkout", {plan:"pension", currency:cur, interval:period}, "pension")}>{busy==="pension" ? tf("Öffnet Bezahlseite…") : tf("Pension wählen")}</button>)}
        </Card>
        <Card style={{borderColor:current==="provision"?BRASS:BORDER}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",gap:8}}>
            <h2 className="ui-h" style={{fontWeight:700}}>{tf("Provision")}</h2>
            {current==="provision" && <Pill color={BRASS_TEXT} bg={BRASS_SOFT}>{tf("Aktuell")}</Pill>}
          </div>
          <div style={{fontFamily:"'Space Grotesk', sans-serif",fontSize:26,fontWeight:700,margin:"6px 0 2px"}} data-no-i18n="">0 €</div>
          <div style={{fontSize:12.5,color:INK_MUTED,marginBottom:10}}>{tf("Grundgebühr – dafür 3 % je Online-Zimmerbuchung")}</div>
          <div style={{fontSize:13,marginBottom:12}}>{tf("Die Provision zieht Stripe automatisch von der Online-Anzahlung ab (mindestens 10 % Anzahlung). Buchungen an der Rezeption, per Telefon oder über Buchungsportale sind frei. Voraussetzung: das Stripe-Konto des Hotels ist verbunden.")}</div>
          {isAdmin && (current==="provision"
            ? <button style={outline} disabled={working} onClick={()=>provision(false)}>{tf("Provisions-Tarif beenden")}</button>
            : !billing.has_subscription && <button className="btn-primary" disabled={working || !rooms} onClick={()=>provision(true)}>{working ? "…" : tf("Provisions-Tarif freischalten")}</button>)}
        </Card>
      </div>
      {!rooms && <div style={{fontSize:12.5,color:INK_MUTED,marginTop:8}}>{tf("Trag unter „Hotel bearbeiten“ die Zimmerzahl ein – danach richtet sich der Preis.")}</div>}
      {msg && <div role="status" style={{color:msg.ok?GOOD:BAD,fontSize:13.5,marginTop:10}}>{msg.text}</div>}
    </div>
  );
}

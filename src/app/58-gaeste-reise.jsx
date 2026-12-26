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
    </div>
  );
}

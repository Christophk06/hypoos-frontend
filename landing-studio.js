/* Ouverture – Website: Hotel-Studio (Baukasten, Bereiche, 24 Stunden, Zimmer-Schnitt, Eröffnungs-Check).
   3D-Modell aus hotel-3d.js. Ohne WebGL funktioniert die Bedienung rechts weiter (Tarif, Check, PDF).
   Anfrage aus dem Check geht über /api/public/contact an das Ouverture-Team; das PDF entsteht im Browser. */
import { createHotel, seasonNow, ROOM_STATUS } from './hotel-3d.js?v=20261227f';

const root = document.getElementById('studio');
const fmt = (s, ...a) => (typeof window.tf === 'function' ? window.tf(s, ...a) : s.replace(/\{(\d)\}/g, (_, i) => a[i]));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LOCALE = typeof window.UI_LOCALE === 'string' ? window.UI_LOCALE : 'de-DE';
const API = 'https://hpoos-backend-1.onrender.com/api/public/contact';

if (root) init();

function init() {
  const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stage = $('.studio-stage'), canvas = $('.studio-stage canvas');
  const tip = $('.studio-tip'), caption = $('.studio-caption');
  const state = { mode: 'bau', rooms: 120, setting: 'park', season: '', hour: 19.4, hourGoal: 19.4, playing: false, cut: 0, area: null, score: null, room: null };
  let h = null, ac = null, soundOn = false, noiseGain = null, visible = false, started = false;

  // ---------- Reiter ----------
  const tabs = $$('[role="tab"]');
  function selectTab(tab, focus) {
    tabs.forEach(t => { const on = t === tab; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; document.getElementById(t.getAttribute('aria-controls')).hidden = !on; });
    if (focus) tab.focus();
    setMode(tab.dataset.mode);
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => selectTab(t));
    t.addEventListener('keydown', e => {
      const k = { ArrowRight: 1, ArrowLeft: -1, Home: -99, End: 99 }[e.key]; if (!k) return;
      e.preventDefault(); const n = k === -99 ? 0 : k === 99 ? tabs.length - 1 : (i + k + tabs.length) % tabs.length; selectTab(tabs[n], true);
    });
  });
  root.dataset.mode = 'bau';

  // ---------- Kamera ----------
  const cam = { az: .55, el: .2, dist: 50, tx: 0, ty: 5, tz: 2 }, goal = { ...cam };
  function fitDist() {
    if (!h) return 50;
    const i = h.info; let d = Math.max(i.W * 1.15, i.H * 1.9, 22) + 14;
    if (h.camera.aspect < 1) d *= 1.05;
    return d;
  }
  const AREA_VIEW = { rezeption: .12, restaurant: .55, spa: -.5, housekeeping: .25, buero: Math.PI * .82 };
  function aimCamera() {
    if (!h) return;
    const i = h.info, d = fitDist();
    const set = (az, el, dist, tx, ty, tz) => Object.assign(goal, { az, el, dist, tx, ty, tz });
    if (state.mode === 'bereiche' && state.area) {
      const p = h.areas[state.area]; set(AREA_VIEW[state.area], .14, Math.min(d * .5, 22), p.x, p.y, p.z);
    } else if (state.mode === 'bereiche') set(.3, .16, d * .95, 0, i.H * .35, 3);
    else if (state.mode === 'zimmer') set(.3, .2, d * .74, 0, i.H * .55, i.D / 2);
    else if (state.mode === 'tag') set(.7, .18, d * 1.05, 0, i.H * .42, 2);
    else set(.55, .2, d, 0, i.H * .42, 2);
    // Kürzester Weg beim Drehen
    while (goal.az - cam.az > Math.PI) goal.az -= Math.PI * 2;
    while (goal.az - cam.az < -Math.PI) goal.az += Math.PI * 2;
  }

  function setMode(mode) {
    state.mode = mode; root.dataset.mode = mode;
    if (mode !== 'tag') setPlaying(false);
    state.hourGoal = { bau: 19.4, bereiche: 20.6, zimmer: 21.5, check: 22.5, tag: state.hour }[mode];
    if (mode === 'tag') { state.hourGoal = Number($('#st-hour').value); dayIdx = -1; showHour(state.hourGoal); }
    tip.hidden = true; if (h) h.highlightRoom(null);
    aimCamera(); chime(660);
  }

  // ---------- Baukasten und Tarif ----------
  const roomsIn = $('#st-rooms'), roomsOut = $('#st-rooms-out');
  const planOf = n => n <= 40 ? 'betrieb_s' : n <= 120 ? 'betrieb_m' : 'betrieb_l';
  const PLAN_NAME = { betrieb_s: 'Betrieb S', betrieb_m: 'Betrieb M', betrieb_l: 'Betrieb L' };
  const priceText = key => { const el = document.querySelector(`.price[data-plan="${key}"]`); return el ? el.textContent.trim() : ''; };
  const daysUntil = v => { if (!v) return null; const d = new Date(v + 'T12:00:00'); if (isNaN(d)) return null; return Math.ceil((d - new Date()) / 864e5); };
  function updatePlan() {
    const n = state.rooms, key = planOf(n);
    roomsOut.textContent = n.toLocaleString(LOCALE);
    $('#st-plan-name').textContent = PLAN_NAME[key];
    $('#st-plan-price').textContent = priceText(key);
    $$('[data-plan-price]').forEach(el => { el.textContent = priceText(el.dataset.planPrice); });
    const days = daysUntil($('#st-date').value), cd = $('#st-countdown'), op = $('#st-plan-open');
    cd.hidden = days == null; op.hidden = !(days > 0);
    if (days != null) cd.textContent = days > 0 ? fmt('Noch {0} Tage bis zur Eröffnung', days.toLocaleString(LOCALE)) : days === 0 ? fmt('Heute ist Eröffnung!') : fmt('Ihr Haus ist bereits eröffnet – Ouverture begleitet den Betrieb.');
  }
  let rebuildTimer = 0;
  function rebuild() {
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(() => {
      if (!h) return;
      h.build({ rooms: state.rooms, setting: state.setting, season: state.season || seasonNow() });
      state.room = null; updateLegend(); aimCamera();
    }, 140);
  }
  roomsIn.addEventListener('input', () => { state.rooms = Number(roomsIn.value); updatePlan(); rebuild(); });
  $$('input[name="st-setting"]').forEach(r => r.addEventListener('change', () => { state.setting = r.value; rebuild(); chime(520); }));
  $('#st-season').addEventListener('change', e => { state.season = e.target.value; rebuild(); });
  $('#st-date').addEventListener('change', updatePlan);
  const cur = document.getElementById('price-currency'); if (cur) cur.addEventListener('change', () => setTimeout(updatePlan, 50));
  updatePlan(); setTimeout(updatePlan, 1500);

  // ---------- Bereiche ----------
  const spotBtns = $$('.studio-spots button'), listBtns = $$('.st-area-list button');
  function setArea(key) {
    state.area = key;
    [...spotBtns, ...listBtns].forEach(b => b.setAttribute('aria-pressed', b.dataset.area === key));
    $$('.st-area').forEach(el => { el.hidden = el.dataset.area !== key; });
    $('.st-area-intro').hidden = !!key;
    aimCamera(); chime(880);
  }
  [...spotBtns, ...listBtns].forEach(b => b.addEventListener('click', e => {
    e.stopPropagation(); setArea(b.dataset.area);
    if (b.closest('.studio-spots') && innerWidth < 960) $('#st-bereiche').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
  }));

  // ---------- 24 Stunden ----------
  const hourIn = $('#st-hour'), hourOut = $('#st-hour-out'), playBtn = $('#st-play'), dayItems = $$('.st-day li');
  const hhmm = v => { const H = Math.floor(v) % 24, Mi = Math.floor((v % 1) * 60); return String(H).padStart(2, '0') + ':' + String(Mi).padStart(2, '0'); };
  let dayIdx = -1;
  function showHour(v) {
    hourOut.textContent = hhmm(v); hourIn.value = v.toFixed(1);
    let idx = -1; dayItems.forEach((li, i) => { if (Number(li.dataset.hour) <= v) idx = i; });
    if (idx < 0) idx = dayItems.length - 1;
    if (idx !== dayIdx) {
      dayIdx = idx; dayItems.forEach((li, i) => li.classList.toggle('now', i === idx));
      caption.textContent = dayItems[idx].textContent.replace(/^(\d\d:\d\d)/, '$1 · ');
      caption.classList.add('show'); chime(990, .04);
    }
  }
  function setPlaying(on) {
    state.playing = on && !reduce ? true : false;
    playBtn.classList.toggle('playing', state.playing);
    playBtn.setAttribute('aria-pressed', state.playing);
  }
  playBtn.addEventListener('click', () => {
    if (reduce) { const v = (Number(hourIn.value) + 2) % 24; state.hour = state.hourGoal = v; showHour(v); return; }
    setPlaying(!state.playing);
  });
  hourIn.addEventListener('input', () => { setPlaying(false); state.hourGoal = state.hour = Number(hourIn.value); showHour(state.hour); });
  showHour(Number(hourIn.value));

  // ---------- Zimmer ----------
  const ROOM_NOTE = {
    frei: () => fmt('Bereit für die nächste Anreise'),
    belegt: r => fmt('Abreise in {0} Tagen', (r.number % 4) + 1),
    abreise: () => fmt('Housekeeping ist im Zimmer'),
    anreise: () => fmt('Anreise ab 15:00 · Meldeschein vorbereitet'),
    wartung: () => fmt('Technik-Meldung offen'),
  };
  $$('.st-legend li').forEach(li => { li.querySelector('i').style.background = ROOM_STATUS[li.dataset.status].color; });
  function updateLegend() {
    if (!h) return;
    const n = {}; h.rooms.forEach(r => { n[r.status] = (n[r.status] || 0) + 1; });
    $$('.st-legend li').forEach(li => { li.querySelector('b').textContent = (n[li.dataset.status] || 0).toLocaleString(LOCALE); });
    $('#st-room').textContent = '';
  }
  const roomHtml = r => `<b>${esc(fmt('Zimmer {0}', r.number))}</b> ${esc(fmt(ROOM_STATUS[r.status].label))}<br>${esc(ROOM_NOTE[r.status](r))}`;

  // ---------- Eröffnungs-Check ----------
  const checkForm = $('#st-check-form'), result = $('#st-check-result');
  let answers = null;
  function nextSteps(a) {
    const s = [];
    if (a.plan < 1) s.push(fmt('Einen gemeinsamen Zeitplan aller Gewerke und Abteilungen anlegen – mit Abhängigkeiten statt Einzellisten.'));
    if (a.team < 1) s.push(fmt('Kernteam festlegen: Direktion und Abteilungsleitungen mit klaren Verantwortungen.'));
    if (a.sys < 1) s.push(fmt('PMS, Kasse und IT beauftragen – Schnittstellen und Schulungen brauchen Vorlauf.'));
    if (a.days != null && a.days < 90) s.push(fmt('Abnahmen, Mängellisten und Probebetrieb jetzt terminieren.'));
    else if (a.days != null && a.days < 270) s.push(fmt('Recruiting und Schulungsplan starten, Dienstpläne vorbereiten.'));
    else s.push(fmt('Budget und Meilensteine festlegen und regelmäßig an die Eigentümer berichten.'));
    s.push(fmt('Bereitschaft je Abteilung laufend messen, damit Engpässe früh auffallen.'));
    return s.slice(0, 4);
  }
  checkForm.addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(checkForm);
    const a = { date: f.get('date'), rooms: Math.max(5, Math.min(2000, Number(f.get('rooms')) || 120)), team: Number(f.get('team')), plan: Number(f.get('plan')), sys: Number(f.get('sys')) };
    a.days = daysUntil(a.date);
    a.score = Math.max(5, Math.round(100 * (.35 * a.team + .35 * a.plan + .3 * a.sys)));
    a.steps = nextSteps(a); answers = a;
    checkForm.hidden = true; result.hidden = false;
    $('#st-check-days').textContent = a.days == null ? '' : a.days > 0 ? fmt('Noch {0} Tage bis zur Eröffnung', a.days.toLocaleString(LOCALE)) : fmt('Ihr Haus ist bereits eröffnet – Ouverture begleitet den Betrieb.');
    $('#st-steps').innerHTML = a.steps.map(s => `<li>${esc(s)}</li>`).join('');
    // Haus an die Zimmerzahl anpassen (bis 300 im Modell) und Wert hochzählen
    state.rooms = Math.min(300, Math.max(20, Math.round(a.rooms / 5) * 5)); roomsIn.value = state.rooms; updatePlan(); rebuild();
    const out = $('#st-score'); state.score = 0;
    const t0 = performance.now(), dur = reduce ? 0 : 1600;
    (function tick(t) {
      const k = dur ? Math.min(1, (t - t0) / dur) : 1, v = a.score * (1 - Math.pow(1 - k, 3));
      state.score = v; out.textContent = Math.round(v).toLocaleString(LOCALE) + ' %';
      if (k < 1) requestAnimationFrame(tick); else chime(1175);
    })(t0);
    result.querySelector('h4').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
  });
  $('#st-again').addEventListener('click', () => { checkForm.hidden = false; result.hidden = true; state.score = null; checkForm.querySelector('input').focus(); });

  const lead = $('#st-lead'), leadMsg = $('#st-lead-msg');
  lead.addEventListener('submit', async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(lead));
    if (!f.name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) { leadMsg.style.color = '#A23B32'; leadMsg.textContent = fmt('Bitte Name und eine gültige E-Mail-Adresse angeben.'); return; }
    const btn = lead.querySelector('button'); btn.disabled = true;
    leadMsg.style.color = ''; leadMsg.textContent = fmt('Fahrplan wird erstellt …');
    const a = answers, yes = v => v >= 1 ? 'Ja' : v > 0 ? 'Teilweise' : 'Nein';
    const message = `Eröffnungs-Check (Website)\nEröffnung: ${a.date}\nZimmer: ${a.rooms}\nKernteam: ${yes(a.team)}\nGemeinsamer Zeitplan: ${a.plan >= 1 ? 'Ja' : a.plan > 0 ? 'Verteilt in Tabellen' : 'Nein'}\nPMS/Kasse/IT: ${yes(a.sys)}\nStand: ${a.score} %`;
    let sent = false;
    try {
      const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept-Language': window.UI_LANG || 'de' }, body: JSON.stringify({ name: f.name, email: f.email, hotel: f.hotel, topic: 'Eröffnungs-Check', message, website: f.website }) });
      sent = r.ok;
    } catch (er) { sent = false; }
    try { await makePdf(a, f); leadMsg.style.color = '#3F7A5C'; leadMsg.textContent = sent ? fmt('Danke! Ihr Fahrplan wurde heruntergeladen – wir melden uns bei Ihnen.') : fmt('Ihr Fahrplan wurde heruntergeladen. Ihre Anfrage konnte gerade nicht gesendet werden – schreiben Sie uns gern über das Kontaktformular.'); }
    catch (er) { leadMsg.style.color = '#A23B32'; leadMsg.textContent = fmt('Das PDF konnte nicht erstellt werden.'); }
    btn.disabled = false;
  });

  // ---------- Klang (aus, bis man ihn einschaltet) ----------
  const soundBtn = $('.studio-sound');
  function chime(freq, vol = .06) {
    if (!soundOn || !ac) return;
    const t = ac.currentTime;
    [1, 1.5].forEach((m, i) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = freq * m;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol / (i + 1), t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + 1.4);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 1.5);
    });
  }
  function ambience(on) {
    if (!ac) return;
    if (!noiseGain) {
      const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
      noiseGain = ac.createGain(); noiseGain.gain.value = 0;
      src.connect(lp).connect(noiseGain).connect(ac.destination); src.start();
    }
    noiseGain.gain.setTargetAtTime(on ? .018 : 0, ac.currentTime, .4);
  }
  soundBtn.addEventListener('click', () => {
    soundOn = !soundOn; soundBtn.setAttribute('aria-pressed', soundOn);
    if (soundOn && !ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (er) { soundOn = false; soundBtn.setAttribute('aria-pressed', false); return; } }
    if (ac && ac.state === 'suspended') ac.resume();
    ambience(soundOn && visible); chime(784);
  });

  // ---------- 3D erst starten, wenn das Studio in die Nähe kommt ----------
  new IntersectionObserver(([en]) => {
    visible = en.isIntersecting;
    if (visible && !started) start3d();
    if (visible && h) loop();
    if (soundOn) ambience(visible);
  }, { rootMargin: '200px 0px' }).observe(stage);

  function start3d() {
    started = true;
    try {
      h = createHotel(canvas, { low: innerWidth < 760 || (navigator.hardwareConcurrency || 8) <= 4, reduce });
      h.build({ rooms: state.rooms, setting: state.setting, season: seasonNow() });
    } catch (er) { h = null; root.classList.add('no3d'); return; }
    resize(); updateLegend(); aimCamera(); Object.assign(cam, goal);
    new ResizeObserver(() => { resize(); aimCamera(); }).observe(stage);
    bindPointer();
  }
  function resize() { if (h) { h.resize(stage.clientWidth, stage.clientHeight); h.camera.fov = h.camera.aspect < 1 ? 48 : 36; h.camera.updateProjectionMatrix(); } }

  function bindPointer() {
    let down = null, moved = 0;
    const ndc = e => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1, e.clientX - r.left, e.clientY - r.top]; };
    stage.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      down = { x: e.clientX, y: e.clientY, type: e.pointerType }; moved = 0;
      if (e.pointerType === 'mouse') stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove', e => {
      if (down) {
        const dx = e.clientX - down.x, dy = e.clientY - down.y; moved += Math.abs(dx) + Math.abs(dy);
        if (moved > 4) { stage.classList.add('dragging'); goal.az -= dx * .006; if (down.type === 'mouse') goal.el = Math.min(.6, Math.max(.04, goal.el + dy * .004)); }
        down.x = e.clientX; down.y = e.clientY; return;
      }
      if (state.mode === 'zimmer' && e.pointerType === 'mouse') hoverRoom(...ndc(e));
    });
    const up = e => {
      if (down && moved <= 4 && state.mode === 'zimmer') { const r = hoverRoom(...ndc(e)); if (r) { state.room = r; $('#st-room').innerHTML = roomHtml(r); chime(880); } }
      down = null; stage.classList.remove('dragging');
    };
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', () => { down = null; stage.classList.remove('dragging'); });
    stage.addEventListener('pointerleave', () => { if (state.mode === 'zimmer') { tip.hidden = true; h.highlightRoom(state.room); } });
  }
  function hoverRoom(x, y, px, py) {
    const r = h.pickRoom(x, y);
    if (!r) { tip.hidden = true; h.highlightRoom(state.room); return null; }
    tip.innerHTML = roomHtml(r); tip.style.left = px + 'px'; tip.style.top = py + 'px'; tip.hidden = false;
    h.highlightRoom(r); return r;
  }

  let running = false, last = performance.now();
  const t0 = performance.now();
  function loop() {
    if (running) return; running = true;
    const step = now => {
      if (!visible || !h) { running = false; return; }
      requestAnimationFrame(step);
      const dt = Math.min(.1, (now - last) / 1000); last = now;
      const t = (now - t0) / 1000;
      // Tageszeit
      if (state.mode === 'tag' && state.playing) { state.hourGoal = (state.hourGoal + dt * 24 / 40) % 24; state.hour = state.hourGoal; showHour(state.hour); }
      else state.hour += (state.hourGoal - state.hour) * (reduce ? 1 : .05);
      // Kamera: weich nachführen, langsam drehen, solange niemand zieht
      if (!reduce && !stage.classList.contains('dragging') && ['bau', 'tag', 'check'].includes(state.mode)) goal.az += dt * .05;
      const k = reduce ? 1 : .06;
      for (const key of ['az', 'el', 'dist', 'tx', 'ty', 'tz']) cam[key] += (goal[key] - cam[key]) * k;
      const c = h.camera;
      c.position.set(cam.tx + Math.sin(cam.az) * Math.cos(cam.el) * cam.dist, cam.ty + Math.sin(cam.el) * cam.dist, cam.tz + Math.cos(cam.az) * Math.cos(cam.el) * cam.dist);
      c.lookAt(cam.tx, cam.ty, cam.tz);
      // Schnitt
      state.cut += ((state.mode === 'zimmer' ? 1 : 0) - state.cut) * (reduce ? 1 : .05);
      const lit = state.mode === 'check' ? (state.score == null ? .06 : .03 + state.score / 100 * .9) : null;
      h.update({ t, hour: state.hour, cut: state.cut, lit });
      h.render();
      // Bereiche: Schaltflächen an die Stelle im Bild setzen
      if (state.mode === 'bereiche') {
        const w = stage.clientWidth, hh = stage.clientHeight;
        spotBtns.forEach(b => {
          const p = h.toScreen(h.areas[b.dataset.area], w, hh), off = p.behind || p.x < 20 || p.x > w - 20 || p.y < 20 || p.y > hh - 20;
          b.style.visibility = off ? 'hidden' : 'visible';
          b.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%)`;
        });
      }
    };
    last = performance.now(); requestAnimationFrame(step);
  }
}

// ---------- PDF: persönlicher Pre-Opening-Fahrplan ----------
let pdfLib = null;
function loadPdfLib() {
  if (window.html2pdf) return Promise.resolve();
  if (!pdfLib) pdfLib = new Promise((ok, fail) => { const s = document.createElement('script'); s.src = 'vendor/html2pdf-0.10.1.bundle.min.js'; s.onload = ok; s.onerror = fail; document.head.appendChild(s); });
  return pdfLib;
}
async function makePdf(a, f) {
  await loadPdfLib();
  const df = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' });
  const open = a.date ? new Date(a.date + 'T12:00:00') : null, today = new Date();
  const at = m => { const d = new Date(open); d.setMonth(d.getMonth() + m); return d; };
  const phases = [
    [-12, fmt('Projektstart'), fmt('Projektstruktur, Budget und Zeitplan mit allen Gewerken; Verantwortliche je Bereich.')],
    [-9, fmt('Kernteam und Systeme'), fmt('Direktion und Abteilungsleitungen an Bord; PMS, Kasse und IT beauftragt.')],
    [-6, fmt('Aufbau'), fmt('Recruiting, Lieferanten, Betriebsabläufe und Standards.')],
    [-3, fmt('Vorbereitung'), fmt('Schulungen, Systemtests, Vertrieb und Marketing, behördliche Genehmigungen.')],
    [-1, fmt('Endspurt'), fmt('Abnahmen, Mängellisten, Probebetrieb, Dienstpläne für die ersten Wochen.')],
    [0, fmt('Eröffnung'), fmt('Übergabe in den Betrieb: Übergabebuch, Checklisten, Tagesbericht.')],
  ];
  const site = (document.querySelector('link[rel="canonical"]') || {}).href || location.href;
  const rows = phases.map(([m, title, text]) => {
    const d = open ? at(m) : null, past = d && d < today;
    return `<tr><td style="padding:10px 12px 10px 0;vertical-align:top;white-space:nowrap;color:#7E6230;font-weight:600">${d ? esc(df.format(d)) : ''}</td>
      <td style="padding:10px 0;vertical-align:top"><div style="font-weight:600">${esc(title)}</div><div style="color:#4B5563;font-size:13px">${esc(text)}</div>
      ${past ? `<div style="color:#94661F;font-size:12px;margin-top:2px">${esc(fmt('Liegt bereits zurück – Stand prüfen'))}</div>` : ''}</td></tr>`;
  }).join('');
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:-10000px;top:0;width:760px;background:#fff';
  el.innerHTML = `<div style="padding:44px 48px;font-family:Inter,Arial,sans-serif;color:#1C2430;font-size:14px;line-height:1.55">
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #C9A66B;padding-bottom:12px">
      <div style="font-family:Fraunces,Georgia,serif;font-size:26px">Ouverture</div>
      <div style="font-size:12px;color:#5B6270">${esc(fmt('Erstellt am {0}', df.format(today)))}</div></div>
    <h1 style="font-family:Fraunces,Georgia,serif;font-weight:500;font-size:30px;margin:26px 0 4px">${esc(fmt('Ihr Pre-Opening-Fahrplan'))}</h1>
    <div style="color:#4B5563">${esc(f.hotel || f.name)}${open ? ' · ' + esc(fmt('Eröffnung {0}', df.format(open))) : ''} · ${esc(fmt('{0} Zimmer', a.rooms.toLocaleString(LOCALE)))}</div>
    <div style="display:flex;gap:24px;align-items:center;background:#F6F4EF;border-radius:8px;padding:16px 20px;margin:22px 0">
      <div style="font-family:Fraunces,Georgia,serif;font-size:42px;color:#7E6230;line-height:1">${a.score} %</div>
      <div><div style="font-weight:600">${esc(fmt('Stand nach Ihren Angaben'))}</div>
      <div style="color:#4B5563">${a.days == null ? '' : esc(a.days > 0 ? fmt('Noch {0} Tage bis zur Eröffnung', a.days.toLocaleString(LOCALE)) : fmt('Ihr Haus ist bereits eröffnet – Ouverture begleitet den Betrieb.'))}</div></div></div>
    <h2 style="font-family:Fraunces,Georgia,serif;font-weight:500;font-size:20px;margin:24px 0 6px">${esc(fmt('Meilensteine bis zur Eröffnung'))}</h2>
    <table style="border-collapse:collapse;width:100%">${rows}</table>
    <h2 style="font-family:Fraunces,Georgia,serif;font-weight:500;font-size:20px;margin:24px 0 6px">${esc(fmt('Ihre nächsten Schritte'))}</h2>
    <ol style="padding-left:20px;margin:0">${a.steps.map(s => `<li style="margin-bottom:6px">${esc(s)}</li>`).join('')}</ol>
    <p style="font-size:12px;color:#5B6270;margin-top:26px">${esc(fmt('Dieser Fahrplan ist eine allgemeine Orientierung auf Grundlage Ihrer Angaben und ersetzt keine projektbezogene Planung.'))}</p>
    <div style="border-top:1px solid #E4DFD3;margin-top:18px;padding-top:14px;font-size:13px">${esc(fmt('Mit Ouverture planen Sie Eröffnung und Betrieb an einem Ort – 14 Tage kostenlos testen:'))} <b>${esc(site.replace(/[?#].*$/, ''))}</b></div>
  </div>`;
  document.body.appendChild(el);
  try {
    await window.html2pdf().set({ margin: 0, filename: fmt('Ouverture-Fahrplan') + '.pdf', image: { type: 'jpeg', quality: .95 }, html2canvas: { scale: 2, backgroundColor: '#ffffff' }, jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' } }).from(el.firstElementChild).save();
  } finally { el.remove(); }
}

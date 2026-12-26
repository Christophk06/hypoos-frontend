/* Ouverture – Website: 3D-Rundgang im Kopfbereich (Hotelmodell aus hotel-3d.js).
   Beim Scrollen fährt die Kamera um das Haus, die Fenster gehen nach und nach an, zur Eröffnung leuchten
   Eingang, Schriftzug, Laternen und Brunnen (Rohbau → Pre-Opening → Team → Eröffnung → Betrieb).
   Ohne WebGL bleibt die gezeichnete Fassade (SVG) stehen; bei „Bewegung reduzieren“ steht die Kamera still. */
import { createHotel, seasonNow } from './hotel-3d.js?v=20261227f';

const tour = document.getElementById('tour');
const canvas = tour && tour.querySelector('canvas');

function start() {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = () => innerWidth < 760;
  const low = small() || (navigator.hardwareConcurrency || 8) <= 4;
  let hotel;
  try { hotel = createHotel(canvas, { low, reduce }); } catch (e) { return; }
  hotel.build({ rooms: 168, setting: 'park', season: seasonNow() });
  const camera = hotel.camera;

  // Kamerapfad: eine Station je Abschnitt. Am Handy steht das Haus mittig.
  const PATH_WIDE = [
    { pos: [-4, 9, 44], look: [-10, 7, 0] },
    { pos: [-27, 13, 30], look: [-3, 7, 0] },
    { pos: [-21, 6, 32], look: [3, 6, 0] },
    { pos: [8, 6, 37], look: [-1, 5, 3] },
    { pos: [25, 17, 38], look: [3, 6, 2] },
  ];
  const PATH_SMALL = [
    { pos: [0, 11, 56], look: [0, 5, 0] },
    { pos: [-29, 14, 40], look: [0, 6, 0] },
    { pos: [-23, 7, 42], look: [0, 5, 0] },
    { pos: [4, 6.5, 44], look: [0, 5, 3] },
    { pos: [27, 18, 44], look: [0, 6, 2] },
  ];
  let path = PATH_WIDE;
  const ease = t => t * t * (3 - 2 * t);
  const along = (key, t, out) => {
    const n = path.length - 1, s = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(s), k = ease(s - i);
    const A = path[i][key], B = path[i + 1][key];
    return out.set(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k);
  };

  const steps = [...tour.querySelectorAll('.tour-progress li')];
  const hint = tour.querySelector('.tour-hint');
  let target = 0, prog = 0, mx = 0, my = 0, visible = true;
  function measure() {
    const r = tour.getBoundingClientRect(), span = r.height - innerHeight;
    target = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
    if (hint) hint.style.opacity = r.top < -40 ? 0 : '';
  }
  addEventListener('scroll', measure, { passive: true });
  if (!reduce) addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; }, { passive: true });
  function resize() {
    hotel.resize(canvas.clientWidth, canvas.clientHeight);
    camera.fov = camera.aspect < .8 ? 50 : 35; camera.updateProjectionMatrix();
    path = small() ? PATH_SMALL : PATH_WIDE;
  }
  addEventListener('resize', () => { resize(); measure(); });

  const camPos = camera.position.clone(), look = camera.position.clone();
  const t0 = performance.now();
  function frame() {
    if (!visible) return;
    requestAnimationFrame(frame);
    const t = (performance.now() - t0) / 1000;
    prog += (target - prog) * (reduce ? 1 : .07);
    hotel.update({
      t, lit: Math.max(0, (prog - .12) / .7),
      open: Math.min(1, Math.max(0, (prog - .58) / .2)),
      dusk: Math.min(1, Math.max(0, (prog - .5) / .5)),
    });
    along('pos', reduce ? 0 : prog, camPos); along('look', reduce ? 0 : prog, look);
    if (!reduce) { camPos.x += mx * 3; camPos.y -= my * 1.5; }
    camera.position.copy(camPos); camera.lookAt(look);
    const idx = Math.round(prog * (steps.length - 1));
    steps.forEach((s, i) => s.classList.toggle('on', i <= idx));
    hotel.render();
  }
  new IntersectionObserver(([e]) => {
    const was = visible; visible = e.isIntersecting;
    if (visible && !was) { measure(); frame(); }
  }).observe(tour);

  resize(); measure(); prog = target;
  tour.classList.add('is-3d');
  frame();
}

if (tour && canvas) {
  try { start(); } catch (e) { console.error(e); tour.classList.remove('is-3d'); }
}

/* Ouverture – 3D-Grandhotel als wiederverwendbares Modul (Website-Rundgang, Hotel-Studio, Instagram-Video).
   Frei entworfen und keinem echten Haus nachgebildet; ganz aus Grundformen im Code, ohne fremde Modelle,
   Fotos oder Texturen. Three.js (MIT-Lizenz, siehe vendor/three-LICENSE.txt) selbst gehostet.

   const h = createHotel(canvas, { low, reduce });
   h.build({ rooms: 168, setting: 'park'|'stadt'|'berg'|'resort', season: 'winter'|'spring'|'summer'|'autumn' });
   h.update({ lit, open, dusk } | { hour, cut, t });  h.render();
   Zimmer im Schnitt: h.rooms, h.pickRoom(ndcX, ndcY). Bereiche: h.spots(). Maße: h.info. */
import * as THREE from './vendor/three-0.170.module.min.js';
import { RoomEnvironment } from './vendor/three-room-environment.js';

export const seasonNow = (d = new Date()) => { const m = d.getMonth(); return m === 11 || m <= 1 ? 'winter' : m <= 4 ? 'spring' : m <= 7 ? 'summer' : 'autumn'; };

/** Zimmerzahl → Geschosse und Fensterachsen (ungerade, damit der Mittelrisalit mittig sitzt). */
export function layoutFor(rooms) {
  rooms = Math.max(12, Math.min(400, Math.round(Number(rooms)) || 168));
  const floors = Math.max(4, Math.min(9, Math.round(3 + rooms / 45)));
  let cols = Math.ceil(rooms / (2 * (floors - 1)));
  if (cols % 2 === 0) cols++;
  return { rooms, floors, cols: Math.max(7, Math.min(25, cols)) };
}

export const ROOM_STATUS = {
  frei: { color: '#3f7a5c', label: 'Frei · gereinigt' },
  belegt: { color: '#3d5f93', label: 'Belegt' },
  abreise: { color: '#c08a2e', label: 'Abreise · Reinigung läuft' },
  anreise: { color: '#7b68a6', label: 'Anreise heute' },
  wartung: { color: '#a8433a', label: 'Wartung' },
};

const SKY = [ // Stunde → [oben, Horizont]
  [0, '#070a10', '#1a2433'], [5, '#070a10', '#1a2433'], [6.3, '#2b3550', '#d99a6a'], [8, '#4f82bf', '#bcd3e6'],
  [16.5, '#4f82bf', '#bcd3e6'], [18.6, '#232536', '#c07a50'], [20, '#0b0f18', '#1d2638'], [24, '#070a10', '#1a2433'],
].map(([h, a, b]) => [h, new THREE.Color(a), new THREE.Color(b)]);
const LIT_BY_HOUR = [[0, .14], [5, .1], [6.5, .5], [8.5, .3], [10, .06], [16, .08], [18, .45], [20, .85], [23, .6], [24, .14]];
const lerpTable = (tab, h) => { for (let i = 1; i < tab.length; i++) if (h <= tab[i][0]) { const k = (h - tab[i - 1][0]) / (tab[i][0] - tab[i - 1][0]); return [tab[i - 1], tab[i], k]; } return [tab[0], tab[0], 0]; };
export const dayness = h => Math.min(1, Math.max(0, Math.sin((h - 6) / 12 * Math.PI) * 1.6));

export function createHotel(canvas, opts = {}) {
  const low = !!opts.low, reduce = !!opts.reduce;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.record });
  renderer.setPixelRatio(opts.pixelRatio || Math.min(devicePixelRatio, low ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = !low;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const skyU = { top: { value: new THREE.Color('#070a10') }, bottom: { value: new THREE.Color('#1a2433') } };
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(220, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: skyU, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 p; void main(){ float h = clamp(normalize(p).y*1.6+.2,0.,1.); gl_FragColor = vec4(mix(bottom,top,h),1.); }'
  })));
  scene.fog = new THREE.Fog('#0d121a', 50, 140);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 500);

  // Licht (bleibt beim Umbauen erhalten)
  const hemi = new THREE.HemisphereLight('#5b6c88', '#0d121a', .5); scene.add(hemi);
  const moon = new THREE.DirectionalLight('#9fb4d9', .8); moon.position.set(-22, 32, 24);
  moon.castShadow = !low; moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 140 });
  scene.add(moon);
  const sun = new THREE.DirectionalLight('#ffd7a8', 0); sun.position.set(25, 18, 15);
  sun.castShadow = !low; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 160 });
  scene.add(sun);
  const spots = [-1, 1].map(() => { const s = new THREE.SpotLight('#ffd3a0', 0, 36, .55, .8, 1.4); scene.add(s, s.target); return s; });

  // Gemeinsame Materialien
  const M = (o, Cls = THREE.MeshStandardMaterial) => { const m = new Cls(o); m.userData.shared = true; return m; };
  const mat = {
    stone: M({ color: '#e8dfcf', roughness: .75 }), stoneDark: M({ color: '#b8ab95', roughness: .85 }),
    slate: M({ color: '#2a3140', roughness: .5, metalness: .25 }), snowRoof: M({ color: '#d9e0e7', roughness: .9 }),
    brass: M({ color: '#c9a66b', metalness: 1, roughness: .28 }), green: M({ color: '#2c4a3a', roughness: .9 }),
    pine: M({ color: '#1f3a2e', roughness: .9 }), trunk: M({ color: '#3b2f25', roughness: 1 }),
    glass: M({ color: '#9fb4c8', transparent: true, opacity: .22, roughness: .1, metalness: .1 }, THREE.MeshPhysicalMaterial),
    gravel: M({ color: '#34322d', roughness: 1 }), post: M({ color: '#1e2228', metalness: .8, roughness: .4 }),
    neighbor: M({ color: '#262c35', roughness: .8 }), rock: M({ color: '#232b36', roughness: 1 }), snow: M({ color: '#dfe6ee', roughness: 1 }),
    asphalt: M({ color: '#1b1e22', roughness: 1 }), wall: M({ color: '#6f6252' }, THREE.MeshBasicMaterial), bed: M({ color: '#d4ccbd' }, THREE.MeshBasicMaterial),
    hidden: M({ visible: false }, THREE.MeshBasicMaterial),
  };
  const crownColors = { winter: ['#dfe5ea', '#cfd8df'], spring: ['#5b8f55', '#d7a5b5'], summer: ['#2c4a3a', '#35533f'], autumn: ['#b5652d', '#c58f35'] };
  const groundColors = { park: '#141a20', stadt: '#16191d', berg: '#17211b', resort: '#27251f' };

  const world = new THREE.Group(); scene.add(world);
  const api = { renderer, scene, camera, info: {}, rooms: [], params: null };
  let wins = [], winMeshes = [], dyn = {}, snowPts = null;
  const offC = new THREE.Color('#121822'), dayC = new THREE.Color('#4b5d70'), onC = new THREE.Color('#ffc77a'), wc = new THREE.Color(), offNow = new THREE.Color();

  function clear() {
    world.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      ms.forEach(m => { if (!m.userData.shared) { if (m.map) m.map.dispose(); m.dispose(); } });
    });
    world.clear(); wins = []; winMeshes = []; dyn = {}; snowPts = null;
  }

  api.build = function build(p = {}) {
    clear();
    const L = layoutFor(p.rooms), setting = p.setting || 'park', season = p.season || seasonNow();
    api.params = { rooms: L.rooms, setting, season };
    let seed = 7 + L.rooms * 13; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const FLOORS = L.floors, COLS = L.cols, colW = 1.2, W = COLS * colW, D = 7, BASE = 1.4, RIS = .7, floorH = 1.6;
    const H = BASE + FLOORS * floorH + .4, RH = H + .6, baseTop = BASE + floorH, top = H - .4;
    const m = (COLS - 1) / 2, e = COLS >= 11 ? 2 : 1;
    const colX = c => -W / 2 + (c + .5) * colW;
    const isRis = c => Math.abs(c - m) <= 1 || c < e || c > COLS - 1 - e;
    const winY = f => BASE + f * floorH + floorH * .5;
    const front = D / 2 + RIS + .15;
    const FZ = front + 11;
    const winter = season === 'winter';
    const roofMat = winter ? mat.snowRoof : mat.slate;

    const add = (geo, mt, x, y, z, parent = world) => { const o = new THREE.Mesh(geo, mt); o.position.set(x, y, z); parent.add(o); return o; };
    const box = (w, h, d, mt, x, y, z, parent) => add(new THREE.BoxGeometry(w, h, d), mt, x, y, z, parent);
    const sh = (o, cast = true, rec = true) => { o.castShadow = cast; o.receiveShadow = rec; return o; };

    // Boden
    const ground = add(new THREE.PlaneGeometry(500, 500), new THREE.MeshStandardMaterial({ color: winter && setting !== 'stadt' ? '#b9c2cb' : groundColors[setting], roughness: .95 }), 0, 0, 0);
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;

    // Fassade, die sich im Schnitt wie eine Puppenhaus-Tür öffnet (Scharnier links vorne)
    const pivot = new THREE.Group(); pivot.position.set(-W / 2 - .25, 0, front + .1); world.add(pivot);
    const lid = new THREE.Group(); lid.position.set(W / 2 + .25, 0, -front - .1); pivot.add(lid);
    dyn.pivot = pivot;

    // Rohbau als Hülle (innen hohl, damit der Schnitt Zimmer zeigt)
    sh(box(W, H, .3, mat.stone, 0, H / 2, -D / 2 + .15));
    for (const s of [-1, 1]) sh(box(.3, H, D, mat.stone, s * (W / 2 - .15), H / 2, 0));
    sh(box(W, .3, D, mat.stone, 0, H - .15, 0));
    sh(box(W, top - baseTop, .3, mat.stone, 0, (baseTop + top) / 2, D / 2 - .15, lid));
    sh(box(W, H - top, .3, mat.stone, 0, (top + H) / 2, D / 2 - .15));
    // Risalite: vordere Vorsprünge gehören zur Tür, hintere und Kopf bleiben
    const risList = [[0, 3 * colW], [colX((e - 1) / 2), e * colW], [colX(COLS - 1 - (e - 1) / 2), e * colW]];
    for (const [x, w] of risList) {
      sh(box(w, top - baseTop, RIS, mat.stone, x, (baseTop + top) / 2, D / 2 + RIS / 2, lid));
      sh(box(w, RH - top, D + 2 * RIS, mat.stone, x, (top + RH) / 2, 0));
      sh(box(w, RH, RIS, mat.stone, x, RH / 2, -D / 2 - RIS / 2));
      box(w + .3, .28, D + 2 * RIS + .3, mat.brass, x, RH + .14, 0);
    }
    sh(box(W + .3, baseTop, D + 2 * RIS + .3, mat.stoneDark, 0, baseTop / 2, 0));
    box(W + .5, .18, D + 2 * RIS + .5, mat.stone, 0, baseTop + .09, 0);
    box(W + .5, .28, D + .5, mat.brass, 0, H + .14, 0);

    // Mansarddach, Pavillondächer, Giebel
    const mans = new THREE.Shape();
    mans.moveTo(-D / 2 - .1, 0); mans.lineTo(D / 2 + .1, 0); mans.lineTo(D / 2 - 1.2, 2.3); mans.lineTo(-D / 2 + 1.2, 2.3); mans.closePath();
    const mansGeo = new THREE.ExtrudeGeometry(mans, { depth: W - .4, bevelEnabled: false }); mansGeo.translate(0, 0, -(W - .4) / 2);
    sh(add(mansGeo, roofMat, 0, H + .28, 0)).rotation.y = Math.PI / 2;
    box(Math.max(1, W - 2.6), .12, D - 2.4, mat.brass, 0, H + 2.64, 0);
    const pyr = new THREE.ConeGeometry(Math.SQRT1_2, 3, 4); pyr.rotateY(Math.PI / 4);
    for (const [x, w] of risList.slice(1)) {
      sh(add(pyr, roofMat, x, RH + 1.78, 0)).scale.set(w + .3, 1, D + 2 * RIS + .3);
      add(new THREE.SphereGeometry(.14, 16, 12), mat.brass, x, RH + 3.33, 0);
    }
    const ped = new THREE.Shape(), pw = 3 * colW + .3;
    ped.moveTo(-pw / 2, 0); ped.lineTo(pw / 2, 0); ped.lineTo(0, 1.4); ped.closePath();
    const pedGeo = new THREE.ExtrudeGeometry(ped, { depth: D + 2 * RIS + .3, bevelEnabled: false }); pedGeo.translate(0, 0, -(D + 2 * RIS + .3) / 2);
    sh(add(pedGeo, mat.stone, 0, RH + .28, 0));
    const pedEdge = new THREE.ExtrudeGeometry(ped, { depth: .06, bevelEnabled: false });
    for (const z of [D / 2 + RIS + .15, -D / 2 - RIS - .21]) add(pedEdge, mat.brass, 0, RH + .28, z).scale.set(1.02, 1.02, 1);

    // Balkone zwischen den Risaliten
    const segs = [[e, m - 2], [m + 2, COLS - 1 - e]].filter(([a, b]) => b >= a);
    const balFloors = [...new Set([2, FLOORS - 2])].filter(f => f >= 1 && f < FLOORS);
    for (const side of [1, -1]) for (const f of balFloors) for (const [a, b] of segs) {
      const y = BASE + f * floorH + .06, w = (b - a + 1) * colW - .2, x = (colX(a) + colX(b)) / 2, par = side > 0 ? lid : world;
      sh(box(w, .12, .7, mat.stone, x, y, side * (D / 2 + .35), par), true, false);
      box(w, .55, .02, mat.glass, x, y + .33, side * (D / 2 + .69), par);
      box(w, .05, .06, mat.brass, x, y + .62, side * (D / 2 + .69), par);
    }

    // Fenster (Instanzen; vorne oben in der Tür)
    const fw = [], rw = [];
    const faceZ = (c, f) => f === 0 ? D / 2 + RIS + .16 : D / 2 + (isRis(c) ? RIS : 0) + .01;
    for (const side of [1, -1]) {
      for (let f = 0; f < FLOORS; f++) for (let c = 0; c < COLS; c++) {
        if (f === 0 && side > 0 && Math.abs(c - m) <= 1) continue;
        const sz = f === 0 ? [.82, 1.7] : f === 1 ? [.72, 1.45] : [.68, 1.22];
        const w = { x: colX(c), y: f === 0 ? BASE * .55 + floorH * .5 : winY(f), z: side * faceZ(c, f), rot: side > 0 ? 0 : Math.PI, w: sz[0], h: sz[1],
          threshold: f === 0 ? .5 + rnd() * .1 : rnd() * .82 + f * .008, warm: .75 + rnd() * .25 };
        (side > 0 && f > 0 ? fw : rw).push(w);
      }
      for (let c = 0; c < COLS; c++) if (!isRis(c)) {
        const z = side * (D / 2 - .75);
        sh(box(.8, 1.05, 1, mat.stone, colX(c), H + 1.05, z));
        const cap = add(new THREE.ConeGeometry(.62, .45, 4), roofMat, colX(c), H + 1.8, z); cap.rotation.y = Math.PI / 4; cap.scale.set(1, 1, 1.1);
        rw.push({ x: colX(c), y: H + 1.02, z: z + side * .51, rot: side > 0 ? 0 : Math.PI, w: .5, h: .7, threshold: .6 + rnd() * .3, warm: .7 + rnd() * .2 });
      }
    }
    const dummy = new THREE.Object3D();
    for (const [list, parent] of [[fw, lid], [rw, world]]) {
      const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#fff' }), list.length);
      list.forEach((w, i) => { dummy.position.set(w.x, w.y, w.z); dummy.rotation.set(0, w.rot, 0); dummy.scale.set(w.w, w.h, 1); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); im.setColorAt(i, offC); });
      parent.add(im); winMeshes.push([im, list]);
    }

    // Zimmer im Inneren (nur im Schnitt sichtbar)
    const inner = new THREE.Group(); inner.visible = false; world.add(inner); dyn.inner = inner;
    const rd = D / 2 - .55, rz = .26 + rd / 2, nF = FLOORS - 1;
    for (let f = 1; f < FLOORS; f++) box(W - .6, .1, D - .6, mat.stoneDark, 0, BASE + f * floorH, 0, inner);
    box(W - .6, top - baseTop, .12, mat.wall, 0, (baseTop + top) / 2, .2, inner);
    const keys = Object.keys(ROOM_STATUS), weights = [.22, .45, .16, .11, .06];
    const pickStatus = () => { let r = rnd(); for (let i = 0; i < keys.length; i++) { r -= weights[i]; if (r <= 0) return keys[i]; } return 'belegt'; };
    const floorsIM = new THREE.InstancedMesh(new THREE.BoxGeometry(colW - .1, floorH - .16, .04), new THREE.MeshBasicMaterial({ color: '#fff' }), nF * COLS);
    const bedsIM = new THREE.InstancedMesh(new THREE.BoxGeometry(colW * .55, .26, 1), mat.bed, nF * COLS);
    const hitIM = new THREE.InstancedMesh(new THREE.BoxGeometry(colW, floorH, rd), mat.hidden, nF * COLS);
    const partIM = new THREE.InstancedMesh(new THREE.BoxGeometry(.06, floorH - .12, rd), mat.wall, nF * (COLS - 1));
    api.rooms = []; let pi = 0;
    for (let f = 1; f < FLOORS; f++) for (let c = 0; c < COLS; c++) {
      const i = api.rooms.length, y = BASE + f * floorH, status = pickStatus();
      api.rooms.push({ number: f * 100 + c + 1, floor: f, status, pos: new THREE.Vector3(colX(c), y + floorH / 2, rz) });
      dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
      dummy.position.set(colX(c), y + floorH / 2, .3); dummy.updateMatrix(); floorsIM.setMatrixAt(i, dummy.matrix); floorsIM.setColorAt(i, new THREE.Color(ROOM_STATUS[status].color));
      dummy.position.set(colX(c), y + .22, rz - rd / 2 + .6); dummy.updateMatrix(); bedsIM.setMatrixAt(i, dummy.matrix);
      dummy.position.set(colX(c), y + floorH / 2, rz); dummy.updateMatrix(); hitIM.setMatrixAt(i, dummy.matrix);
      if (c > 0) { dummy.position.set(-W / 2 + c * colW, y + floorH / 2, rz); dummy.updateMatrix(); partIM.setMatrixAt(pi++, dummy.matrix); }
    }
    inner.add(floorsIM, bedsIM, partIM, hitIM); dyn.hit = hitIM; dyn.roomFloors = floorsIM;

    // Eingang: Stufen, Tür, Säulenportikus, Schriftzug
    for (let s = 0; s < 3; s++) sh(box(6.4 - s * .5, .12, 3.4 - s * .35, mat.stone, 0, .06 + s * .12, front + 1.7 - s * .17), false, true);
    dyn.door = add(new THREE.PlaneGeometry(2.3, 2.9), new THREE.MeshStandardMaterial({ color: '#0c0f14', emissive: '#ffd59a', emissiveIntensity: 0 }), 0, 1.81, front + .02);
    box(2.6, .12, .12, mat.brass, 0, 3.31, front + .06);
    const colGeo = new THREE.CylinderGeometry(.17, .2, 3.9, 20);
    for (const x of [-2.25, -.8, .8, 2.25]) {
      sh(add(colGeo, mat.stone, x, 2.31, front + 2.9));
      box(.5, .18, .5, mat.stone, x, .45, front + 2.9); box(.48, .14, .48, mat.brass, x, 4.26, front + 2.9);
    }
    sh(box(5.6, .55, 3.2, mat.stone, 0, 4.61, front + 1.6)); box(5.66, .07, 3.26, mat.brass, 0, 4.92, front + 1.6);
    dyn.lampMat = new THREE.MeshBasicMaterial({ color: '#3a3020' });
    add(new THREE.SphereGeometry(.16, 16, 12), dyn.lampMat, 0, 4.16, front + 1.6);
    const sc = document.createElement('canvas'); sc.width = 1024; sc.height = 112;
    const sx = sc.getContext('2d'), signTex = new THREE.CanvasTexture(sc);
    signTex.colorSpace = THREE.SRGBColorSpace; signTex.anisotropy = 4;
    const drawSign = () => {
      sx.clearRect(0, 0, 1024, 112); sx.fillStyle = '#f6e2b4'; sx.textAlign = 'center'; sx.textBaseline = 'middle';
      sx.font = '500 78px Fraunces, Georgia, serif'; try { sx.letterSpacing = '22px'; } catch (er) {}
      sx.fillText('OUVERTURE', 523, 60); signTex.needsUpdate = true;
    };
    drawSign(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawSign);
    dyn.signMat = new THREE.MeshBasicMaterial({ map: signTex, transparent: true, color: '#4a3f2c', depthWrite: false });
    add(new THREE.PlaneGeometry(4.4, .48), dyn.signMat, 0, 4.61, front + 3.21);
    dyn.doorLight = new THREE.PointLight('#ffcf8a', 0, 16, 1.6); dyn.doorLight.position.set(0, 3.2, front + 2); world.add(dyn.doorLight);
    spots[0].position.set(-W * .36, .3, front + 6); spots[0].target.position.set(-W * .36, H * .7, 0);
    spots[1].position.set(W * .36, .3, front + 6); spots[1].target.position.set(W * .36, H * .7, 0);

    // Vorplatz
    const flat = (geo, mt, x, z, y = .011) => { const o = add(geo, mt, x, y, z); o.rotation.x = -Math.PI / 2; o.receiveShadow = true; return o; };
    flat(new THREE.RingGeometry(3, 6.2, 64), mat.gravel, 0, FZ, .012);
    flat(new THREE.PlaneGeometry(5, 30), mat.gravel, 0, FZ + 20);
    flat(new THREE.PlaneGeometry(9, 6), mat.gravel, 0, front + 4.6);
    sh(add(new THREE.CylinderGeometry(2.2, 2.3, .55, 48), mat.stone, 0, .27, FZ));
    dyn.water = new THREE.MeshStandardMaterial({ color: winter ? '#c9d6e0' : '#16222f', metalness: winter ? .1 : .7, roughness: winter ? .4 : .08, emissive: '#ffcf8a', emissiveIntensity: 0 });
    add(new THREE.CylinderGeometry(2.02, 2.02, .06, 48), dyn.water, 0, .53, FZ);
    sh(add(new THREE.CylinderGeometry(.22, .32, 1.5, 20), mat.stone, 0, 1.2, FZ));
    sh(add(new THREE.CylinderGeometry(.9, .45, .28, 32), mat.stone, 0, 1.95, FZ));
    add(new THREE.CylinderGeometry(.82, .82, .04, 32), dyn.water, 0, 2.08, FZ);
    add(new THREE.SphereGeometry(.16, 16, 12), mat.brass, 0, 2.3, FZ);
    const lamps = [[-3.4, front + 5.4], [3.4, front + 5.4]];
    for (let k = 0; k < 8; k++) { const a = Math.PI * (.12 + k * .108); lamps.push([Math.cos(a) * 6.9, FZ + Math.sin(a) * 6.9]); }
    const postGeo = new THREE.CylinderGeometry(.045, .06, 2.3, 10), headGeo = new THREE.SphereGeometry(.17, 16, 12);
    const lamp = (x, z) => { sh(add(postGeo, mat.post, x, 1.15, z), true, false); add(headGeo, dyn.lampMat, x, 2.38, z); };
    lamps.forEach(([x, z]) => lamp(x, z));
    for (const x of [-4.1, 4.1]) sh(box(.7, .75, 12, mat.green, x, .38, FZ + 13));
    for (const x of [-7.6, 7.6]) sh(box(.7, .75, 8, mat.green, x, .38, front + 4.5));
    const planter = new THREE.BoxGeometry(.75, .55, .75), topi = new THREE.SphereGeometry(.48, 20, 14);
    for (const x of [-3.5, 3.5, -5.2, 5.2]) { sh(add(planter, mat.stoneDark, x, .28, front + 3.4)); sh(add(topi, winter ? mat.snow : mat.green, x, 1.02, front + 3.4)); }

    // Bäume je nach Jahreszeit
    const crowns = crownColors[season].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .9 }));
    const trunkGeo = new THREE.CylinderGeometry(.12, .16, 1.6, 8), crownGeo = new THREE.SphereGeometry(1.5, 18, 14), cyp = new THREE.ConeGeometry(.75, 5, 10), pineGeo = new THREE.ConeGeometry(1.3, 5.5, 9);
    const roundTree = (x, z, i) => { sh(add(trunkGeo, mat.trunk, x, .8, z)); sh(add(crownGeo, crowns[i % 2], x, 2.6, z)); };
    const pine = (x, z, s = 1) => { const o = sh(add(pineGeo, mat.pine, x, 2.75 * s, z)); o.scale.setScalar(s); if (winter) { const c = add(new THREE.ConeGeometry(.75, 1.8, 9), mat.snow, x, (2.75 + 2.1) * s, z); c.scale.setScalar(s); } };
    const side = W / 2 + 3;

    if (setting === 'park') {
      [[-side, 4], [-side - 1.5, 1], [side, 4], [side + 1.5, 1], [-side, -4], [side, -4]].forEach(([x, z]) => sh(add(cyp, mat.green, x, 2.5, z)));
      [[-side - 4, 10], [side + 4, 10], [-side - 6, 3], [side + 6, 3], [-13, 24], [13, 24]].forEach(([x, z], i) => roundTree(x, z, i));
    }
    if (setting === 'stadt') {
      // Nachbarhäuser links und rechts, Straße vor dem Haus
      const nwin = [];
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
        const bw = 8 + rnd() * 5, bh = 10 + rnd() * 9, bd = 9, x = s * (W / 2 + 2 + k * 10 + bw / 2), z = -1 - rnd() * 2;
        sh(box(bw, bh, bd, mat.neighbor, x, bh / 2, z));
        for (let fy = 2; fy < bh - 1; fy += 1.8) for (let fx = -bw / 2 + 1; fx < bw / 2 - .5; fx += 1.4) nwin.push([x + fx, fy, z + bd / 2 + .01, rnd() < .35]);
      }
      const nim = new THREE.InstancedMesh(new THREE.PlaneGeometry(.6, .9), new THREE.MeshBasicMaterial({ color: '#fff' }), nwin.length);
      nwin.forEach(([x, y, z, on], i) => { dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.position.set(x, y, z); dummy.updateMatrix(); nim.setMatrixAt(i, dummy.matrix); nim.setColorAt(i, new THREE.Color(on ? '#c99a5a' : '#10151c')); });
      world.add(nim);
      flat(new THREE.PlaneGeometry(220, 9), mat.asphalt, 0, FZ + 10, .013);
      for (let x = -40; x <= 40; x += 10) lamp(x, FZ + 5);
      [[-side + .5, 6], [side - .5, 6]].forEach(([x, z], i) => roundTree(x, z, i));
    }
    if (setting === 'berg') {
      const peaks = [[-70, -95, 38, 55], [-25, -110, 45, 70], [30, -100, 40, 60], [80, -90, 35, 48], [-110, -70, 30, 40], [120, -75, 30, 42]];
      for (const [x, z, r, h] of peaks) {
        add(new THREE.ConeGeometry(r, h, 7), mat.rock, x, h / 2, z);
        add(new THREE.ConeGeometry(r * .36, h * .36, 7), mat.snow, x, h - h * .18 + .05, z);
      }
      for (let k = 0; k < 46; k++) {
        const a = rnd() * Math.PI * 2, r = W / 2 + 7 + rnd() * 30, x = Math.cos(a) * r, z = Math.sin(a) * r * .8 - 4;
        if (z > front && Math.abs(x) < 9) continue;
        pine(x, z, .7 + rnd() * .7);
      }
    }
    if (setting === 'resort') {
      const leafGeo = new THREE.ConeGeometry(.35, 3, 4);
      const palm = (x, z, s) => {
        const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); world.add(g);
        for (let k = 0; k < 5; k++) { const seg = add(new THREE.CylinderGeometry(.14, .18, 1.3, 8), mat.trunk, k * .12, .65 + k * 1.2, 0, g); seg.rotation.z = -.06 * k; seg.castShadow = true; }
        for (let k = 0; k < 7; k++) {
          const th = k / 7 * Math.PI * 2, leaf = add(leafGeo, mat.green, .48 - Math.cos(th) * 1.3, 5.85, Math.sin(th) * 1.3, g);
          leaf.rotation.order = 'YZX'; leaf.rotation.set(0, th, 1.95);
        }
      };
      [[-side, 3], [-side - 3, 8], [side, 3], [side + 3, 8], [-9, 18], [9, 18], [-side - 2, -3], [side + 2, -3]].forEach(([x, z]) => palm(x, z, .9 + rnd() * .3));
      const poolX = W / 2 + 9;
      sh(box(7.4, .3, 11.4, mat.stone, poolX, .15, front + 3), false, true);
      dyn.pool = new THREE.MeshBasicMaterial({ color: '#1f6f9a' });
      flat(new THREE.PlaneGeometry(6.6, 10.6), dyn.pool, poolX, front + 3, .31);
      for (let k = 0; k < 4; k++) sh(box(.7, .25, 1.8, mat.stone, poolX - 4.6, .2, front - 1 + k * 2.4));
    }

    // Schneefall im Winter
    if (winter && !reduce) {
      const n = low ? 700 : 1600, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) pos.set([(rnd() - .5) * 90, rnd() * 34, (rnd() - .5) * 80 + 8], i * 3);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      snowPts = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: .14, transparent: true, opacity: .85, depthWrite: false }));
      world.add(snowPts);
    }

    api.info = { W, H, D, FLOORS, COLS, front, FZ, colW, floorH, BASE, setting, season };
    api.areas = {
      rezeption: new THREE.Vector3(0, 2.2, front + 1.2),
      restaurant: new THREE.Vector3(W / 2 - 2.4, 1.7, D / 2 + RIS + .4),
      spa: new THREE.Vector3(-W / 2 + 2.4, 1.7, D / 2 + RIS + .4),
      housekeeping: new THREE.Vector3(colX(m - 3 > 0 ? m - 3 : 1), winY(Math.min(3, FLOORS - 1)), D / 2 + .4),
      buero: new THREE.Vector3(W / 2 - .2, winY(1), -D / 2 + 1.5),
    };
    return api.info;
  };

  // Zustand pro Bild: Licht, Himmel, Schnitt
  const tmpA = new THREE.Color(), tmpB = new THREE.Color();
  let lastT = 0;
  api.update = function update(s = {}) {
    const t = s.t || 0, dt = Math.min(.1, Math.max(0, t - lastT)); lastT = t;
    let lit = s.lit || 0, open = s.open || 0, day = 0;
    if (s.hour != null) {
      const h = ((s.hour % 24) + 24) % 24, [a, b, k] = lerpTable(SKY, h);
      skyU.top.value.copy(a[1]).lerp(b[1], k); skyU.bottom.value.copy(a[2]).lerp(b[2], k);
      day = dayness(h);
      const ang = (h - 6) / 12 * Math.PI;
      sun.position.set(Math.cos(ang) * 50, Math.max(.05, Math.sin(ang)) * 45, 26);
      sun.intensity = day * 2.4; sun.color.set(day < .6 ? '#ffc890' : '#fff2dc');
      moon.intensity = .8 * (1 - day); hemi.intensity = .5 + day * 1.1;
      renderer.toneMappingExposure = 1 + day * .1;
      const [la, lb, lk] = lerpTable(LIT_BY_HOUR, h); lit = s.lit != null ? s.lit : la[1] + (lb[1] - la[1]) * lk;
      open = 1 - Math.min(1, day * 1.5);
    } else {
      const d = s.dusk || 0;
      skyU.top.value.copy(tmpA.set('#070a10')).lerp(tmpB.set('#232536'), d);
      skyU.bottom.value.copy(tmpA.set('#1a2433')).lerp(tmpB.set('#9a6a4a'), d);
      sun.position.set(25, 18, 15); sun.intensity = d * 1.4; sun.color.set('#ffd7a8');
      moon.intensity = .8; hemi.intensity = .5; renderer.toneMappingExposure = 1 + d * .3;
    }
    scene.fog.color.copy(skyU.bottom.value).multiplyScalar(.55);
    offNow.copy(offC).lerp(dayC, day);
    for (const [im, list] of winMeshes) {
      list.forEach((w, i) => {
        const on = lit > w.threshold ? Math.min(1, (lit - w.threshold) * 8) : 0;
        const fl = on && !reduce && s.flicker !== false ? .92 + .08 * Math.sin(t * 2 + i) : 1;
        im.setColorAt(i, wc.copy(offNow).lerp(onC, on * w.warm * fl * (1 - day * .6)));
      });
      im.instanceColor.needsUpdate = true;
    }
    if (dyn.door) {
      dyn.door.material.emissiveIntensity = open * 1.5; dyn.doorLight.intensity = open * 34;
      dyn.lampMat.color.set('#3a3020').lerp(tmpA.set('#ffe2b0'), open);
      dyn.signMat.color.set('#4a3f2c').lerp(tmpA.set('#ffffff'), Math.max(open, day * .8));
      dyn.water.emissiveIntensity = open * (reduce ? .35 : .3 + .08 * Math.sin(t * 1.7));
      if (dyn.pool) dyn.pool.color.set('#123a52').lerp(tmpA.set('#2aa0d0'), Math.max(open, day));
      spots.forEach(sp => { sp.intensity = open * 90 * (1 - day); });
    }
    // Schnitt: Fassade schwenkt auf, Zimmer werden sichtbar
    const cut = Math.min(1, Math.max(0, s.cut || 0));
    if (dyn.pivot) { dyn.pivot.rotation.y = -cut * 1.75; dyn.inner.visible = cut > .02; }
    if (snowPts) {
      const p = snowPts.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) { let y = p.getY(i) - dt * 1.6; if (y < 0) y += 34; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(t + i) * dt * .2); }
      p.needsUpdate = true;
    }
  };

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  api.pickRoom = (x, y) => {
    if (!dyn.hit || !dyn.inner.visible) return null;
    ndc.set(x, y); ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(dyn.hit)[0];
    return hit ? api.rooms[hit.instanceId] : null;
  };
  api.highlightRoom = room => {
    if (!dyn.roomFloors) return;
    api.rooms.forEach((r, i) => dyn.roomFloors.setColorAt(i, tmpA.set(ROOM_STATUS[r.status].color).multiplyScalar(room && room !== r ? .55 : room === r ? 1.35 : 1)));
    dyn.roomFloors.instanceColor.needsUpdate = true;
  };
  const pv = new THREE.Vector3();
  api.toScreen = (v, w, h) => { pv.copy(v).project(camera); return { x: (pv.x + 1) / 2 * w, y: (1 - pv.y) / 2 * h, behind: pv.z > 1 }; };
  api.resize = (w, h) => { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  api.render = () => renderer.render(scene, camera);
  return api;
}

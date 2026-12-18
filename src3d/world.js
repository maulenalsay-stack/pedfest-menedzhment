// «Шамшырақ» 3D әлемі: «саз» (clay) стиліндегі процедуралық модельдер.
// Барлық модель Three.js геометриясынан құрастырылған — сыртқы файл, лицензия мәселесі жоқ.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export { THREE };

export const C = {
  paper: 0xf1ebdf, cream: 0xf7f2e8, ink: 0x17191c, red: 0xe2432a, redDeep: 0xb8301d,
  brass: 0xd9a441, brassDeep: 0xa87a26, sea: 0x1d4b57, seaDeep: 0x0f2c35, rock: 0x39464b,
  teal: 0x2f8f86, sky: 0x8fb7c9, lamp: 0xffd27a, silver: 0xc9ccd3, bronze: 0xc0784a,
};

const matCache = new Map();
export function clay(color, o = {}) {
  const key = color + JSON.stringify(o);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.78, metalness: o.metal ?? 0, flatShading: !!o.flat, emissive: o.emissive ?? 0x000000, emissiveIntensity: o.ei ?? 1, transparent: !!o.transparent, opacity: o.opacity ?? 1 }));
  return matCache.get(key);
}

function mesh(geo, mat, cast = true, receive = true) {
  const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; return m;
}

// Ұсақ кездейсоқтық (тұрақты, әр жолы бірдей көрінсін)
export function rng(seed = 7) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

let haloTex;
function haloTexture() {
  if (haloTex) return haloTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(0.25, 'rgba(255,210,122,.55)'); gr.addColorStop(1, 'rgba(255,210,122,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128); haloTex = new THREE.CanvasTexture(c); return haloTex;
}

// ===== Маяк =====
export function lighthouse() {
  const g = new THREE.Group(); g.name = 'lighthouse';
  const r = rng(11);
  // Жартас
  const rockGeo = new THREE.IcosahedronGeometry(2.7, 2);
  const p = rockGeo.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 0.82 + r() * 0.32; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.42, p.getZ(i) * k); }
  rockGeo.computeVertexNormals();
  const rock = mesh(rockGeo, clay(C.rock, { flat: true, rough: 0.95 })); rock.position.y = -0.15; g.add(rock);
  for (let i = 0; i < 6; i++) {
    const s = 0.35 + r() * 0.55, a = r() * Math.PI * 2, d = 2.2 + r() * 0.9;
    const b = mesh(new THREE.DodecahedronGeometry(s, 0), clay(C.rock, { flat: true, rough: 0.95 }));
    b.position.set(Math.cos(a) * d, -0.05, Math.sin(a) * d); b.rotation.set(r() * 3, r() * 3, r() * 3); g.add(b);
  }
  // Іргетас
  const plinth = mesh(new THREE.CylinderGeometry(1.25, 1.45, 0.55, 48), clay(C.cream)); plinth.position.y = 0.95; g.add(plinth);
  // Жолақты мұнара
  const H = 4.2, r0 = 1.0, r1 = 0.62, N = 6;
  for (let i = 0; i < N; i++) {
    const y0 = i / N, y1 = (i + 1) / N;
    const seg = mesh(new THREE.CylinderGeometry(r0 + (r1 - r0) * y1, r0 + (r1 - r0) * y0, H / N, 48), clay(i % 2 ? C.cream : C.red));
    seg.position.y = 1.22 + H * (y0 + y1) / 2; g.add(seg);
  }
  const top = 1.22 + H;
  // Есік пен терезелер
  const door = mesh(new RoundedBoxGeometry(0.42, 0.7, 0.2, 3, 0.06), clay(C.ink)); door.position.set(0, 1.62, 0.96); g.add(door);
  [[2.6, 0.86], [3.9, 0.76]].forEach(([y, z]) => { const w = mesh(new RoundedBoxGeometry(0.22, 0.34, 0.16, 2, 0.05), clay(C.ink)); w.position.set(0, y, z); g.add(w); });
  // Балкон
  const deck = mesh(new THREE.CylinderGeometry(0.98, 0.9, 0.14, 48), clay(C.ink)); deck.position.y = top + 0.05; g.add(deck);
  const rail = mesh(new THREE.TorusGeometry(0.92, 0.03, 8, 64), clay(C.ink)); rail.rotation.x = Math.PI / 2; rail.position.y = top + 0.42; g.add(rail);
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; const post = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.36, 6), clay(C.ink)); post.position.set(Math.cos(a) * 0.92, top + 0.25, Math.sin(a) * 0.92); g.add(post); }
  // Шам бөлмесі
  const glass = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.72, 32, 1, true), new THREE.MeshStandardMaterial({ color: C.lamp, emissive: C.lamp, emissiveIntensity: 0.9, transparent: true, opacity: 0.55, side: THREE.DoubleSide, roughness: 0.2 }), false, false);
  glass.position.y = top + 0.5; g.add(glass);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const bar = mesh(new THREE.BoxGeometry(0.035, 0.74, 0.035), clay(C.ink)); bar.position.set(Math.cos(a) * 0.5, top + 0.5, Math.sin(a) * 0.5); g.add(bar); }
  const lamp = mesh(new THREE.SphereGeometry(0.24, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff1c9 }), false, false); lamp.position.y = top + 0.5; g.add(lamp);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: 0xffd98a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 }));
  halo.scale.setScalar(3.2); halo.position.y = top + 0.5; g.add(halo);
  const roof = mesh(new THREE.ConeGeometry(0.66, 0.62, 48), clay(C.red)); roof.position.y = top + 1.17; g.add(roof);
  const knob = mesh(new THREE.SphereGeometry(0.09, 16, 12), clay(C.ink)); knob.position.y = top + 1.52; g.add(knob);
  // Жарық сәулесі
  const beam = new THREE.Group(); beam.position.y = top + 0.5; g.add(beam);
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(0xffd98a) }, uI: { value: 0.75 } },
    vertexShader: 'varying float vY;void main(){vY=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 uColor;uniform float uI;varying float vY;void main(){float a=pow(vY,1.6)*uI;gl_FragColor=vec4(uColor*a,a);}',
  });
  [1, -1].forEach((dir, k) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.1, 16, 40, 1, true), beamMat);
    cone.rotation.z = dir * Math.PI / 2; cone.position.x = dir * 8; cone.scale.setScalar(k ? 0.85 : 1); beam.add(cone);
  });
  const light = new THREE.PointLight(0xffc970, 6, 9, 1.6); light.position.y = top + 0.5; g.add(light);
  g.userData = { beam, lamp, beamMat, top, light };
  return g;
}

// ===== Теңіз (төмен полигонды толқын) =====
export function sea(size = 70, seg = 90, color = C.sea) {
  const geo = new THREE.PlaneGeometry(size, size, seg, seg); geo.rotateX(-Math.PI / 2);
  const base = geo.attributes.position.array.slice();
  const m = mesh(geo, clay(color, { flat: true, rough: 0.55 }), false, true);
  m.userData.update = t => {
    const a = geo.attributes.position.array;
    for (let i = 0; i < a.length; i += 3) {
      const x = base[i], z = base[i + 2];
      a[i + 1] = Math.sin(x * 0.42 + t * 0.9) * 0.16 + Math.cos(z * 0.37 + t * 0.7) * 0.16 + Math.sin((x + z) * 0.9 + t * 1.6) * 0.05;
    }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
  };
  return m;
}

// ===== Модуль белгілері =====
export function cup(color = C.brass) {
  const g = new THREE.Group(); const mat = clay(color, { metal: 0.35, rough: 0.35 });
  const prof = [[0, 0], [0.55, 0], [0.55, 0.12], [0.3, 0.2], [0.14, 0.32], [0.12, 0.62], [0.2, 0.72], [0.52, 0.95], [0.62, 1.5], [0.58, 1.52], [0.5, 1.0], [0, 0.95]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(mesh(new THREE.LatheGeometry(prof, 48), mat));
  [1, -1].forEach(s => { const h = mesh(new THREE.TorusGeometry(0.26, 0.05, 10, 32, Math.PI * 1.2), mat); h.position.set(s * 0.6, 1.15, 0); h.rotation.z = s > 0 ? -Math.PI * 0.6 : Math.PI * 0.4 + Math.PI; g.add(h); });
  return g;
}
export function medal(color = C.brass) {
  const g = new THREE.Group();
  const disc = mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 48), clay(color, { metal: 0.4, rough: 0.35 })); disc.rotation.x = Math.PI / 2; g.add(disc);
  const inner = mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.14, 6), clay(C.cream)); inner.rotation.x = Math.PI / 2; g.add(inner);
  [-1, 1].forEach(s => { const rb = mesh(new RoundedBoxGeometry(0.28, 0.9, 0.05, 2, 0.02), clay(s > 0 ? C.red : C.ink)); rb.position.set(s * 0.17, 0.85, -0.04); rb.rotation.z = s * 0.28; g.add(rb); });
  return g;
}
export function book() {
  const g = new THREE.Group();
  const cover = mesh(new RoundedBoxGeometry(1.3, 0.24, 0.95, 3, 0.05), clay(C.red)); g.add(cover);
  const pages = mesh(new THREE.BoxGeometry(1.2, 0.18, 0.88), clay(C.cream)); pages.position.x = 0.04; g.add(pages);
  const b2 = mesh(new RoundedBoxGeometry(1.15, 0.2, 0.85, 3, 0.05), clay(C.teal)); b2.position.set(-0.05, 0.24, 0.02); b2.rotation.y = 0.25; g.add(b2);
  return g;
}
export function flask() {
  const g = new THREE.Group();
  const prof = [[0, 0], [0.55, 0], [0.6, 0.08], [0.22, 0.9], [0.2, 1.35], [0.26, 1.4], [0.26, 1.45]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(mesh(new THREE.LatheGeometry(prof, 40), new THREE.MeshStandardMaterial({ color: 0xe8f3f1, roughness: 0.15, transparent: true, opacity: 0.55 }), true, false));
  const liq = [[0, 0.02], [0.52, 0.02], [0.56, 0.08], [0.36, 0.45], [0, 0.45]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(mesh(new THREE.LatheGeometry(liq, 40), clay(C.teal, { emissive: C.teal, ei: 0.25 })));
  return g;
}
export function person(color = C.ink) {
  const g = new THREE.Group();
  const body = mesh(new THREE.CapsuleGeometry(0.32, 0.5, 6, 16), clay(color)); body.position.y = 0.6; g.add(body);
  const head = mesh(new THREE.SphereGeometry(0.26, 24, 16), clay(C.cream)); head.position.y = 1.35; g.add(head);
  return g;
}

// ===== Қағаз парақ (шашыраңқы ақпарат) =====
let sheetTex;
function sheetTexture() {
  if (sheetTex) return sheetTex;
  const c = document.createElement('canvas'); c.width = 128; c.height = 168; const x = c.getContext('2d');
  x.fillStyle = '#fbf8f1'; x.fillRect(0, 0, 128, 168); x.fillStyle = '#c9c1ae';
  for (let i = 0; i < 9; i++) x.fillRect(16, 26 + i * 14, 60 + ((i * 37) % 40), 4);
  x.fillStyle = '#e2432a'; x.fillRect(16, 10, 40, 6);
  sheetTex = new THREE.CanvasTexture(c); sheetTex.colorSpace = THREE.SRGBColorSpace; return sheetTex;
}
export function sheet() {
  const m = mesh(new THREE.BoxGeometry(0.9, 1.18, 0.02), [clay(C.cream), clay(C.cream), clay(C.cream), clay(C.cream), new THREE.MeshStandardMaterial({ map: sheetTexture(), roughness: 0.9 }), clay(C.cream)]);
  return m;
}

// ===== Сандық белгі (тұғырдағы 1, 2, 3) =====
export function numberTexture(txt, bg = '#f7f2e8', fg = '#17191c') {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, 256, 256); x.fillStyle = fg; x.font = '900 170px Geologica, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 128, 140);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function podium() {
  const g = new THREE.Group();
  [[0, 1.5, '1', C.red], [-1.65, 1.0, '2', C.cream], [1.65, 0.7, '3', C.cream]].forEach(([x, h, n, col]) => {
    const front = new THREE.MeshStandardMaterial({ map: numberTexture(n, col === C.red ? '#e2432a' : '#f7f2e8', col === C.red ? '#f7f2e8' : '#17191c'), roughness: 0.8 });
    const m = clay(col);
    const b = mesh(new THREE.BoxGeometry(1.6, h, 1.4), [m, m, m, m, front, m]); b.position.set(x, h / 2, 0); g.add(b);
  });
  return g;
}

export function roundedBox(w, h, d, color, r = 0.12) { return mesh(new RoundedBoxGeometry(w, h, d, 4, r), clay(color)); }

// ===== Сахна негізі =====
export function createStage(canvas, o = {}) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, o.maxDpr ?? 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = o.exposure ?? 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  if (o.fog) scene.fog = new THREE.Fog(o.fog[0], o.fog[1], o.fog[2]);
  const camera = new THREE.PerspectiveCamera(o.fov ?? 35, 1, 0.1, 200);
  const hemi = new THREE.HemisphereLight(o.sky ?? 0xfff4e0, o.ground ?? 0x3a4d55, o.hemi ?? 1.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(o.sunColor ?? 0xffe2b8, o.sun ?? 2.2); sun.position.set(6, 10, 7); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 }); sun.shadow.bias = -0.0008; sun.shadow.radius = 4;
  scene.add(sun);
  const updaters = []; let visible = true, running = true, last = performance.now(), t = 0;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas); resize();
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(canvas);
  document.addEventListener('visibilitychange', () => { running = !document.hidden; });
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!visible || !running) return;
    t += reduce ? 0 : dt;
    updaters.forEach(f => f(t, dt));
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
  // Жазуларды 3D нүктеге байлау
  const v = new THREE.Vector3();
  function project(obj, el, offY = 0) {
    obj.getWorldPosition(v); v.y += offY; v.project(camera);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    el.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px,${(-v.y * 0.5 + 0.5) * h}px)`;
    el.style.opacity = v.z < 1 ? '' : 0;
  }
  return { THREE, renderer, scene, camera, sun, hemi, onFrame: f => updaters.push(f), project, reduce, resize };
}

export const lerp = (a, b, k) => a + (b - a) * k;
export const ease = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;

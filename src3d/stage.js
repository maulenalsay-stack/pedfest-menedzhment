// Сахна режимі: бір тұрақты 3D әлем, әр слайд — жаңа «кадр» (камера + көрінетін нысандар).
import { THREE, C, createStage, lighthouse, sea, cup, medal, book, flask, sheet, person, podium, roundedBox, numberTexture, clay, rng, lerp, ease } from './world.js';

function build(canvas) {
  const S = createStage(canvas, { fov: 32, fog: [0x223f4a, 20, 55], sky: 0xffe7c4, ground: 0x1d3a44, hemi: 1.05, sun: 2.4, sunColor: 0xffc99a, exposure: 1.1, maxDpr: 1.5 });
  const { scene, camera } = S; S.sun.position.set(-8, 10, 6);
  const water = sea(110, 110); scene.add(water); S.onFrame(t => water.userData.update(t));

  const G = {}; const add = (k, obj) => { G[k] = obj; obj.userData.vis = 0; obj.scale.setScalar(0.0001); scene.add(obj); return obj; };

  // Маяк
  const lh = add('lh', lighthouse());
  S.onFrame(t => { lh.userData.beam.rotation.y = t * 0.55; });

  // Шашыраңқы парақтар
  const chaos = add('chaos', new THREE.Group()); const r = rng(5);
  for (let i = 0; i < 34; i++) { const s = sheet(); const a = r() * Math.PI * 2, d = 1.6 + r() * 4.5; s.userData.o = { a, d, y: 1 + r() * 5, sp: 0.15 + r() * 0.35, rx: r() * 6, ry: r() * 6 }; s.scale.setScalar(0.7); chaos.add(s); }
  S.onFrame(t => chaos.children.forEach((s, i) => { const o = s.userData.o, a = o.a + t * o.sp; s.position.set(Math.cos(a) * o.d, o.y + Math.sin(t + i) * 0.3, Math.sin(a) * o.d); s.rotation.set(o.rx + t * 0.4, o.ry + t * 0.3, 0); s.scale.setScalar(0.7); }));

  // Төрт арал — төрт мәселе
  const isl = add('islands', new THREE.Group());
  [[-4.5, -1, cup()], [-1.5, 2.5, book()], [1.8, -1.8, flask()], [4.6, 1.6, medal()]].forEach(([x, z, o], i) => {
    const rock = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.25, 0.8, 7), clay(C.rock, { flat: true, rough: 0.95 })); rock.castShadow = rock.receiveShadow = true; rock.position.set(x, 0.2, z); isl.add(rock);
    o.position.set(x, 1.0, z); o.userData.i = i; isl.add(o);
  });
  S.onFrame(t => isl.children.forEach(o => { if (o.userData.i != null) { o.rotation.y = t * 0.5 + o.userData.i; o.position.y = 1.0 + Math.sin(t * 1.2 + o.userData.i) * 0.12; } }));

  // Бір терезе — платформа экраны
  const win = add('window', new THREE.Group());
  const body = roundedBox(5.2, 3.6, 0.3, C.ink, 0.16); win.add(body);
  const scr = roundedBox(4.85, 3.25, 0.05, C.cream, 0.06); scr.position.z = 0.16; win.add(scr);
  const top = roundedBox(4.85, 0.34, 0.06, C.red, 0.06); top.position.set(0, 1.45, 0.18); win.add(top);
  [[-1.6, 0.55, C.red], [0, 0.55, C.teal], [1.6, 0.55, C.brass]].forEach(([x, y, c]) => { const k = roundedBox(1.4, 0.9, 0.06, c, 0.06); k.position.set(x, y, 0.2); win.add(k); });
  [0.9, 1.6, 1.1, 2.0, 1.4, 1.8].forEach((h, i) => { const b = roundedBox(0.42, h * 0.45, 0.06, i % 2 ? C.ink : C.red, 0.04); b.position.set(-1.9 + i * 0.62, -1.3 + h * 0.225, 0.2); win.add(b); });
  win.position.y = 2.6;

  // Басқару циклі: 5 белгі сақинада
  const cyc = add('cycle', new THREE.Group());
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.05, 8, 128), clay(C.cream)); ring.rotation.x = Math.PI / 2; ring.position.y = 1.6; cyc.add(ring);
  for (let i = 0; i < 5; i++) {
    const mt = new THREE.MeshStandardMaterial({ map: numberTexture('0' + (i + 1), i === 4 ? '#e2432a' : '#f7f2e8', i === 4 ? '#f7f2e8' : '#17191c'), roughness: 0.8 });
    const m = clay(i === 4 ? C.red : C.cream);
    const tok = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), [m, m, m, m, mt, m]); tok.castShadow = true; tok.userData.i = i; cyc.add(tok);
  }
  S.onFrame(t => cyc.children.forEach(o => { if (o.userData.i != null) { const a = o.userData.i / 5 * Math.PI * 2 + t * 0.18; o.position.set(Math.cos(a) * 4.2, 1.6 + Math.sin(t * 1.5 + o.userData.i) * 0.15, Math.sin(a) * 4.2); o.lookAt(camera.position.x, 1.6, camera.position.z); } }));

  // Рөлдер: бес адам
  const roles = add('roles', new THREE.Group());
  [C.red, C.teal, C.brass, C.ink, C.sky].forEach((c, i) => { const p = person(c); const a = -0.9 + i * 0.45; p.position.set(Math.sin(a) * 4.6, 0.2, Math.cos(a) * 4.6 - 3.2); p.lookAt(0, 0.2, -3.2); p.userData.i = i; roles.add(p); });
  S.onFrame(t => roles.children.forEach(p => { p.position.y = 0.2 + Math.abs(Math.sin(t * 2 + p.userData.i)) * 0.15; }));

  // Тұғыр
  const pod = add('podium', new THREE.Group());
  pod.add(podium()); const pc = cup(); pc.position.y = 1.5; pod.add(pc);
  S.onFrame(t => { pc.rotation.y = t * 0.6; });

  // Тарату: көп кішкентай маяк
  const net = add('network', new THREE.Group()); const r2 = rng(9);
  for (let i = 0; i < 9; i++) {
    const m = lighthouse(); m.scale.setScalar(0.3); const a = i / 9 * Math.PI * 2 + 0.3, d = 6.5 + r2() * 3;
    m.position.set(Math.cos(a) * d, 0, Math.sin(a) * d - 2); m.userData.delay = i * 0.12; net.add(m);
  }
  S.onFrame(t => net.children.forEach((m, i) => { m.userData.beam.rotation.y = t * 0.6 + i; m.userData.beamMat.uniforms.uI.value = 0.5 * Math.min(1, Math.max(0, net.userData.vis * 2 - m.userData.delay * 2)); }));

  // ===== Кадрлар =====
  const SHOTS = [
    { show: ['lh'], cam: [10, 4.6, 14], look: [-2.6, 2.6, 0], fixed: true },
    { show: ['chaos'], cam: [0, 4.5, 13], look: [0, 3.2, 0] },
    { show: ['islands'], cam: [-1, 9, 18], look: [-2.2, 0.6, 0] },
    { show: ['window', 'chaos'], cam: [0, 3.2, 12.5], look: [0, 2.6, 0], merge: true },
    { show: ['cycle', 'lh'], cam: [0, 9.5, 19], look: [-1.2, 2.4, 0] },
    { show: ['window', 'roles'], cam: [2, 3.6, 13], look: [0, 2.0, -1] },
    { show: ['window'], cam: [-1.2, 3.2, 14.5], look: [-1.2, 2.4, 0] },
    { show: ['podium', 'roles'], cam: [0, 4.4, 15], look: [-0.8, 1.3, -1] },
    { show: ['lh', 'network'], cam: [0, 11, 20], look: [0, 1.5, -2] },
    { show: ['lh'], cam: [-5, 3.4, 13], look: [-3.4, 3.6, 0], fixed: true },
  ];
  let cur = 0, k = 1;
  const from = { cam: new THREE.Vector3(...SHOTS[0].cam), look: new THREE.Vector3(...SHOTS[0].look) }, look = new THREE.Vector3(...SHOTS[0].look);
  camera.position.copy(from.cam);
  function go(i) { cur = Math.max(0, Math.min(SHOTS.length - 1, i)); from.cam.copy(camera.position); from.look.copy(look); k = S.reduce ? 1 : 0; }
  const toC = new THREE.Vector3(), toL = new THREE.Vector3();
  let mx = 0, tx = 0; addEventListener('pointermove', e => { tx = e.clientX / innerWidth - 0.5; }, { passive: true });
  S.onFrame((t, dt) => {
    const sh = SHOTS[cur]; k = Math.min(1, k + dt / 1.6); const e = ease(k);
    toC.set(...sh.cam); toL.set(...sh.look);
    if (camera.aspect < 1) { toC.multiplyScalar(1.45); toL.x = 0; }
    else if (!sh.fixed) { toC.x -= 3.4; toL.x -= 3.4; }
    mx = lerp(mx, tx, 0.04);
    camera.position.lerpVectors(from.cam, toC, e); camera.position.x += mx * 1.5 + Math.sin(t * 0.2) * 0.3;
    look.lerpVectors(from.look, toL, e); camera.lookAt(look);
    for (const key in G) {
      const o = G[key], want = sh.show.includes(key) ? 1 : 0;
      o.userData.vis = lerp(o.userData.vis, want, S.reduce ? 1 : 0.07);
      const v = o.userData.vis; o.visible = v > 0.01; o.scale.setScalar(Math.max(0.0001, key === 'chaos' && sh.merge ? 1 : ease(Math.min(1, v))));
    }
    // 4-слайд: парақтар экранға сіңеді
    if (sh.merge) chaos.children.forEach((s, i) => { s.position.lerp(new THREE.Vector3(-1.9 + (i % 6) * 0.76, 3.8 - Math.floor(i / 6) * 0.5, 0.3), Math.min(1, k * 1.2)); s.scale.setScalar(0.7 * (1 - e) + 0.0001); });
  });
  return { go };
}
try {
  const c = document.getElementById('stage-3d');
  if (c) { window.Stage3D = build(c); window.dispatchEvent(new Event('stage3d-ready')); }
} catch (e) { console.warn('3D іске қосылмады', e); }

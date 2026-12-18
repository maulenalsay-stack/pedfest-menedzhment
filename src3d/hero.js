// Басты бет: 1) маяк пен теңіз, айналасында төрт бағыттың белгісі; 2) «шашыраңқы парақтар → бір терезе» көрінісі.
import { THREE, C, createStage, lighthouse, sea, cup, book, flask, medal, sheet, roundedBox, clay, rng, lerp, ease } from './world.js';

function heroScene(canvas) {
  const S = createStage(canvas, { fov: 32, fog: [0x2a4652, 18, 46], sky: 0xffe7c4, ground: 0x1d3a44, hemi: 1.0, sun: 2.4, sunColor: 0xffc99a, exposure: 1.1 });
  const { scene, camera } = S;
  S.sun.position.set(-8, 9, 6);
  const lh = lighthouse(); scene.add(lh);
  const water = sea(80, 100); water.position.y = 0.05; scene.add(water);
  S.onFrame(t => water.userData.update(t));
  const { beam, beamMat } = lh.userData;
  S.onFrame(t => { beam.rotation.y = t * 0.55; beamMat.uniforms.uI.value = 0.95 + Math.sin(t * 2.2) * 0.08; });
  // Төрт бағыт
  const mods = [
    { key: 'olymp', obj: cup(), r: 4.6, y: 3.4, s: 0.9 },
    { key: 'contest', obj: medal(), r: 4.9, y: 2.3, s: 1.05 },
    { key: 'project', obj: flask(), r: 4.4, y: 1.8, s: 1.0 },
    { key: 'teacher', obj: book(), r: 5.0, y: 3.0, s: 1.5 },
  ];
  const labels = document.querySelectorAll('[data-orbit]');
  mods.forEach((m, i) => { m.obj.scale.setScalar(m.s); m.a0 = i / mods.length * Math.PI * 2 + 0.5; scene.add(m.obj); m.el = [...labels].find(l => l.dataset.orbit === m.key); });
  S.onFrame(t => mods.forEach((m, i) => {
    const a = m.a0 + t * 0.12;
    m.obj.position.set(Math.cos(a) * m.r, m.y + Math.sin(t * 1.3 + i) * 0.18, Math.sin(a) * m.r);
    m.obj.rotation.y = t * 0.6 + i;
    if (m.el) S.project(m.obj, m.el, 1.25);
  }));
  // Камера: баяу айналу + тінтуір параллаксы
  const target = new THREE.Vector3(0, 2.9, 0); let mx = 0, my = 0, tx = 0, ty = 0;
  addEventListener('pointermove', e => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; }, { passive: true });
  S.onFrame((t, dt) => {
    mx = lerp(mx, tx, 0.04); my = lerp(my, ty, 0.04);
    const wide = camera.aspect > 1.2, R = wide ? 18 : 24, a = -0.35 + mx * 0.5 + Math.sin(t * 0.08) * 0.12;
    camera.position.set(Math.sin(a) * R, 3.6 - my * 1.6, Math.cos(a) * R);
    target.x = 0; camera.lookAt(target);
  });
}

function ideaScene(canvas) {
  const S = createStage(canvas, { fov: 30, hemi: 1.25, sun: 2.0, exposure: 1.05 });
  const { scene, camera } = S;
  camera.position.set(0, 1.2, 14); camera.lookAt(0, 0.2, 0);
  const r = rng(3), N = 26, sheets = [];
  for (let i = 0; i < N; i++) {
    const s = sheet(); scene.add(s);
    const a = r() * Math.PI * 2, d = 2.8 + r() * 3.4;
    s.userData.from = { p: new THREE.Vector3(Math.cos(a) * d * 1.4, (r() - 0.5) * 5, Math.sin(a) * d * 0.6 - 1), rot: new THREE.Euler(r() * 6, r() * 6, r() * 6) };
    const col = i % 6, row = Math.floor(i / 6) % 4, layer = Math.floor(i / 24);
    s.userData.to = { p: new THREE.Vector3(-1.55 + col * 0.62, 1.15 - row * 0.78, 0.35 + layer * 0.05), rot: new THREE.Euler(0, 0, 0) };
    s.scale.setScalar(0.6); sheets.push(s);
  }
  // «Бір терезе» — платформа экраны
  const frame = new THREE.Group(); scene.add(frame);
  const body = roundedBox(4.6, 3.4, 0.3, C.ink, 0.16); frame.add(body);
  const screen = roundedBox(4.25, 3.05, 0.05, C.cream, 0.06); screen.position.z = 0.16; frame.add(screen);
  const bar = roundedBox(4.25, 0.32, 0.06, C.red, 0.06); bar.position.set(0, 1.37, 0.18); frame.add(bar);
  const stand = roundedBox(0.5, 1.2, 0.3, C.ink, 0.1); stand.position.set(0, -2.1, -0.2); frame.add(stand);
  const foot = roundedBox(2.2, 0.18, 1.1, C.ink, 0.08); foot.position.set(0, -2.7, 0); frame.add(foot);
  frame.position.y = 0.3;
  let p = 0, pt = 0;
  const sec = canvas.closest('[data-scroll]') || canvas;
  function onScroll() { const b = sec.getBoundingClientRect(); pt = Math.min(1, Math.max(0, (innerHeight * 0.85 - b.top) / (b.height * 0.75))); }
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  if (S.reduce) p = pt = 1;
  const q = new THREE.Quaternion(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion();
  S.onFrame(t => {
    p = lerp(p, pt, 0.06); const k = ease(p);
    sheets.forEach((s, i) => {
      const f = s.userData.from, to = s.userData.to;
      const drift = (1 - k) * 0.25;
      s.position.lerpVectors(f.p, to.p, k); s.position.y += Math.sin(t * 0.9 + i) * drift;
      q0.setFromEuler(new THREE.Euler(f.rot.x + t * 0.2 * (1 - k), f.rot.y + t * 0.15 * (1 - k), f.rot.z)); q1.setFromEuler(to.rot);
      q.slerpQuaternions(q0, q1, k); s.quaternion.copy(q);
    });
    frame.scale.setScalar(0.6 + k * 0.4); frame.position.z = lerp(-3, 0, k);
    body.material.opacity = 1; frame.rotation.y = Math.sin(t * 0.4) * 0.12 * (1 - k * 0.5);
    frame.visible = k > 0.02;
    const el = document.querySelector('[data-idea-k]'); if (el) el.style.setProperty('--k', k.toFixed(3));
  });
}

function boot() {
  const h = document.getElementById('hero-3d'); if (h) heroScene(h);
  const i = document.getElementById('idea-3d'); if (i) ideaScene(i);
  document.documentElement.classList.add('has-3d');
}
try { boot(); } catch (e) { console.warn('3D іске қосылмады', e); document.documentElement.classList.add('no-3d'); }

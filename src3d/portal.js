// Портал: жеңімпаздар тұғыры, кубок, медальдар және кішкентай маяк.
import { THREE, C, createStage, podium, cup, medal, book, flask, lighthouse, lerp } from './world.js';

function portalScene(canvas) {
  const S = createStage(canvas, { fov: 30, hemi: 1.3, sun: 2.3, exposure: 1.05, sky: 0xfff6e6, ground: 0xcfc4ae });
  const { scene, camera } = S;
  const g = new THREE.Group(); scene.add(g);
  const pod = podium(); g.add(pod);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 64), new THREE.ShadowMaterial({ opacity: 0.18 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const c1 = cup(); c1.scale.setScalar(0.95); c1.position.set(0, 1.5, 0); g.add(c1);
  const m2 = medal(C.silver); m2.position.set(-1.65, 1.75, 0.1); m2.scale.setScalar(0.85); g.add(m2);
  const m3 = medal(C.bronze); m3.position.set(1.65, 1.45, 0.1); m3.scale.setScalar(0.85); g.add(m3);
  const bk = book(); bk.position.set(-3.1, 0.15, 0.9); bk.rotation.y = 0.6; bk.scale.setScalar(0.8); g.add(bk);
  const fl = flask(); fl.position.set(3.1, 0, 0.8); fl.scale.setScalar(0.75); g.add(fl);
  const lh = lighthouse(); lh.scale.setScalar(0.32); lh.position.set(-3.4, 0.1, -2.4); g.add(lh);
  lh.userData.beam.visible = false;
  let tx = 0, mx = 0;
  addEventListener('pointermove', e => { tx = e.clientX / innerWidth - 0.5; }, { passive: true });
  S.onFrame(t => {
    mx = lerp(mx, tx, 0.05);
    g.rotation.y = Math.sin(t * 0.25) * 0.35 + mx * 0.5;
    c1.position.y = 1.5 + Math.sin(t * 1.4) * 0.06; c1.rotation.y = t * 0.5;
    m2.rotation.y = Math.sin(t * 1.1) * 0.6; m3.rotation.y = Math.sin(t * 1.1 + 1) * 0.6;
    m2.position.y = 1.75 + Math.sin(t * 1.3 + 1) * 0.08; m3.position.y = 1.45 + Math.sin(t * 1.3 + 2) * 0.08;
    const wide = camera.aspect > 1.1;
    camera.position.set(0, wide ? 3.6 : 4.2, wide ? 11.5 : 12.5); camera.lookAt(0, 1.2, 0);
  });
}
try { const c = document.getElementById('portal-3d'); if (c) portalScene(c); } catch (e) { console.warn('3D іске қосылмады', e); }

// Live 3D Amphiclean rover for the framework cover (same model, materials and lights as the 3D cover page).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const stage = document.getElementById('r3'), cv = document.getElementById('r3c');
const base = stage.dataset.base || './';
const still = /[?&]still\b/.test(location.search);
const reduce = still || matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const dark = document.documentElement.classList.contains('dark');

const EXP = { hull: { k: .45 }, inside: { up: 150, k: .55 }, deck: { up: 250, k: .3 }, floats: { out: 200, up: 20, k: .25 }, rear: { x: 40, out: 150, upC: 210, k: .45 }, front: { x: -30, out: 150, upC: 190, k: .45 }, arm: { x: -150, up: 200, k: .5 }, basket: { up: 330, k: .45 }, cabin: { x: 80, up: 400, k: .5 }, shark: { x: -170, up: 50, out: 40, k: .5 } };
const MAT = {
  print: { color: 0x17181b, roughness: .4, specularIntensity: .8, sheen: .3, sheenRoughness: .55, sheenColor: 0xa0a6ae },
  red: { color: 0xe0281c, roughness: .32, clearcoat: .6, clearcoatRoughness: .22 },
  JGA25: { color: 0xb9bfc5, roughness: .32, metalness: 1 }, RS385: { color: 0xc3c8cd, roughness: .28, metalness: 1 },
  Tyre: { color: 0x141516, roughness: .82, sheen: .4, sheenRoughness: .8, sheenColor: 0x3a3a3a },
  Axle: { color: 0xd4d8dc, roughness: .2, metalness: 1 }, Prop: { color: 0xd1a865, roughness: .26, metalness: 1 },
  EPS: { color: 0xf4f3f0, roughness: .92 }
};

async function gz(url) {
  const res = await fetch(url); if (!res.ok) throw new Error(url);
  return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

try {
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: still });
  renderer.setPixelRatio(still ? 2 : Math.min(devicePixelRatio || 1, 2));
  renderer.setClearColor(0, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = dark ? 1.05 : 1.12;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = dark ? .5 : .6; scene.environmentRotation.set(0, -.8, 0); pm.dispose();

  const [meta, cmeta, ab, cb] = await Promise.all([
    fetch(base + 'models/rover.json').then(r => r.json()), fetch(base + 'models/cages.json').then(r => r.json()),
    gz(base + 'models/rover.dat'), gz(base + 'models/cages.dat')]);

  const root = new THREE.Group(), model = new THREE.Group(); root.add(model); scene.add(root);
  const box = new THREE.Box3(), V = a => new THREE.Vector3().fromArray(a), P = [];
  function add(geo, kind, mn, mx, cat, side, id) {
    const mesh = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ ...MAT[kind], side: THREE.DoubleSide }));
    for (let a = 0; a < 3; a++) { mesh.position.setComponent(a, mn[a]); mesh.scale.setComponent(a, (mx[a] - mn[a]) || 1e-3) }
    mesh.castShadow = mesh.receiveShadow = true;
    const holder = new THREE.Group(); holder.add(mesh); model.add(holder);
    P.push({ id, cat, side, c: mn.map((v, a) => (v + mx[a]) / 2), holder, ex: new THREE.Vector3() });
  }
  for (const p of meta.pieces) {
    box.expandByPoint(V(p.mn)).expandByPoint(V(p.mx));
    if (p.bought === 'EPS' || /^PontoonCage_/.test(p.id)) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Uint16Array(ab.slice(p.op, p.op + p.nv * 6)), 3, true));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(ab.slice(p.on, p.on + p.nv * 3)), 3, true));
    g.setIndex(new THREE.BufferAttribute(p.i32 ? new Uint32Array(ab.slice(p.oi, p.oi + p.nt * 12)) : new Uint16Array(ab.slice(p.oi, p.oi + p.nt * 6)), 1));
    add(g, p.bought || (p.red ? 'red' : 'print'), p.mn, p.mx, p.cat, p.side, p.id);
  }
  for (const c of cmeta) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Uint16Array(cb.slice(c.op, c.op + c.nv * 6)), 3, true));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(cb.slice(c.oi, c.oi + c.nt * 12)), 1));
    g.computeVertexNormals();
    add(g, c.id.startsWith('Foam') ? 'EPS' : 'print', c.mn, c.mx, 'floats', /Left/.test(c.id) ? 'L' : 'R', c.id);
  }
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.9, 4.6), toneMapped: false });
  const lamps = new THREE.Group(), screen = new THREE.Group();
  for (const z of [1, -1]) for (const [x, y, zz] of [[31.5, 92.5, 79.5], [21, 92, 68.5]]) { const l = new THREE.Mesh(new THREE.SphereGeometry(3.6, 24, 12), glow); l.position.set(x, y, zz * z); lamps.add(l) }
  { const s = new THREE.Mesh(new THREE.PlaneGeometry(36, 80), new THREE.MeshPhysicalMaterial({ color: 0x0d1a26, emissive: 0x2c5a7a, emissiveIntensity: .9, roughness: .05, clearcoat: 1 })); s.rotation.x = -Math.PI / 2; s.position.set(395, 263.6, 0); screen.add(s) }
  model.add(lamps, screen);

  const cc = {};
  for (const o of P) { const q = cc[o.cat] || (cc[o.cat] = { s: new THREE.Vector3(), n: 0 }); q.s.add(V(o.c)); q.n++ }
  for (const o of P) {
    const e = EXP[o.cat] || { k: .4 }, mid = cc[o.cat].s.clone().divideScalar(cc[o.cat].n), sg = o.side === 'L' ? 1 : o.side === 'R' ? -1 : 0;
    o.ex.set(e.x || 0, (e.up || 0) + (sg ? 0 : (e.upC || 0)), (e.out || 0) * sg).add(V(o.c).sub(mid).multiplyScalar(e.k));
  }
  // ---- joints: arm (yaw > shoulder > elbow > wrist), basket tip hinge, wheels ----
  function joint(parent, x, y, z) { const g = new THREE.Group(), inner = new THREE.Group(); g.position.set(x, y, z); inner.position.set(-x, -y, -z); g.add(inner); parent.add(g); return { g, inner } }
  const J = {}; J.yaw = joint(model, 75, 0, 0); J.sh = joint(J.yaw.inner, 75, 185, 0); J.el = joint(J.sh.inner, -75, 185, 0); J.wr = joint(J.el.inner, -108, 36, 0); J.tip = joint(model, 0, 155, -146); J.jaw = joint(J.wr.inner, -115, 46, 0);
  const put = (re, j) => { for (const o of P) if (o.id && re.test(o.id)) j.inner.add(o.holder) };
  put(/^(YawPedestalHousing|YawRotorShoulderSaddle|YawShoulderOrangeArc|YawTrimRing|ShoulderAccent)/, J.yaw);
  put(/^(UpperArmRibbedLink|ElbowAccent)/, J.sh);
  put(/^(ForearmRibbedLink|GripperServoMount)/, J.el);
  put(/^CurvedLoaderScoop/, J.wr); put(/^ClampingThumbJaw/, J.jaw);
  put(/^(PerforatedCollectionBasket|BasketCaptureClip|RemovableOffsetTipCradle|UprightLatchMoving|TipShaftSealCarrier)/, J.tip);
  const wheels = []; for (const o of P) if (/^Wheel_/.test(o.id || '')) { const w = joint(model, o.c[0], o.c[1], o.c[2]); w.inner.add(o.holder); wheels.push(w.g) }
  const sharkEx = new THREE.Vector3(EXP.shark.x, EXP.shark.up, 0), cabinEx = new THREE.Vector3(EXP.cabin.x, EXP.cabin.up, 0);

  const c = box.getCenter(new THREE.Vector3()); model.position.set(-c.x, -box.min.y, -c.z);
  const size = box.getSize(new THREE.Vector3()), R = size.length() / 2, H = size.y;

  const key = new THREE.DirectionalLight(0xfff6ec, 2.8); key.position.set(-R * 1.3, R * 2.6, R * 1.4); key.castShadow = true;
  key.shadow.mapSize.set(coarse ? 2048 : 4096, coarse ? 2048 : 4096); key.shadow.radius = 8; key.shadow.bias = -.0005; key.shadow.normalBias = 1.2;
  Object.assign(key.shadow.camera, { left: -R * 2, right: R * 2, top: R * 2, bottom: -R * 2, near: R * .5, far: R * 7 }); key.shadow.camera.updateProjectionMatrix();
  const rim = new THREE.DirectionalLight(0xc4d2ff, 1.8); rim.position.set(R * 1.4, R * 1.2, -R * 1.6);
  const kick = new THREE.DirectionalLight(0xff3a2a, dark ? 1.6 : .9); kick.position.set(-R * 1.8, R * .5, -R * 1.2);
  const fill = new THREE.DirectionalLight(0xffffff, dark ? .6 : .9); fill.position.set(R * 1.6, R * .4, R * 1.3);
  scene.add(key, rim, kick, fill);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(R * 10, R * 10), new THREE.ShadowMaterial({ opacity: dark ? .55 : .22 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const cam = new THREE.PerspectiveCamera(26, 1, R * .05, R * 40);
  const target = new THREE.Vector3(0, H * .3, 0);
  const controls = new OrbitControls(cam, cv);
  Object.assign(controls, { enableDamping: true, dampingFactor: .08, enablePan: false, enableZoom: false, rotateSpeed: .7, minPolarAngle: .35, maxPolarAngle: 1.45, autoRotateSpeed: .6 });
  controls.target.copy(target);
  controls.touches = { ONE: coarse ? null : THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };

  const S = { E: 0, zoom: 1, active: false, idleAt: 0, ys: 0, sh: 0, el: 0, wr: 0, tip: 0, jaw: -.9, amp: 0, ph: 0, spin: true }, TW = [];
  const io = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  function tw(o, k, to, d, delay = 0, keep = false) { if (!keep) for (let i = TW.length - 1; i >= 0; i--) if (TW[i].o === o && TW[i].k === k) TW.splice(i, 1); if (reduce) { o[k] = to; return } TW.push({ o, k, from: null, to, d, t0: performance.now() + delay }) }

  const HOME = { az: -38 * Math.PI / 180, el: 15 * Math.PI / 180 };
  let dist = 1;
  function place(az, el) { cam.position.set(Math.sin(az) * Math.cos(el) * dist, Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist).add(target); cam.lookAt(target) }
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / h;
    const vf = cam.fov * Math.PI / 360, hf = Math.atan(Math.tan(vf) * cam.aspect);
    dist = R * .6 / Math.sin(Math.min(vf, hf)) * S.zoom; cam.near = dist * .03; cam.far = dist * 12; cam.updateProjectionMatrix();
    const off = cam.position.clone().sub(target); if (off.lengthSq() > 0) cam.position.copy(target).add(off.setLength(dist));
  }
  resize(); new ResizeObserver(resize).observe(stage);
  const camQ = new URLSearchParams(location.search).get('cam');
  if (camQ) { const [a, e, z, x, y, zz] = camQ.split(',').map(Number); target.set(x - c.x, y - box.min.y, zz - c.z); controls.target.copy(target); S.zoom = z; resize(); HOME.az = a * Math.PI / 180; HOME.el = e * Math.PI / 180 }

  const apart = document.getElementById('r3apart');
  let isApart = false;
  function setApart(on) { isApart = on; if (apart) { apart.setAttribute('aria-pressed', String(on)); apart.textContent = on ? 'Put it together' : 'Take it apart' } tw(S, 'E', on ? 1 : 0, 1100); tw(S, 'zoom', on ? 1.6 : 1, 1100); if (on) { setPose(0); setDrive(false) } }
  if (apart) apart.onclick = () => setApart(!isApart);
  // Stage 2: real servo moves. Yaw turns the arm to the basket; the jaw grabs and releases.
  // 0 pickup (down, jaw open) · 1 deposit (grab, lift, turn, tip, release) · 2 parked (jaw shut, folded) · 3 side-tip (parked + basket tips)
  const UP = { sh: -1.576, el: .70, wr: .876 }, OPEN = -.9;
  const PK = ['ys', 'sh', 'el', 'wr', 'tip', 'jaw'];
  let poseNow = 0;
  function plan(i) {
    const st = [], turned = Math.abs(S.ys) > .05, tipped = Math.abs(S.tip) > .02;
    const unTip = () => { if (tipped) st.push([{ tip: 0 }, 900]) };
    const home = () => { if (turned) { st.push([{ ...UP, jaw: 0 }, 700]); st.push([{ ys: 0 }, 1300]) } };
    const fold = () => { st.push([{ jaw: 0 }, 350]); st.push([{ sh: -.55, el: .35, wr: .3 }, 750]); st.push([{ el: 1.2, wr: .8 }, 850]) };
    if (i === 0) { unTip(); home(); st.push([{ sh: 0, el: 0, wr: 0, jaw: OPEN }, 1300]) }
    if (i === 1) { unTip(); if (!turned) { st.push([{ jaw: 0 }, 450]); st.push([{ ...UP }, 1200]); st.push([{ ys: Math.PI }, 1400]) } st.push([{ wr: UP.wr + .9, jaw: OPEN }, 700]) }
    if (i === 2) { unTip(); home(); fold() }
    if (i === 3) { if (poseNow !== 2 || turned) { home(); fold() } st.push([{ tip: -1.1 }, 1100]) }
    return st;
  }
  function setPose(i) {
    if (i < 0 || i > 3) return; if (isApart && i) setApart(false);
    for (let k = TW.length - 1; k >= 0; k--) if (TW[k].o === S && PK.includes(TW[k].k)) TW.splice(k, 1);
    let t = 0; for (const [to, d] of plan(i)) { for (const k in to) tw(S, k, to[k], d, t, true); t += d }
    poseNow = i; S.idleAt = performance.now() + t;
  }
  const spinBtn = document.getElementById('r3spin'), driveBtn = document.getElementById('r3drive');
  let driving = false;
  function setSpin(on) { S.spin = on; if (spinBtn) spinBtn.setAttribute('aria-pressed', String(on)) }
  function setDrive(on) { driving = on; if (driveBtn) { driveBtn.setAttribute('aria-pressed', String(on)); driveBtn.textContent = on ? 'Stop' : 'Drive' } tw(S, 'amp', on ? 1 : 0, on ? 1400 : 1100); if (on && isApart) setApart(false) }
  if (spinBtn) spinBtn.onclick = () => setSpin(!S.spin);
  if (driveBtn) driveBtn.onclick = () => setDrive(!driving);
  { const qp = +(new URLSearchParams(location.search).get('pose') || 0); if (qp) { for (const [to] of plan(qp)) Object.assign(S, to); poseNow = qp } }
  window.amphRover = { pose: setPose, spin: setSpin, drive: setDrive };
  window.dispatchEvent(new Event('amph:ready'));
  controls.addEventListener('start', () => { S.active = true }); controls.addEventListener('end', () => { S.active = false; S.idleAt = performance.now() });
  const hint = document.getElementById('r3hint'); if (hint && coarse) hint.textContent = 'Turn with two fingers';

  let t0 = performance.now(), intro = !reduce, fromAz = HOME.az + 2.1, fromEl = HOME.el + .25;
  const ease = x => 1 - Math.pow(1 - x, 4);
  place(intro ? fromAz : HOME.az, intro ? fromEl : HOME.el); controls.enabled = !intro;
  cv.addEventListener('dblclick', () => { intro = true; t0 = performance.now(); fromAz = Math.atan2(cam.position.x - target.x, cam.position.z - target.z); fromEl = Math.asin(Math.max(-1, Math.min(1, (cam.position.y - target.y) / cam.position.distanceTo(target)))); controls.enabled = false });

  // ---- arrows pointing at the rover's parts; they follow the model as it turns and moves ----
  const svgNS = 'http://www.w3.org/2000/svg', tagBox = document.createElement('div'), tsvg = document.createElementNS(svgNS, 'svg');
  tagBox.className = 'tags'; tagBox.setAttribute('aria-hidden', 'true'); tagBox.appendChild(tsvg); stage.appendChild(tagBox);
  const tags = [['Arm · 4 servos', J.sh.inner, [0, 200, 0]], ['Scoop & jaw', J.wr.inner, [-140, 22, 0]], ['Basket', J.tip.inner, [206, 222, 0]],
    ['Wheels', model, [88, 43, 157]], ['Propellers', model, [518, 48, 100]], ['Floats', model, [300, 110, 204]]]
    .map(([text, parent, p]) => { const a = new THREE.Object3D(); a.position.fromArray(p); parent.add(a); const el = document.createElement('div'); el.className = 'tag'; el.textContent = text; tagBox.appendChild(el);
      const ln = document.createElementNS(svgNS, 'path'), dot = document.createElementNS(svgNS, 'circle'); dot.setAttribute('r', '3'); tsvg.append(ln, dot); return { a, el, ln, dot, x: null, y: null, w: 0, h: 0 } });
  const wp = new THREE.Vector3(), cp = new THREE.Vector3();
  function drawTags() {
    const w = stage.clientWidth, h = stage.clientHeight, vis = Math.max(0, 1 - S.E * 4); tagBox.style.opacity = vis; if (!vis) return;
    cp.copy(target).project(cam); const cx = (cp.x + 1) / 2 * w, cy = (1 - cp.y) / 2 * h;
    for (const t of tags) {
      if (!t.w) { t.w = t.el.offsetWidth; t.h = t.el.offsetHeight }
      t.a.getWorldPosition(wp); wp.project(cam); t.ax = (wp.x + 1) / 2 * w; t.ay = (1 - wp.y) / 2 * h;
      let dx = t.ax - cx, dy = t.ay - cy; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
      t.lx = t.ax + dx * (56 + t.w / 2) - t.w / 2; t.ly = t.ay + dy * 40 - t.h / 2;
    }
    const fit = t => { t.lx = Math.max(4, Math.min(w - t.w - 4, t.lx)); t.ly = Math.max(4, Math.min(h - t.h - 4, t.ly));
      if (t.ly < 190 && t.ly + t.h > 90 && t.lx < 340) t.lx = 340; if (t.lx + t.w > 500 && t.ly < 200) t.ly = 200 };
    for (let it = 0; it < 6; it++) {
      for (const t of tags) fit(t);
      for (let i = 0; i < tags.length; i++) for (let j = i + 1; j < tags.length; j++) {
        const A = tags[i], B = tags[j], ox = Math.min(A.lx + A.w, B.lx + B.w) - Math.max(A.lx, B.lx) + 8, oy = Math.min(A.ly + A.h, B.ly + B.h) - Math.max(A.ly, B.ly) + 6;
        if (ox > 0 && oy > 0) { if (ox < oy * 2.5) { const s2 = A.lx < B.lx ? -1 : 1; A.lx += s2 * ox / 2; B.lx -= s2 * ox / 2 } else { const s2 = A.ly < B.ly ? -1 : 1; A.ly += s2 * oy / 2; B.ly -= s2 * oy / 2 } }
      }
    }
    for (const t of tags) {
      fit(t); t.x = t.x === null ? t.lx : t.x + (t.lx - t.x) * .16; t.y = t.y === null ? t.ly : t.y + (t.ly - t.y) * .16;
      t.el.style.transform = 'translate(' + t.x.toFixed(1) + 'px,' + t.y.toFixed(1) + 'px)';
      const ex = Math.max(t.x, Math.min(t.x + t.w, t.ax)), ey = Math.max(t.y, Math.min(t.y + t.h, t.ay));
      t.ln.setAttribute('d', 'M' + ex.toFixed(1) + ',' + ey.toFixed(1) + 'L' + t.ax.toFixed(1) + ',' + t.ay.toFixed(1)); t.dot.setAttribute('cx', t.ax.toFixed(1)); t.dot.setAttribute('cy', t.ay.toFixed(1));
    }
  }
  const tmp = new THREE.Vector3(); let zPrev = S.zoom, last = 0, frames = 0;
  let visible = true; new IntersectionObserver(([e]) => visible = e.isIntersecting).observe(stage);
  stage.classList.add('ready');
  renderer.setAnimationLoop(now => {
    const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
    if (!still && (!visible || document.hidden)) return;
    for (let i = TW.length - 1; i >= 0; i--) { const x = TW[i]; if (now < x.t0) continue; if (x.from === null) x.from = x.o[x.k]; const k = Math.min(1, (now - x.t0) / x.d); x.o[x.k] = x.from + (x.to - x.from) * io(k); if (k >= 1) TW.splice(i, 1) }
    if (Math.abs(S.zoom - zPrev) > 1e-4) { cam.position.sub(controls.target).multiplyScalar(S.zoom / zPrev).add(controls.target); zPrev = S.zoom; dist = cam.position.distanceTo(target) }
    for (const o of P) o.holder.position.copy(tmp.copy(o.ex).multiplyScalar(S.E));
    J.yaw.g.rotation.y = S.ys; J.sh.g.rotation.z = S.sh; J.el.g.rotation.z = S.el; J.wr.g.rotation.z = S.wr; J.tip.g.rotation.x = S.tip; J.jaw.g.rotation.z = S.jaw;
    if (S.amp > 1e-4 || driving) S.ph += dt * .85;
    const dx = 150 * S.amp * Math.sin(S.ph); root.position.x = dx; root.position.y = 1.2 * S.amp * Math.abs(Math.sin(S.ph * 6));
    root.rotation.z = -.012 * S.amp * Math.cos(S.ph); for (const w of wheels) w.rotation.z = -dx / 42.5;
    lamps.position.copy(sharkEx).multiplyScalar(S.E); screen.position.copy(cabinEx).multiplyScalar(S.E);
    if (intro) {
      const k = Math.min(1, (now - t0) / 1800), e = ease(k);
      place(fromAz + (HOME.az - fromAz) * e, fromEl + (HOME.el - fromEl) * e);
      if (k >= 1) { intro = false; controls.enabled = true }
    } else { controls.autoRotate = S.spin && !reduce && !S.active && now - S.idleAt > 2500; controls.update(dt) }
    renderer.render(scene, cam); drawTags();
    if (++frames === 3) document.documentElement.dataset.r3 = 'ready';
  });
} catch (e) { console.error(e); stage.classList.add('nogl') }

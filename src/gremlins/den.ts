// Gremlin Den — framework-agnostic (ported from the skill's reference gremlin.js).
// Usage:
//   const den = createDen(THREE, canvasEl); den.spawn(); den.setEnergy(1.5); den.dispose();
// The caller owns the render loop's lifecycle: pause() when the pane is hidden,
// resume() when it returns, dispose() on unmount.
import type * as THREE_NS from 'three';

export type GremlinDen = {
  spawn: () => unknown;
  clear: () => void;
  count: () => number;
  setEnergy: (v: number) => void;
  pause: () => void;
  resume: () => void;
  dispose: () => void;
};

export function createDen(THREE: typeof THREE_NS, cv: HTMLCanvasElement): GremlinDen {
  const sc = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  cam.position.set(0, 2.6, 9); cam.lookAt(0, 0.9, 0);
  const rd = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
  rd.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  sc.add(new THREE.HemisphereLight(0xffffff, 0x8888cc, 1.1));
  const dl = new THREE.DirectionalLight(0xffffff, 0.8); dl.position.set(3, 6, 5); sc.add(dl);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(4.5, 48),
    new THREE.MeshBasicMaterial({ color: 0x8b7cf6, transparent: true, opacity: 0.18 }));
  floor.rotation.x = -Math.PI / 2; sc.add(floor);

  const G: THREE_NS.Group[] = [];
  const px = { x: 0, y: 0 };
  let energy = 1, running = true, raf = 0;
  const MAX = 12;

  const size = () => {
    const r = cv.getBoundingClientRect(); if (!r.width) return;
    rd.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; cam.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(size); ro.observe(cv);

  const onMove = (e: PointerEvent) => {
    const r = cv.getBoundingClientRect();
    px.x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
    px.y = Math.max(-1, Math.min(1, -((e.clientY - r.top) / r.height - 0.5) * 2));
  };
  window.addEventListener('pointermove', onMove);

  function spawn() {
    if (G.length >= MAX) return null;
    const m = new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(Math.random(), 0.6, 0.62), roughness: 0.5 });
    const white = new THREE.MeshStandardMaterial({ color: 0xffffff });
    const blk = new THREE.MeshStandardMaterial({ color: 0x111111 });
    const g = new THREE.Group(), b = new THREE.Group(); g.add(b);
    const mk = (geo: THREE_NS.BufferGeometry, mat: THREE_NS.Material, x: number, y: number, z: number) => {
      const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); b.add(o); return o;
    };
    const body = mk(new THREE.SphereGeometry(0.6, 24, 16), m, 0, 0.7, 0); body.scale.set(1, 1.1, 0.9);
    const pup: THREE_NS.Mesh[] = [];
    [-1, 1].forEach((s) => {
      const ear = mk(new THREE.ConeGeometry(0.22, 0.8, 12), m, s * 0.5, 1.5, 0); ear.rotation.z = -s * 0.7;
      mk(new THREE.SphereGeometry(0.17, 16, 12), white, s * 0.22, 0.95, 0.46);
      pup.push(mk(new THREE.SphereGeometry(0.08, 12, 8), blk, s * 0.22, 0.95, 0.6));
      mk(new THREE.SphereGeometry(0.16, 12, 8), m, s * 0.28, 0.1, 0.2);
    });
    const mouth = mk(new THREE.SphereGeometry(0.12, 12, 8), blk, 0, 0.55, 0.52); mouth.scale.set(1.6, 0.6, 0.4);
    g.position.set((Math.random() - 0.5) * 5, 0, (Math.random() - 0.4) * 2.5);
    g.userData = { b, pup, ph: Math.random() * 6, sp: 2 + Math.random() * 2, y: 0, v: 0, spin: 0, m };
    sc.add(g); G.push(g); return g;
  }

  const ray = new THREE.Raycaster();
  cv.addEventListener('pointerdown', (e) => {
    const r = cv.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), cam);
    const h = ray.intersectObjects(G, true)[0]; if (!h) return;
    let o: THREE_NS.Object3D = h.object; while (o.parent !== sc) o = o.parent as THREE_NS.Object3D;
    const u = o.userData as any; u.v = 7; u.spin = 1; u.m.color.setHSL(Math.random(), 0.6, 0.62); // jump + spin + recolour
  });

  const clk = new THREE.Clock();
  (function loop() {
    raf = requestAnimationFrame(loop);
    if (!running) { clk.getDelta(); return; }
    const dt = Math.min(clk.getDelta(), 0.05), t = clk.elapsedTime, k = energy;
    G.forEach((g) => {
      const u = g.userData as any;
      u.v -= 20 * dt; u.y = Math.max(0, u.y + u.v * dt); if (u.y === 0 && u.v < 0) u.v = 0;
      g.position.y = u.y + Math.abs(Math.sin(t * u.sp * k + u.ph)) * 0.18 * k;
      u.b.scale.y = 1 + Math.sin(t * u.sp * k + u.ph) * 0.06;
      g.position.x = Math.max(-3.5, Math.min(3.5, g.position.x + Math.sin(t * 0.4 + u.ph) * 0.004 * k));
      u.spin = Math.max(0, u.spin - dt * 1.2);
      g.rotation.y += (u.spin ? 0 : (px.x * 0.7 - g.rotation.y % (Math.PI * 2)) * 0.05) + u.spin * dt * 12;
      (u.pup as THREE_NS.Mesh[]).forEach((p) => {
        p.position.x += ((p.position.x > 0 ? 0.22 : -0.22) + px.x * 0.05 - p.position.x) * 0.2;
        p.position.y += (0.95 + px.y * 0.05 - p.position.y) * 0.2;
      });
    });
    rd.render(sc, cam);
  })();

  const free = (g: THREE_NS.Object3D) => g.traverse((o) => {
    const mesh = o as THREE_NS.Mesh;
    (mesh.geometry as THREE_NS.BufferGeometry | undefined)?.dispose();
    const mat = mesh.material as THREE_NS.Material | THREE_NS.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((mm) => mm.dispose()); else mat?.dispose();
  });

  return {
    spawn,
    clear() { G.splice(0).forEach((g) => { sc.remove(g); free(g); }); },
    count: () => G.length,
    setEnergy: (v) => { energy = v; },
    pause: () => { running = false; },
    resume: () => { running = true; },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      G.forEach(free);
      rd.dispose();
    },
  };
}

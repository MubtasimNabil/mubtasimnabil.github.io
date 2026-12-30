// Interactive 3D view of the drone. Loaded only when the visitor gets near it.
const el = document.getElementById('viewer');
const msg = document.getElementById('viewerMsg');

new IntersectionObserver((entries, obs) => {
  if (!entries[0].isIntersecting) return;
  obs.disconnect();
  start().catch(err => {
    console.warn(err);
    msg.hidden = false;
    msg.textContent = 'The 3D view is not available on this device. The pictures above show the same model.';
  });
}, { rootMargin: '600px' }).observe(el);

async function start() {
  const [THREE, { OrbitControls }, buf] = await Promise.all([
    import('./vendor/three.module.min.js'),
    import('./vendor/OrbitControls.js'),
    fetch(el.dataset.src).then(r => { if (!r.ok) throw new Error('model ' + r.status); return r.arrayBuffer(); })
  ]);

  // file layout: vertex count, face count, int16 xyz, uint16 indices
  const [nv, nf] = new Uint32Array(buf, 0, 2);
  const pos = new Int16Array(buf, 8, nv * 3);
  const idx = new Uint16Array(buf, 8 + Math.ceil(nv * 6 / 4) * 4, nf * 3);
  let geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(pos, v => v / 32767), 3));
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1));
  geo = geo.toNonIndexed();          // flat shading keeps CAD edges crisp
  geo.computeVertexNormals();

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  el.prepend(renderer.domElement);
  renderer.domElement.setAttribute('aria-label', '3D model of the drone. Drag to rotate.');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 4 / 3, .1, 50);
  camera.position.set(1.9, 1.35, 2.2);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x4a5670, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  scene.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x8d9bb3, roughness: .55, metalness: .15 })));

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableZoom = false;       // so the page still scrolls over the model
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.autoRotate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  controls.autoRotateSpeed = 1.4;

  // on touch screens, wait for a tap so that swiping still scrolls the page
  const tap = document.getElementById('viewerTouch');
  if (matchMedia('(pointer: coarse)').matches) {
    const lock = on => {
      controls.enabled = !on;
      renderer.domElement.style.touchAction = on ? 'auto' : 'none';
      tap.hidden = !on;
    };
    lock(true);
    tap.addEventListener('click', () => lock(false));
    new IntersectionObserver(e => { if (!e[0].isIntersecting) lock(true); }).observe(el);
  }

  const dolly = f => {
    const d = Math.min(6, Math.max(1.6, camera.position.length() * f));
    camera.position.setLength(d);
  };
  document.getElementById('zoomIn').addEventListener('click', () => dolly(.85));
  document.getElementById('zoomOut').addEventListener('click', () => dolly(1.18));
  const spin = document.getElementById('spin');
  spin.setAttribute('aria-pressed', controls.autoRotate);
  spin.addEventListener('click', () => {
    controls.autoRotate = !controls.autoRotate;
    spin.setAttribute('aria-pressed', controls.autoRotate);
  });

  const fit = () => {
    const { clientWidth: w, clientHeight: h } = el;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(fit).observe(el);
  fit();
  msg.hidden = true;

  let visible = true;
  new IntersectionObserver(e => { visible = e[0].isIntersecting; }).observe(el);
  renderer.setAnimationLoop(() => {
    if (!visible) return;
    controls.update();
    renderer.render(scene, camera);
  });
}

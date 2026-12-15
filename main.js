import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import OBR, { buildImageUpload } from '@owlbear-rodeo/sdk';
import './style.css';

// Ordem 3D MVP: GLB/GLTF animation preview + export of a transparent PNG token to Owlbear.
const viewport = document.querySelector('#viewport');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#10131a');
scene.fog = new THREE.Fog('#10131a', 15, 34);
const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 100);
camera.position.set(12, 14, 12);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
viewport.appendChild(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0, 0); controls.enableDamping = true; controls.enableRotate = true;
controls.minPolarAngle = Math.PI * .22; controls.maxPolarAngle = Math.PI * .42;
controls.minZoom = .55; controls.maxZoom = 3; controls.zoomSpeed = .8;
scene.add(new THREE.HemisphereLight(0xaab8d0, 0x17131a, 1.35));
const keyLight = new THREE.DirectionalLight(0xffdfc4, 2.2);
keyLight.position.set(-4, 9, 5); keyLight.castShadow = true; keyLight.shadow.mapSize.set(1024, 1024); scene.add(keyLight);
const fillLight = new THREE.PointLight(0x9f293d, 18, 14); fillLight.position.set(3, 2, 1); scene.add(fillLight);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), new THREE.MeshStandardMaterial({ color: 0x30333a, roughness: .92 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const grid = new THREE.GridHelper(16, 16, 0x55515a, 0x34343b); grid.position.y = .012; scene.add(grid);
const wallMat = new THREE.MeshStandardMaterial({ color: 0x45434a, roughness: .9 });
function wall(x, z, w, d, h = 2.4) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat); m.position.set(x, h / 2, z); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m; }
wall(0, -5.8, 16, .35); wall(-7.8, 0, .35, 11.5); wall(7.8, 0, .35, 11.5); wall(-3.5, -2.2, .25, 4.5); wall(2.5, 2.2, 5, .25);
const entities = new Map();
let selectedId = 'agent-1';
let isGM = false;
let obrReady = false;
let doorOpen = false;
let turn = 1;
let activeModel = null;
let mixer = null;
let activeActions = [];
let persistTimer = null;
const clock = new THREE.Clock();
const loader = new GLTFLoader();

function makeAgent(id, name, color, x, z, enemy = false) {
  const group = new THREE.Group(); group.position.set(x, 0, z); group.userData = { id, name, enemy, isModel: false };
  const mat = new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .12 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.34, .72, 5, 10), mat); body.position.y = .78; body.castShadow = true; group.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.25, 16, 12), new THREE.MeshStandardMaterial({ color: enemy ? 0x2a1018 : 0xc7b9aa, roughness: .8 })); head.position.y = 1.42; head.castShadow = true; group.add(head);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.48, .035, 8, 32), new THREE.MeshBasicMaterial({ color: enemy ? 0xc04a59 : 0x83a6ad })); ring.rotation.x = Math.PI / 2; ring.position.y = .06; group.add(ring); group.userData.ring = ring;
  scene.add(group); entities.set(id, group); return group;
}
makeAgent('agent-1', 'Agente — Operador', 0x455d69, -1, 1, false);
makeAgent('entity-1', 'Entidade desconhecida', 0x702b3a, 2, 1, true);

function setLabel(text) { const el = document.querySelector('#connection-label'); if (el) el.textContent = text; }
function renderEntityList() {
  const el = document.querySelector('#entity-list'); if (!el) return;
  el.replaceChildren();
  for (const [id, g] of entities) {
    const row = document.createElement('button'); row.type = 'button'; row.className = 'entity' + (id === selectedId ? ' selected' : '');
    const dot = document.createElement('span'); dot.className = 'entity-dot' + (g.userData.enemy ? ' enemy' : '');
    const name = document.createElement('span'); name.textContent = g.userData.name;
    row.append(dot, name); row.addEventListener('click', () => select(id)); el.append(row);
  }
  const count = document.querySelector('#entity-count'); if (count) count.textContent = String(entities.size);
}
function select(id) {
  selectedId = id;
  for (const [key, g] of entities) if (g.userData.ring) g.userData.ring.material.color.set(key === id ? 0xe4b46a : (g.userData.enemy ? 0xc04a59 : 0x83a6ad));
  renderEntityList();
}
renderEntityList();

// Add animation controls without requiring a full HTML rewrite.
const modelPanel = document.createElement('section');
modelPanel.className = 'panel model-panel';
modelPanel.innerHTML = `<div class="panel-title">PERSONAGEM 3D <span>GLB / GLTF</span></div>
  <input id="ordem-model-file" type="file" accept=".glb,.gltf,model/gltf-binary,model/gltf+json" hidden>
  <button id="ordem-import-model" class="secondary full">＋ Carregar modelo 3D</button>
  <label class="field-label" for="ordem-animation">Animação</label><select id="ordem-animation" class="full-select" disabled><option>Nenhuma animação carregada</option></select>
  <div class="button-row"><button id="ordem-play" class="secondary" disabled>Ⅱ Pausar</button><button id="ordem-reset" class="secondary" disabled>↺ Reiniciar</button></div>
  <button id="ordem-export-token" class="primary full" disabled>Exportar token PNG para Owlbear</button>
  <p class="microcopy">O modelo e suas animações são exibidos nesta extensão. O PNG exportado vira um token estático no mapa do Owlbear.</p>`;
document.querySelector('.sidebar')?.insertBefore(modelPanel, document.querySelector('.sidebar').children[1] || null);
const modelInput = document.querySelector('#ordem-model-file');
const animationSelect = document.querySelector('#ordem-animation');
const playButton = document.querySelector('#ordem-play');
const resetButton = document.querySelector('#ordem-reset');
const exportButton = document.querySelector('#ordem-export-token');
let playing = true;

function setStatus(message, error = false) {
  setLabel(message);
  const el = document.querySelector('#connection-label');
  if (el) el.style.color = error ? '#e58a8a' : '';
}
function fitModel(model) {
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  model.position.sub(center);
  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  model.scale.setScalar(2.25 / maxDim);
  model.position.y += 0.02;
}
function clearCurrentModel() {
  if (!activeModel) return;
  entities.delete('dante-model');
  scene.remove(activeModel);
  activeModel.traverse(o => { if (o.isMesh) { o.geometry?.dispose?.(); if (Array.isArray(o.material)) o.material.forEach(m => m.dispose?.()); else o.material?.dispose?.(); } });
  activeModel = null; mixer = null; activeActions = [];
}
function chooseAnimation(index) {
  if (!mixer || !activeActions.length) return;
  activeActions.forEach(a => a.stop());
  const action = activeActions[index] || activeActions[0];
  action.reset().play(); playing = true; playButton.textContent = 'Ⅱ Pausar';
}
async function loadModel(file) {
  const url = URL.createObjectURL(file);
  setStatus('Carregando modelo…');
  try {
    const gltf = await loader.loadAsync(url);
    clearCurrentModel();
    activeModel = gltf.scene;
    activeModel.name = file.name;
    activeModel.userData = { id: 'dante-model', name: 'Dante Vilar', enemy: false, isModel: true };
    activeModel.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    fitModel(activeModel);
    scene.add(activeModel);
    mixer = new THREE.AnimationMixer(activeModel);
    activeActions = gltf.animations.map(clip => mixer.clipAction(clip));
    animationSelect.replaceChildren();
    if (gltf.animations.length) {
      gltf.animations.forEach((clip, i) => { const option = document.createElement('option'); option.value = String(i); option.textContent = clip.name || `Animação ${i + 1}`; animationSelect.append(option); });
      animationSelect.disabled = false; playButton.disabled = false; resetButton.disabled = false;
      chooseAnimation(0);
    } else {
      const option = document.createElement('option'); option.textContent = 'Modelo sem animações'; animationSelect.append(option); animationSelect.disabled = true; playButton.disabled = true; resetButton.disabled = true;
    }
    exportButton.disabled = false;
    const id = 'dante-model';
    if (!entities.has(id)) { const ring = new THREE.Mesh(new THREE.TorusGeometry(.58, .035, 8, 32), new THREE.MeshBasicMaterial({ color: 0xe4b46a })); ring.rotation.x = Math.PI / 2; ring.position.y = .04; activeModel.add(ring); entities.set(id, activeModel); }
    else entities.set(id, activeModel);
    select(id);
    setStatus(`Modelo carregado: ${file.name}`);
  } catch (error) {
    console.error(error); setStatus('Falha ao carregar GLB/GLTF. Verifique o arquivo.', true);
  } finally { URL.revokeObjectURL(url); modelInput.value = ''; }
}

document.querySelector('#ordem-import-model').addEventListener('click', () => modelInput.click());
modelInput.addEventListener('change', e => { const file = e.target.files?.[0]; if (file) loadModel(file); });
animationSelect.addEventListener('change', () => chooseAnimation(Number(animationSelect.value)));
playButton.addEventListener('click', () => {
  if (!mixer || !activeActions.length) return;
  playing = !playing;
  activeActions.forEach(a => { if (playing) a.paused = false; else a.paused = true; });
  playButton.textContent = playing ? 'Ⅱ Pausar' : '▶ Continuar';
});
resetButton.addEventListener('click', () => { if (!mixer || !activeActions.length) return; chooseAnimation(Number(animationSelect.value)); mixer.setTime(0); });

// Export a transparent still of the current model to the Owlbear Characters asset library.
async function exportCharacterPng() {
  if (!activeModel) return;
  if (!obrReady) { setStatus('Abra esta extensão dentro de uma sala Owlbear para exportar.', true); return; }
  exportButton.disabled = true; setStatus('Preparando token PNG…');
  const oldSize = new THREE.Vector2(); renderer.getSize(oldSize);
  const oldPixelRatio = renderer.getPixelRatio();
  const oldBackground = scene.background; const oldFog = scene.fog;
  const visibility = new Map();
  scene.traverse(o => {
    visibility.set(o, o.visible);
    if (o === scene) return;
    let parent = o; let belongsToModel = false;
    while (parent) { if (parent === activeModel) { belongsToModel = true; break; } parent = parent.parent; }
    o.visible = belongsToModel || o.isLight;
  });
  const oldCamera = { position: camera.position.clone(), zoom: camera.zoom, left: camera.left, right: camera.right, top: camera.top, bottom: camera.bottom, target: controls.target.clone() };
  try {
    scene.background = null; scene.fog = null; renderer.setPixelRatio(1); renderer.setSize(512, 512, false); renderer.setClearColor(0x000000, 0);
    camera.left = -2.4; camera.right = 2.4; camera.top = 2.4; camera.bottom = -2.4; camera.position.set(4, 5, 7); camera.zoom = 1; camera.updateProjectionMatrix(); camera.lookAt(0, .7, 0);
    renderer.render(scene, camera);
    const blob = await new Promise((resolve, reject) => renderer.domElement.toBlob(b => b ? resolve(b) : reject(new Error('Não foi possível gerar PNG')), 'image/png'));
    const file = new File([blob], `${(activeModel.name || 'personagem').replace(/\.[^.]+$/, '')}-token.png`, { type: 'image/png' });
    const upload = buildImageUpload(file).name(file.name.replace(/\.png$/i, '')).dpi(150).build();
    await OBR.assets.uploadImages([upload], 'CHARACTER');
    setStatus('Token enviado ao Dock de Personagens. Arraste-o para o mapa.');
  } catch (error) { console.error(error); setStatus('Falha ao exportar token. Tente novamente dentro da sala.', true); }
  finally {
    for (const [o, visible] of visibility) o.visible = visible;
    scene.background = oldBackground; scene.fog = oldFog; renderer.setPixelRatio(oldPixelRatio); renderer.setSize(oldSize.x, oldSize.y, false);
    camera.left = oldCamera.left; camera.right = oldCamera.right; camera.top = oldCamera.top; camera.bottom = oldCamera.bottom; camera.position.copy(oldCamera.position); camera.zoom = oldCamera.zoom; camera.updateProjectionMatrix(); controls.target.copy(oldCamera.target); controls.update();
    exportButton.disabled = false;
  }
}
exportButton.addEventListener('click', exportCharacterPng);

// Selecting existing demo entities and basic pointer selection.
const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
renderer.domElement.addEventListener('pointerdown', e => {
  const r = renderer.domElement.getBoundingClientRect(); pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1; pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera); const hits = raycaster.intersectObjects([...entities.values()], true);
  if (hits.length) { let o = hits[0].object; while (o && !o.userData.id) o = o.parent; if (o?.userData.id) select(o.userData.id); }
});
function resize() {
  const w = Math.max(1, viewport.clientWidth), h = Math.max(1, viewport.clientHeight), aspect = w / h, view = 10;
  camera.left = -view * aspect; camera.right = view * aspect; camera.top = view; camera.bottom = -view; camera.updateProjectionMatrix(); renderer.setSize(w, h, false);
}
new ResizeObserver(resize).observe(viewport); resize();
function animate() { requestAnimationFrame(animate); const delta = Math.min(clock.getDelta(), .05); if (mixer && playing) mixer.update(delta); controls.update(); renderer.render(scene, camera); }
animate();

function persistState() {
  if (!obrReady) return;
  clearTimeout(persistTimer);
  persistTimer = setTimeout(async () => {
    const saved = [...entities.entries()].map(([id, g]) => ({ id, x: g.position.x, z: g.position.z, name: g.userData.name || id }));
    try { await OBR.scene.setMetadata({ 'com.ordem3d/scene': { version: 1, entities: saved } }); } catch (e) { console.warn('Não foi possível salvar metadata da cena:', e); }
  }, 250);
}
function syncMove(id, x, z) {
  if (!obrReady) return;
  OBR.broadcast.sendMessage('com.ordem3d.state', { type: 'move', id, x, z, at: Date.now() }).catch(() => {});
  persistState();
}
function applyMessage(data) {
  if (data?.type === 'move' && entities.has(data.id)) { const g = entities.get(data.id); g.position.set(data.x, g.position.y, data.z); }
  if (data?.type === 'door') { doorOpen = !!data.open; doorPivot.rotation.y = doorOpen ? -Math.PI / 2 : 0; const b = document.querySelector('#door-toggle'); if (b) b.textContent = doorOpen ? 'Aberta' : 'Fechada'; }
  if (data?.type === 'turn') { turn = data.turn; const b = document.querySelector('#next-turn'); if (b) b.textContent = `Turno ${turn} · Próximo →`; }
}

// Owlbear integration: real-time broadcast plus scene metadata persistence.
OBR.onReady(async () => {
  obrReady = true; setStatus('Conectando à sala…');
  try {
    isGM = (await OBR.player.getRole()) === 'GM';
    document.querySelector('.status')?.classList.add('connected');
    setStatus(isGM ? 'Conectado · Mestre' : 'Conectado · Jogador');
    OBR.broadcast.onMessage('com.ordem3d.state', event => applyMessage(event.data));
    const metadata = await OBR.scene.getMetadata(); const saved = metadata['com.ordem3d/scene'];
    if (saved?.entities) for (const item of saved.entities) if (entities.has(item.id)) entities.get(item.id).position.set(item.x, entities.get(item.id).position.y, item.z);
  } catch (err) { setStatus('Conectado parcialmente', true); console.warn('OBR SDK:', err); }
});

// Keyboard and touch-friendly buttons for movement.
function moveSelected(dx, dz) { const g = entities.get(selectedId); if (!g) return; g.position.x += dx; g.position.z += dz; syncMove(selectedId, g.position.x, g.position.z); }
window.addEventListener('keydown', e => {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
  const step = .25; let delta = null;
  switch (e.key.toLowerCase()) { case 'w': case 'arrowup': delta = [0, -step]; break; case 's': case 'arrowdown': delta = [0, step]; break; case 'a': case 'arrowleft': delta = [-step, 0]; break; case 'd': case 'arrowright': delta = [step, 0]; break; }
  if (delta) { e.preventDefault(); moveSelected(...delta); }
});

// Small on-screen directional pad, useful on phones and tablets.
const movePad = document.createElement('div'); movePad.className = 'move-pad';
movePad.innerHTML = `<button data-move="0,-1" aria-label="Mover para cima">↑</button><div><button data-move="-1,0" aria-label="Mover para esquerda">←</button><button data-move="0,1" aria-label="Mover para baixo">↓</button><button data-move="1,0" aria-label="Mover para direita">→</button></div>`;
document.querySelector('.viewport-wrap')?.append(movePad);
movePad.addEventListener('click', e => { const b = e.target.closest('button[data-move]'); if (!b) return; const [x, z] = b.dataset.move.split(',').map(Number); moveSelected(x * .25, z * .25); });

// Existing controls.
document.querySelector('#ambient-light').addEventListener('input', e => { const v = Number(e.target.value); document.querySelector('#light-value').textContent = v + '%'; scene.children.find(o => o.isHemisphereLight).intensity = .25 + v / 100 * 1.7; });
document.querySelector('#fog-toggle').addEventListener('change', e => { scene.fog = e.target.checked ? new THREE.Fog('#10131a', 15, 34) : null; });
const doorPivot = new THREE.Group(); doorPivot.position.set(-3.5, 0, -2.2); scene.add(doorPivot);
const door = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, .16), new THREE.MeshStandardMaterial({ color: 0x555b62, metalness: .65, roughness: .45 })); door.position.set(1.2, 1.1, 0); door.castShadow = true; doorPivot.add(door);
document.querySelector('#door-toggle').addEventListener('click', e => { doorOpen = !doorOpen; doorPivot.rotation.y = doorOpen ? -Math.PI / 2 : 0; e.currentTarget.textContent = doorOpen ? 'Aberta' : 'Fechada'; if (obrReady) OBR.broadcast.sendMessage('com.ordem3d.state', { type: 'door', open: doorOpen }).catch(() => {}); });
document.querySelector('#reset-camera').addEventListener('click', () => { camera.position.set(12, 14, 12); camera.zoom = 1; camera.updateProjectionMatrix(); controls.target.set(0, 0, 0); controls.update(); });
document.querySelector('#toggle-grid').addEventListener('click', () => grid.visible = !grid.visible);
document.querySelector('#add-agent').addEventListener('click', () => { const id = 'agent-' + (entities.size + 1); makeAgent(id, 'Agente ' + (entities.size + 1), 0x536d75, -2 + Math.random() * 3, 2 + Math.random() * 2); select(id); persistState(); });
document.querySelector('#next-turn').addEventListener('click', e => { turn = turn === 1 ? 2 : 1; e.currentTarget.textContent = 'Turno ' + turn + ' · Próximo →'; if (obrReady) OBR.broadcast.sendMessage('com.ordem3d.state', { type: 'turn', turn }).catch(() => {}); });

// Inject mobile layout and model controls styling.
const responsiveStyle = document.createElement('style');
responsiveStyle.textContent = `
  body{min-width:0!important;min-height:100dvh!important} main{height:auto!important;min-height:calc(100dvh - 64px)!important;grid-template-columns:minmax(0,1fr) 292px!important;align-items:stretch}
  .viewport-wrap{min-height:520px!important;height:calc(100dvh - 100px)!important} .sidebar{min-width:0}
  .model-panel .field-label{display:block;margin:12px 0 6px;color:#aeb2bc;font-size:11px}.full-select{width:100%;padding:9px;background:#191c24;color:#eee;border:1px solid #373b46;border-radius:7px}.button-row{display:flex;gap:8px;margin-top:8px}.button-row button{flex:1}.microcopy{font-size:10px;line-height:1.45;color:#898e9a;margin:10px 0 0}.move-pad{position:absolute;right:12px;bottom:50px;display:none;gap:5px;z-index:5}.move-pad>button{margin:auto;display:block}.move-pad div{display:flex;gap:5px}.move-pad button{width:40px;height:40px;padding:0;font-size:18px;background:#11141bd9;touch-action:manipulation}
  @media(max-width:700px){.topbar{height:56px;padding:0 12px}.brand small{font-size:8px;letter-spacing:.7px}.brand strong{font-size:11px}.status{font-size:9px}main{display:flex!important;flex-direction:column;padding:8px!important;gap:8px!important}.viewport-wrap{height:54dvh!important;min-height:300px!important;max-height:620px}.sidebar{overflow:visible!important;display:grid!important;grid-template-columns:1fr!important;gap:8px!important}.panel{padding:10px}.move-pad{display:block}.hint{max-width:75%;font-size:9px}.scene-label{font-size:9px;max-width:85%}}
  @media(min-width:701px) and (max-width:980px){main{grid-template-columns:minmax(0,1fr) 250px!important}.viewport-wrap{min-height:500px!important}}
`;
document.head.append(responsiveStyle);

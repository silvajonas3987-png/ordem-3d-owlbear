import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import OBR from '@owlbear-rodeo/sdk';
import './style.css';

const viewport = document.querySelector('#viewport');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#10131a');
scene.fog = new THREE.Fog('#10131a', 15, 34);
// Orthographic camera gives the tactical isometric look: parallel lines stay parallel.
const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 100);
camera.position.set(12, 14, 12);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
viewport.appendChild(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0, 0); controls.enableDamping = true; controls.enableRotate = true; controls.minPolarAngle = Math.PI * .22; controls.maxPolarAngle = Math.PI * .36; controls.minZoom = .65; controls.maxZoom = 2.4; controls.zoomSpeed = .8;
scene.add(new THREE.HemisphereLight(0x9ca8bd, 0x17131a, 1.15));
const key = new THREE.DirectionalLight(0xffdfc4, 2.1); key.position.set(-4, 9, 5); key.castShadow = true; key.shadow.mapSize.set(1024,1024); scene.add(key);
const red = new THREE.PointLight(0x9f293d, 22, 12); red.position.set(3,2,1); scene.add(red);
const floorMat = new THREE.MeshStandardMaterial({ color: 0x30333a, roughness: .92 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), floorMat); floor.rotation.x = -Math.PI/2; floor.receiveShadow = true; scene.add(floor);
const grid = new THREE.GridHelper(16, 16, 0x55515a, 0x34343b); grid.position.y = .012; scene.add(grid);
const wallMat = new THREE.MeshStandardMaterial({ color: 0x45434a, roughness: .9 });
function wall(x,z,w,d,h=2.4){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),wallMat);m.position.set(x,h/2,z);m.castShadow=true;m.receiveShadow=true;scene.add(m);return m;}
wall(0,-5.8,16,.35); wall(-7.8,0,.35,11.5); wall(7.8,0,.35,11.5); wall(-3.5,-2.2,.25,4.5); wall(2.5,2.2,5,.25);
// Containment door, animated between open and closed positions.
const doorPivot = new THREE.Group(); doorPivot.position.set(-3.5,0,-2.2); scene.add(doorPivot);
const door = new THREE.Mesh(new THREE.BoxGeometry(2.4,2.2,.16),new THREE.MeshStandardMaterial({color:0x555b62,metalness:.65,roughness:.45}));door.position.set(1.2,1.1,0);door.castShadow=true;doorPivot.add(door);
const floorMark = new THREE.Mesh(new THREE.CircleGeometry(1.1,32),new THREE.MeshBasicMaterial({color:0x742b3a,transparent:true,opacity:.22}));floorMark.rotation.x=-Math.PI/2;floorMark.position.set(2,.025,-1);scene.add(floorMark);
const entities = new Map(); let selectedId = 'agent-1'; let isGM = false; let obrReady = false; let doorOpen = false; let turn = 1;
function makeAgent(id,name,color,x,z,enemy=false){
  const group=new THREE.Group();group.position.set(x,0,z);group.userData={id,name,enemy};
  const mat=new THREE.MeshStandardMaterial({color,roughness:.55,metalness:.12});
  const body=new THREE.Mesh(new THREE.CapsuleGeometry(.34,.72,5,10),mat);body.position.y=.78;body.castShadow=true;group.add(body);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.25,16,12),new THREE.MeshStandardMaterial({color:enemy?0x2a1018:0xc7b9aa,roughness:.8}));head.position.y=1.42;head.castShadow=true;group.add(head);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.48,.035,8,32),new THREE.MeshBasicMaterial({color:enemy?0xc04a59:0x83a6ad}));ring.rotation.x=Math.PI/2;ring.position.y=.06;group.add(ring);group.userData.ring=ring;
  scene.add(group);entities.set(id,group);return group;
}
makeAgent('agent-1','Agente — Operador',0x455d69,-1,1,false);
makeAgent('entity-1','Entidade desconhecida',0x702b3a,2,1,true);
function select(id){selectedId=id;for(const [key,g] of entities){g.userData.ring.material.color.set(key===id?0xe4b46a:(g.userData.enemy?0xc04a59:0x83a6ad));}renderEntityList();}
function renderEntityList(){const el=document.querySelector('#entity-list');el.innerHTML='';for(const [id,g] of entities){const row=document.createElement('div');row.className='entity'+(id===selectedId?' selected':'');row.innerHTML=`<span class="entity-dot ${g.userData.enemy?'enemy':''}"></span><span>${g.userData.name}</span>`;row.onclick=()=>select(id);el.appendChild(row);}document.querySelector('#entity-count').textContent=entities.size;}
renderEntityList();
const raycaster=new THREE.Raycaster(), pointer=new THREE.Vector2();
renderer.domElement.addEventListener('pointerdown',e=>{const r=renderer.domElement.getBoundingClientRect();pointer.x=((e.clientX-r.left)/r.width)*2-1;pointer.y=-((e.clientY-r.top)/r.height)*2+1;raycaster.setFromCamera(pointer,camera);const hits=raycaster.intersectObjects([...entities.values()],true);if(hits.length){let o=hits[0].object;while(o&&!o.userData.id)o=o.parent;if(o?.userData.id)select(o.userData.id);}});
function resize(){const w=viewport.clientWidth,h=viewport.clientHeight;const aspect=w/Math.max(h,1);const view=10;camera.left=-view*aspect;camera.right=view*aspect;camera.top=view;camera.bottom=-view;camera.updateProjectionMatrix();renderer.setSize(w,h,false);}new ResizeObserver(resize).observe(viewport);resize();
function animate(){requestAnimationFrame(animate);controls.update();renderer.render(scene,camera);}animate();
function setLabel(text){document.querySelector('#connection-label').textContent=text;}
function syncMove(id,x,z){if(!obrReady)return;OBR.broadcast.sendMessage('com.ordem3d.state',{type:'move',id,x,z,at:Date.now()}).catch(()=>{});}
function applyMessage(data){if(data?.type==='move'&&entities.has(data.id)){const g=entities.get(data.id);g.position.set(data.x,0,data.z);}}
OBR.onReady(async()=>{
  obrReady=true;setLabel('Conectando à sala…');
  try{isGM=(await OBR.player.getRole())==='GM';document.querySelector('.status').classList.add('connected');setLabel(isGM?'Conectado · Mestre':'Conectado · Jogador');
    OBR.broadcast.onMessage('com.ordem3d.state',event=>applyMessage(event.data));
    const metadata=await OBR.scene.getMetadata();const saved=metadata['com.ordem3d/scene'];if(saved?.entities){for(const item of saved.entities){if(entities.has(item.id))entities.get(item.id).position.set(item.x,0,item.z);}}
  }catch(err){setLabel('Conectado parcialmente');console.warn('OBR SDK:',err);}
});
// Prototype movement: use arrow keys/WASD to move selected entity. Later versions will add grid snapping and permissions.
window.addEventListener('keydown',e=>{if(['INPUT','TEXTAREA'].includes(document.activeElement.tagName))return;const g=entities.get(selectedId);if(!g)return;const step=.25;let moved=true;switch(e.key.toLowerCase()){case 'w':case 'arrowup':g.position.z-=step;break;case 's':case 'arrowdown':g.position.z+=step;break;case 'a':case 'arrowleft':g.position.x-=step;break;case 'd':case 'arrowright':g.position.x+=step;break;default:moved=false;}if(moved){e.preventDefault();syncMove(selectedId,g.position.x,g.position.z);}});
document.querySelector('#ambient-light').addEventListener('input',e=>{const v=Number(e.target.value);document.querySelector('#light-value').textContent=v+'%';scene.children.find(o=>o.isHemisphereLight).intensity=.25+v/100*1.7;});
document.querySelector('#fog-toggle').addEventListener('change',e=>{scene.fog=e.target.checked?new THREE.Fog('#10131a',15,34):null;});
document.querySelector('#door-toggle').addEventListener('click',e=>{doorOpen=!doorOpen;doorPivot.rotation.y=doorOpen?-Math.PI/2:0;e.currentTarget.textContent=doorOpen?'Aberta':'Fechada';if(obrReady)OBR.broadcast.sendMessage('com.ordem3d.state',{type:'door',open:doorOpen}).catch(()=>{});});
document.querySelector('#reset-camera').addEventListener('click',()=>{camera.position.set(12,14,12);camera.zoom=1;camera.updateProjectionMatrix();controls.target.set(0,0,0);controls.update();});
document.querySelector('#toggle-grid').addEventListener('click',()=>grid.visible=!grid.visible);
// Import local GLB/GLTF miniatures into the current scene (local preview; publishing/sync is a later milestone).
const gltfLoader = new GLTFLoader();
const modelInput = document.querySelector('#model-file');
document.querySelector('#import-model').addEventListener('click',()=>modelInput.click());
modelInput.addEventListener('change', async e=>{const file=e.target.files?.[0];if(!file)return;const url=URL.createObjectURL(file);try{const gltf=await gltfLoader.loadAsync(url);const model=gltf.scene;model.name=file.name;model.position.set(0,0,0);model.scale.setScalar(1);model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});scene.add(model);setLabel('Modelo carregado · '+file.name);}catch(err){console.error(err);setLabel('Falha ao carregar modelo GLB/GLTF');}finally{URL.revokeObjectURL(url);modelInput.value='';}});
document.querySelector('#add-agent').addEventListener('click',()=>{const id='agent-'+(entities.size+1);makeAgent(id,'Agente '+(entities.size+1),0x536d75,-2+Math.random()*3,2+Math.random()*2);select(id);});
document.querySelector('#next-turn').addEventListener('click',e=>{turn=turn===1?2:1;e.currentTarget.textContent='Turno '+turn+' · Próximo →';if(obrReady)OBR.broadcast.sendMessage('com.ordem3d.state',{type:'turn',turn}).catch(()=>{});});

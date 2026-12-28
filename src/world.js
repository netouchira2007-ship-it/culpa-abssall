import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
export const H = 8, STEP = 18;
export const obstacles = [];
const models = {};
export async function loadModels(onProgress) {
  const names = ['Knight','Skeleton_Minion','Skeleton_Warrior','Skeleton_Rogue','Skeleton_Mage'];
  let n = 0;
  await Promise.all(names.map(async k => {
    models[k] = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/${k}.glb`);
    onProgress(++n / names.length);
  }));
}
export function actor(scene, name, scale = 1) {
  const group = clone(models[name].scene);
  group.scale.setScalar(scale);
  group.traverse(o => {
    if (o.isMesh) o.castShadow = true;
    if (/Offhand|Badge|Rectangle|Spike|2H_Sword/.test(o.name)) o.visible = false;
  });
  scene.add(group);
  const mixer = new THREE.AnimationMixer(group);
  let current, locked = 0;
  return {
    group,
    get busy() { return locked > 0; },
    play(clip, once = 0) {
      if (!once && (locked > 0 || current?.getClip().name === clip)) return;
      const a = mixer.clipAction(THREE.AnimationClip.findByName(models[name].animations, clip));
      current?.fadeOut(0.12);
      a.reset().setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat).fadeIn(0.12);
      a.clampWhenFinished = true;
      a.timeScale = once ? a.getClip().duration / once : 1;
      a.play();
      current = a; locked = once;
    },
    update(dt) { locked -= dt; mixer.update(dt); },
  };
}
function stone(base) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#17141c'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 4; y++) for (let x = -1; x < 4; x++) {
    g.fillStyle = `hsl(${base} 9% ${27 + Math.random() * 10}%)`;
    g.fillRect(x * 64 + (y % 2) * 32 + 2, y * 64 + 2, 60, 60);
  }
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.3})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
export function buildDungeon(scene, rooms) {
  const lights = [], doors = [];
  const block = (x, z, w, h, d, mat, solid = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, h / 2, z); m.castShadow = m.receiveShadow = true; scene.add(m);
    const o = { x, z, w: w / 2, d: d / 2 }; if (solid) obstacles.push(o);
    return { m, o };
  };
  rooms.forEach((r, i) => {
    const z = -i * STEP;
    const tex = stone(r.hue); tex.repeat.set(4, 4);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(H * 2 + 2, STEP), new THREE.MeshStandardMaterial({ map: tex }));
    floor.rotation.x = -Math.PI / 2; floor.position.z = z; floor.receiveShadow = true; scene.add(floor);
    const wall = new THREE.MeshStandardMaterial({ map: stone(r.hue), color: 0xbbb4c4 });
    block(-H - 0.5, z, 1, 2.6, STEP, wall); block(H + 0.5, z, 1, 2.6, STEP, wall);
    for (const s of [-1, 1]) {
      block(s * 5.25, z - 9, 6.5, 2.6, 1, wall);
      block(s * 5, z + s * 4, 1.2, 2.4, 1.2, wall);
      const l = new THREE.PointLight(r.light, 30, 14); l.position.set(s * 6.5, 2.8, z - 6); scene.add(l); lights.push(l);
    }
    if (i < rooms.length - 1) doors.push(block(0, z - 9, 4, 2.4, 0.6, new THREE.MeshStandardMaterial({ color: 0x6b4226, metalness: 0.3 })));
    else block(0, z - 9, 4, 2.6, 1, wall);
  });
  block(0, 9, 18, 2.6, 1, new THREE.MeshStandardMaterial({ color: 0x4a4453 }));
  return { lights, doors };
}

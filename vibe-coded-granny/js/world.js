import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js';
import { createNumberPlateTex } from './textures.js';

/**
 * Loads the REAL Blender/UE4 assets exported to ./models/*.glb:
 *   - barnhouse.glb       (SM_Barnhouse_Detailed_OpenB1)
 *   - coal_mine_shell.glb (SM_CoalMine_Shell_B1 with real PBR maps, sign, map, sacks, rails)
 *   - coal_mine_cave.glb  (SM_CoalMine_Cave curving sculpted underground coal tunnel)
 *   - minecart.glb        (SM_Minecart_Detailed)
 *   - supply_rack.glb     (SM_Basement_SupplyRack_Pro)
 *   - granny.glb          (SK_Granny_Real with real face/body/hair/eye/bat textures)
 *
 * Coordinate system (glTF Y-up from Blender Z-up):
 *   Three X = +Blender X
 *   Three Y = +Blender Z  (B1 = -2.69, 1F = +0.60, 2F = +3.90, TF = +7.20)
 *   Three Z = -Blender Y  (+Z = South / Front Porch, -Z = North / Stairwell)
 */
export async function buildWorld(scene, onProgress = () => {}) {
  const loader = new GLTFLoader();
  const walkableMeshes = [];
  const wallMeshes = [];
  const interactables = [];
  const lockers = [];
  const chits = [];
  const hidingSpots = [];
  const pickables = [];
  const flickerLights = [];

  const assetsToLoad = [
    ['barnhouse',       './models/barnhouse.glb'],
    ['coal_mine_shell', './models/coal_mine_shell.glb'],
    ['coal_mine_cave',  './models/coal_mine_cave.glb'],
    ['minecart',        './models/minecart.glb'],
    ['supply_rack',     './models/supply_rack.glb'],
    ['granny',          './models/granny.glb'],
  ];

  const loaded = {};
  for (let i = 0; i < assetsToLoad.length; i++) {
    const [key, url] = assetsToLoad[i];
    onProgress(Math.round((i / assetsToLoad.length) * 100), `Loading ${key.replace(/_/g, ' ')}...`);
    const gltf = await loader.loadAsync(url);
    loaded[key] = gltf.scene;
  }
  onProgress(100, 'Ready');

  function registerCollidable(root) {
    root.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = false;
        obj.receiveShadow = true;
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            m.side = THREE.DoubleSide;
          });
        }
        walkableMeshes.push(obj);
        wallMeshes.push(obj);
      }
    });
  }

  // 1. Real Barnhouse (OpenB1 — no dividing walls in basement!)
  const barnhouse = loaded.barnhouse;
  barnhouse.position.set(0, 0, 0);
  scene.add(barnhouse);
  registerCollidable(barnhouse);

  // 2. Real Unified Coal Mine + Inventory Basement Shell (B1: Y = -2.69 .. +0.25)
  const mineShell = loaded.coal_mine_shell;
  mineShell.position.set(0, 0, 0);
  scene.add(mineShell);
  registerCollidable(mineShell);

  // 3. Real Sculpted Curving Coal Mine Tunnel (connects right at East portal X=6.45, Z=0.80)
  const mineCave = loaded.coal_mine_cave;
  mineCave.position.set(0, 0, 0);
  scene.add(mineCave);
  registerCollidable(mineCave);

  // 4. Real Detailed Coal Minecart sitting on the rails heading into the portal
  const minecart = loaded.minecart;
  minecart.position.set(4.25, -2.56, 0.80);
  scene.add(minecart);

  // 5. Real Industrial Supply Racks (cloned cleanly into Inventory Zone)
  const rackBase = loaded.supply_rack;
  [
    [-5.85, -2.69,  1.95, Math.PI / 2],
    [-5.85, -2.69, -0.20, Math.PI / 2],
    [-4.60, -2.69,  4.08, 0],
    [ 4.85, -2.69, -2.65, 0],
  ].forEach(([rx, ry, rz, rotY]) => {
    const r = rackBase.clone(true);
    r.position.set(rx, ry, rz);
    r.rotation.y = rotY;
    scene.add(r);
  });

  // 6. Real Granny Character (SK_Granny_Real with real textures!)
  const granny = loaded.granny;
  // Normalize Granny height to ~1.62m so she matches real UE4 scale
  const gb = new THREE.Box3().setFromObject(granny);
  const gSize = new THREE.Vector3();
  gb.getSize(gSize);
  if (gSize.y > 0.1) {
    const s = 1.62 / gSize.y;
    granny.scale.setScalar(s);
    const gb2 = new THREE.Box3().setFromObject(granny);
    granny.position.y -= gb2.min.y;
  }
  const grannyRoot = new THREE.Group();
  grannyRoot.add(granny);
  grannyRoot.position.set(-2.5, -2.69, 0.80);
  scene.add(grannyRoot);

  // =========================================================================
  // Lighting — Warm Amber Coal Mine + Moody Moonlight Exterior
  // =========================================================================
  const hemi = new THREE.HemisphereLight(0x52648f, 0x261a12, 0.58);
  scene.add(hemi);

  const moon = new THREE.DirectionalLight(0x7d98cc, 0.9);
  moon.position.set(-25, 35, 22);
  scene.add(moon);

  function addAmberLight(x, y, z, intensity = 16, dist = 12, flicker = true) {
    const l = new THREE.PointLight(0xffa046, intensity, dist, 1.5);
    l.position.set(x, y, z);
    scene.add(l);
    if (flicker) flickerLights.push({ light: l, base: intensity, phase: Math.random() * 10 });
    return l;
  }

  // B1 Coal Mine & Inventory Hall amber lights (fading into the real curving cave tunnel!)
  addAmberLight( 1.2, -0.35,  0.80, 18, 12);
  addAmberLight( 5.1, -0.45,  0.80, 16, 11);
  addAmberLight(-2.1, -0.90,  3.20, 12,  9);
  addAmberLight(-4.3, -0.45,  0.80, 14, 11);
  addAmberLight( 8.6, -1.20,  0.80, 12, 10);
  addAmberLight(12.6, -2.20,  1.20,  8,  9);
  addAmberLight(16.8, -3.20,  0.90,  5,  8);
  addAmberLight(21.0, -3.60,  0.60,  3,  7);

  // 1F Main Hall / Living / Kitchen / Dining warm horror pools
  addAmberLight( 0.0,  2.85,  1.00, 11, 10, false);
  addAmberLight(-4.4,  2.85,  1.00,  8,  9, false);
  addAmberLight( 4.4,  2.85,  1.00,  8,  9, false);

  // 2F Hall / Start Bedroom / Safe Room
  addAmberLight( 0.0,  6.00,  0.80, 10, 10, false);
  addAmberLight(-4.4,  6.00,  0.80, 11, 10, false);
  addAmberLight( 4.4,  6.00,  0.80, 10, 10, false);

  // Dark farmyard ground plane outside
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 140),
    new THREE.MeshStandardMaterial({ color: 0x161b12, roughness: 0.98 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  scene.add(ground);

  // =========================================================================
  // 20-Locker Safe Room (2F West Room, Y = 3.90, 10 West / 10 East)
  // =========================================================================
  const Y2 = 3.90;
  const YB = -2.69;
  const codes = new Set();
  while (codes.size < 20) {
    codes.add(String(10000 + Math.floor(Math.random() * 90000)));
  }
  const codeArr = Array.from(codes);
  const lootIndices = [...Array(20).keys()].sort(() => Math.random() - 0.5).slice(0, 4);
  const lootDefs = [
    { id: 'bolt_cutters', name: 'Bolt Cutters',    color: 0xc9382e },
    { id: 'master_key',   name: 'Master Gate Key', color: 0xe6b843 },
    { id: 'fuse',         name: 'Power Fuse',      color: 0x56b9e8 },
    { id: 'mine_key',     name: 'Mine Grate Key',  color: 0x8be26b },
  ];

  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2d3032, roughness: 0.55, metalness: 0.72 });
  for (let i = 0; i < 20; i++) {
    const num = i + 1;
    const isWest = i < 10;
    const idx = isWest ? i : i - 10;
    const row = Math.floor(idx / 5);
    const col = idx % 5;
    const lx = isWest ? -6.15 : -2.65;
    const lz = -2.4 + col * 1.45;
    const ly = Y2 + (row === 0 ? 0.56 : 1.62);
    const doorX = isWest ? lx + 0.30 : lx - 0.30;

    const lockerMesh = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.96, 1.24), ironMat);
    lockerMesh.position.set(lx, ly, lz);
    scene.add(lockerMesh);

    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.28),
      new THREE.MeshBasicMaterial({ map: createNumberPlateTex(num) })
    );
    plate.position.set(doorX + (isWest ? 0.015 : -0.015), ly + 0.20, lz);
    plate.rotation.y = isWest ? Math.PI / 2 : -Math.PI / 2;
    scene.add(plate);

    const lootSlot = lootIndices.indexOf(i);
    lockers.push({
      mesh: lockerMesh,
      type: 'locker',
      num,
      code: codeArr[i],
      unlocked: false,
      loot: lootSlot !== -1 ? lootDefs[lootSlot] : null,
      label: `[E] Locker #${String(num).padStart(2, '0')} — Enter Code`,
    });
    interactables.push(lockers[lockers.length - 1]);
  }

  // Scattered Password Chits across 2F, 1F, and B1 Coal Mine
  const chitMat = new THREE.MeshStandardMaterial({ color: 0xe2d2ab, roughness: 0.88, side: THREE.DoubleSide });
  const chitSpots = [
    // 2F
    [4.4, Y2 + 0.06, 2.2], [3.1, Y2 + 0.06, 3.0], [1.4, Y2 + 0.06, 2.0], [0.2, Y2 + 0.06, 3.4],
    [-1.1, Y2 + 0.06, 3.2], [3.8, Y2 + 0.06, -1.8], [-4.4, Y2 + 0.06, 0.8], [-4.4, Y2 + 0.06, -1.4],
    // 1F
    [-4.2, 0.66, 2.0], [4.2, 0.66, 2.0], [-1.8, 0.66, 3.2], [1.9, 0.66, 3.1],
    [-3.2, 0.66, -1.4], [3.5, 0.66, -1.2],
    // B1 Coal Mine & Tunnel
    [-2.1, YB + 0.06, 3.4], [-3.8, YB + 0.06, 1.8], [1.8, YB + 0.06, -2.0],
    [3.2, YB + 0.06, 2.6], [8.5, YB + 0.06, 0.8], [12.0, YB + 0.06, 0.9],
  ];
  chitSpots.forEach(([cx, cy, cz], i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.2), chitMat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = Math.random() * Math.PI;
    m.position.set(cx, cy, cz);
    scene.add(m);
    const chitObj = {
      mesh: m,
      type: 'chit',
      num: i + 1,
      code: codeArr[i],
      label: `[E] Read Chit #${String(i + 1).padStart(2, '0')}`,
    };
    chits.push(chitObj);
    interactables.push(chitObj);
  });

  // Main Exit Door marker (1F South Front, X=0, Y=1.7, Z=+4.75)
  const exitTrigger = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 2.3, 0.24),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  exitTrigger.position.set(0, 1.75, 4.75);
  scene.add(exitTrigger);
  interactables.push({
    mesh: exitTrigger,
    type: 'main_exit',
    label: '[E] Main Exit Door (Need Bolt Cutters + Master Key)',
  });

  // Mine Escape Grate trigger (deep inside real curving cave tunnel!)
  const mineTrigger = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 2.6, 3.2),
    new THREE.MeshStandardMaterial({ color: 0x303234, metalness: 0.85, roughness: 0.45 })
  );
  mineTrigger.position.set(23.5, -4.7, 0.6);
  scene.add(mineTrigger);
  interactables.push({
    mesh: mineTrigger,
    type: 'mine_exit',
    label: '[E] Mine Escape Grate (Need Fuse + Mine Grate Key)',
  });

  function spawnPickableItem(loot, pos) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.16, 0.34),
      new THREE.MeshStandardMaterial({ color: loot.color, roughness: 0.35, metalness: 0.68 })
    );
    g.add(body);
    g.position.copy(pos);
    scene.add(g);
    const item = {
      mesh: g,
      type: 'item',
      id: loot.id,
      name: loot.name,
      color: loot.color,
      held: false,
      label: `[E] Pick up ${loot.name}`,
    };
    pickables.push(item);
    interactables.push(item);
    return item;
  }

  const waypoints = [
    new THREE.Vector3(-3.0, YB, 1.2),
    new THREE.Vector3( 2.8, YB, 1.6),
    new THREE.Vector3( 3.2, YB, -1.6),
    new THREE.Vector3(-2.5, 0.6, 1.8),
    new THREE.Vector3( 2.8, 0.6, 2.0),
    new THREE.Vector3(-4.2, Y2, 0.8),
    new THREE.Vector3( 3.0, Y2, 1.8),
  ];

  return {
    walkableMeshes,
    wallMeshes,
    interactables,
    lockers,
    chits,
    hidingSpots,
    pickables,
    flickerLights,
    waypoints,
    granny: grannyRoot,
    spawnPickableItem,
    Y2,
    YB,
  };
}

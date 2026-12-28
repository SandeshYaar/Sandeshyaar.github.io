import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import {
  createWallpaperTex,
  createWoodFloorTex,
  createCoalRockTex,
  createTimberTex,
  createCoalSignTex,
  createNumberPlateTex,
  createSackTex,
} from './textures.js';

/**
 * Builds the complete playable multi-floor world:
 *   - Ground Floor (1F, y = 0.0): Grand Hall + Main Exit Door + Stairwell
 *   - Basement (B1, y = -3.2): One huge unified Coal Mine + Inventory Hall + long endless receding tunnel + Exit Grate
 *   - Upper Floor (2F, y = 3.2): Start Bedroom + 20-Locker Safe Room (01-10 West, 11-20 East)
 *
 * Returns scene registries for collisions, interactables, safe lockers, chits, items, hiding spots & patrol waypoints.
 */
export function buildWorld(scene) {
  const colliders = [];     // { minX, maxX, minY, maxY, minZ, maxZ }
  const interactables = []; // { mesh, type, label, ... }
  const lockers = [];       // 20 safe lockers
  const chits = [];         // 20 password chits
  const hidingSpots = [];   // wardrobes / under-bed
  const pickables = [];     // carryable escape items
  const flickerLights = []; // amber mine bulbs

  const wpMat = new THREE.MeshStandardMaterial({ map: createWallpaperTex(3, 1.2), roughness: 0.92 });
  const floorWoodMat = new THREE.MeshStandardMaterial({ map: createWoodFloorTex(4, 4), roughness: 0.85 });
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x221b15, roughness: 0.95 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.82 });
  const rockMat = new THREE.MeshStandardMaterial({ map: createCoalRockTex(3, 2), roughness: 0.96, metalness: 0.05 });
  const rockFloorMat = new THREE.MeshStandardMaterial({ map: createCoalRockTex(4, 4), roughness: 0.97 });
  const timberMat = new THREE.MeshStandardMaterial({ map: createTimberTex(1, 2), roughness: 0.9 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x77736e, roughness: 0.35, metalness: 0.88 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2e2a28, roughness: 0.58, metalness: 0.72 });
  const coalMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.45, metalness: 0.12 });
  const sackMat = new THREE.MeshStandardMaterial({ map: createSackTex(), roughness: 0.95 });
  const signMat = new THREE.MeshStandardMaterial({ map: createCoalSignTex(), roughness: 0.82 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a644, roughness: 0.3, metalness: 0.88 });
  const chitMat = new THREE.MeshStandardMaterial({ color: 0xdfd0ad, roughness: 0.88, side: THREE.DoubleSide });
  const bulbGlowMat = new THREE.MeshBasicMaterial({ color: 0xffb95c });

  function addBox(w, h, d, x, y, z, mat, solid = true, cast = false) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    m.castShadow = cast;
    scene.add(m);
    if (solid) {
      colliders.push({
        minX: x - w / 2, maxX: x + w / 2,
        minY: y - h / 2, maxY: y + h / 2,
        minZ: z - d / 2, maxZ: z + d / 2,
      });
    }
    return m;
  }

  function addAmberLight(x, y, z, intensity = 14, dist = 12, color = 0xffa044, flicker = false) {
    const l = new THREE.PointLight(color, intensity, dist, 1.6);
    l.position.set(x, y, z);
    scene.add(l);
    if (flicker) flickerLights.push({ light: l, base: intensity, phase: Math.random() * 10 });
    return l;
  }

  function addHangingLamp(x, ceilY, z, intensity = 12, dist = 11) {
    addBox(0.05, 0.45, 0.05, x, ceilY - 0.22, z, ironMat, false);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), bulbGlowMat);
    bulb.position.set(x, ceilY - 0.48, z);
    scene.add(bulb);
    addAmberLight(x, ceilY - 0.62, z, intensity, dist, 0xffa44c, true);
  }

  // Generate 20 unique 5-digit passwords & pick 4 winning lockers for escape loot
  const codes = new Set();
  while (codes.size < 20) {
    codes.add(String(10000 + Math.floor(Math.random() * 90000)));
  }
  const codeArr = Array.from(codes);
  const lootIndices = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19]
    .sort(() => Math.random() - 0.5)
    .slice(0, 4);
  const lootDefs = [
    { id: 'bolt_cutters', name: 'Bolt Cutters', color: 0xc9382e },
    { id: 'master_key',   name: 'Master Gate Key', color: 0xe6b843 },
    { id: 'fuse',         name: 'Power Fuse', color: 0x56b9e8 },
    { id: 'mine_key',     name: 'Mine Grate Key', color: 0x8be26b },
  ];

  // =========================================================================
  // 1. GROUND FLOOR (1F, y = 0.0) — Main Hall & Front Exit Door
  //    X in [-7, +7], Z in [-5, +5], ceiling at y = 3.0
  // =========================================================================
  addBox(14, 0.25, 10, 0, -0.125, 0, floorWoodMat, true);
  // South wall (Main Exit Door at x=0, z=+5)
  addBox(5.6, 3.0, 0.3, -4.2, 1.5, 5, wpMat);
  addBox(5.6, 3.0, 0.3,  4.2, 1.5, 5, wpMat);
  addBox(2.8, 0.65, 0.3, 0, 2.675, 5, wpMat);
  // North wall (opening at x in [-1.8, +1.8] to stairs)
  addBox(5.2, 3.0, 0.3, -4.4, 1.5, -5, wpMat);
  addBox(5.2, 3.0, 0.3,  4.4, 1.5, -5, wpMat);
  // West & East walls
  addBox(0.3, 3.0, 10, -7, 1.5, 0, wpMat);
  addBox(0.3, 3.0, 10,  7, 1.5, 0, wpMat);

  // Main Exit Door (requires Bolt Cutters + Master Gate Key)
  const mainDoor = addBox(1.9, 2.35, 0.16, 0, 1.18, 4.92, trimMat, true);
  const plank1 = addBox(1.95, 0.2, 0.1, 0, 1.35, 4.78, timberMat, false);
  const plank2 = addBox(1.95, 0.2, 0.1, 0, 0.85, 4.78, timberMat, false);
  const exitObj = {
    mesh: mainDoor,
    type: 'main_exit',
    label: '[E] Escape Door (Need Bolt Cutters + Master Key)',
    planksCut: false,
    unlocked: false,
    planks: [plank1, plank2],
  };
  interactables.push(exitObj);

  // 1F Ceiling (open over central stair shaft x in [-2.0, +2.0], z in [-5.0, -1.2])
  addBox(5.0, 0.2, 10.0, -4.5, 3.1, 0, ceilMat, true);
  addBox(5.0, 0.2, 10.0,  4.5, 3.1, 0, ceilMat, true);
  addBox(4.0, 0.2, 6.2,   0.0, 3.1, 1.9, ceilMat, true);

  addHangingLamp(0, 3.0, 1.2, 11, 11);
  addHangingLamp(-4.5, 3.0, 0.2, 7, 8);
  addHangingLamp(4.5, 3.0, 0.2, 7, 8);

  // Decorative 1F Rug & Table
  const rug = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.03, 2.4), new THREE.MeshStandardMaterial({ color: 0x5c1a1c, roughness: 0.96 }));
  rug.position.set(0, 0.015, 1.5);
  scene.add(rug);
  addBox(1.5, 0.82, 0.85, -5.2, 0.41, 2.6, trimMat, true);
  addBox(1.5, 0.82, 0.85,  5.2, 0.41, 2.6, trimMat, true);

  // Hideable Wardrobe on 1F East
  const w1f = addBox(1.2, 2.2, 0.72, 6.3, 1.1, -2.5, trimMat, true);
  const hide1f = { mesh: w1f, type: 'hide', label: '[Q] Hide in Wardrobe', pos: new THREE.Vector3(5.6, 1.55, -2.5), active: false };
  hidingSpots.push(hide1f);
  interactables.push(hide1f);

  // =========================================================================
  // 2. B1 UNIFIED COAL MINE & INVENTORY HALL (y = -3.2) + ENDLESS TUNNEL
  //    ONE single huge wide-open hall: X in [-7, +7], Z in [-5, +5], H = 3.0m
  // =========================================================================
  const YB = -3.2;
  addBox(14.2, 0.25, 10.2, 0, YB - 0.125, 0, rockFloorMat, true);
  // Craggy rock walls around entire unified B1 hall
  addBox(14.2, 3.1, 0.35, 0, YB + 1.55, 5.1, rockMat);   // South
  addBox(5.2, 3.1, 0.35, -4.5, YB + 1.55, -5.1, rockMat);// North-W
  addBox(5.2, 3.1, 0.35,  4.5, YB + 1.55, -5.1, rockMat);// North-E
  addBox(0.35, 3.1, 10.2, -7.1, YB + 1.55, 0, rockMat);  // West
  // East wall with wide Coal Mine portal opening (z in [-1.8, +1.8])
  addBox(0.35, 3.1, 3.4, 7.1, YB + 1.55, -3.5, rockMat);
  addBox(0.35, 3.1, 3.4, 7.1, YB + 1.55,  3.5, rockMat);
  addBox(0.35, 0.7, 3.6, 7.1, YB + 2.75,  0.0, rockMat);

  // Heavy Timber Support Arches across the whole Coal Mine hall
  for (const ax of [-5.2, -2.0, 1.2, 4.4, 6.75]) {
    addBox(0.28, 3.0, 0.28, ax, YB + 1.5, -4.75, timberMat);
    addBox(0.28, 3.0, 0.28, ax, YB + 1.5,  4.75, timberMat);
    addBox(0.28, 0.28, 9.8, ax, YB + 2.86, 0, timberMat, false);
  }

  // Hero "COAL MINE" Portal & Sign
  addBox(0.38, 2.5, 0.32, 6.82, YB + 1.25, -1.9, timberMat);
  addBox(0.38, 2.5, 0.32, 6.82, YB + 1.25,  1.9, timberMat);
  addBox(0.4,  0.34, 4.2, 6.82, YB + 2.52,  0.0, timberMat, false);
  const signMesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.68, 2.9), signMat);
  signMesh.position.set(6.58, YB + 2.55, 0);
  scene.add(signMesh);

  // Steel Railroad Tracks running across the hall into the endless tunnel
  for (let tx = -3.0; tx <= 28.0; tx += 0.65) {
    addBox(0.16, 0.05, 1.45, tx, YB + 0.025, 0, timberMat, false);
  }
  addBox(32.0, 0.08, 0.08, 12.5, YB + 0.09, -0.45, railMat, false);
  addBox(32.0, 0.08, 0.08, 12.5, YB + 0.09,  0.45, railMat, false);

  // Detailed Coal Minecart sitting at the portal entrance
  const cartGroup = new THREE.Group();
  cartGroup.position.set(4.5, YB + 0.45, 0);
  const cartTub = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.72, 1.05), ironMat);
  cartTub.position.y = 0.25;
  cartGroup.add(cartTub);
  const coalHeap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 1), coalMat);
  coalHeap.scale.set(1.2, 0.52, 0.85);
  coalHeap.position.y = 0.66;
  cartGroup.add(coalHeap);
  for (const wx of [-0.46, 0.46]) {
    for (const wz of [-0.45, 0.45]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 12), railMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, -0.18, wz);
      cartGroup.add(wheel);
    }
  }
  scene.add(cartGroup);

  // Inventory Area: Shelving Racks, Workbench, Burlap COAL Sacks & Barrels
  for (const rz of [-3.6, 3.6]) {
    addBox(2.4, 2.2, 0.75, -5.0, YB + 1.1, rz, ironMat, true);
    addBox(1.8, 0.6, 0.6, -5.0, YB + 2.5, rz, coalMat, false);
  }
  // Workbench along South wall
  addBox(2.6, 0.9, 0.9, -1.6, YB + 0.45, 4.35, timberMat, true);
  // Burlap COAL sacks stack
  for (const [sx, sz] of [[2.8, 4.2], [3.55, 4.1], [4.25, 4.25]]) {
    const sack = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.82, 0.44), sackMat);
    sack.position.set(sx, YB + 0.41, sz);
    sack.rotation.y = (Math.random() - 0.5) * 0.4;
    scene.add(sack);
  }
  // Hanging warm amber caged lamps across the Coal Mine hall
  addHangingLamp(-3.2, YB + 2.85, 0.0, 14, 13);
  addHangingLamp( 1.4, YB + 2.85, 0.0, 15, 13);
  addHangingLamp( 5.4, YB + 2.85, 0.0, 12, 11);

  // ENDLESS-FEELING COAL MINE TUNNEL (X = 7.0 .. 29.0) + Exit Grate
  addBox(22.5, 0.25, 4.2, 18.2, YB - 0.125, 0, rockFloorMat, true);
  addBox(22.5, 0.3,  4.2, 18.2, YB + 2.85,  0, rockMat, false);
  addBox(22.5, 3.0, 0.35, 18.2, YB + 1.5, -2.1, rockMat, true);
  addBox(22.5, 3.0, 0.35, 18.2, YB + 1.5,  2.1, rockMat, true);
  for (let i = 0; i < 6; i++) {
    const tx = 9.5 + i * 3.4;
    addBox(0.24, 2.85, 0.24, tx, YB + 1.42, -1.78, timberMat, false);
    addBox(0.24, 2.85, 0.24, tx, YB + 1.42,  1.78, timberMat, false);
    addBox(0.24, 0.24, 3.85, tx, YB + 2.66,  0.0,  timberMat, false);
    const inten = Math.max(1.8, 11 * Math.pow(0.62, i));
    addAmberLight(tx, YB + 2.35, 0, inten, 9.5, 0xff9238, true);
  }
  const grateMesh = addBox(0.22, 2.65, 3.8, 28.6, YB + 1.32, 0, ironMat, true);
  interactables.push({
    mesh: grateMesh,
    type: 'mine_exit',
    label: '[E] Mine Escape Grate (Need Fuse + Mine Grate Key)',
  });

  // =========================================================================
  // 3. UPPER FLOOR (2F, y = 3.2) — Start Bedroom + 20-LOCKER SAFE ROOM
  //    X in [-7, +7], Z in [-5, +5], ceiling at y = 6.2
  // =========================================================================
  const Y2 = 3.2;
  addBox(14, 0.2, 10, 0, Y2 + 3.05, 0, ceilMat, false);
  // Outer walls
  addBox(14, 3.1, 0.3, 0, Y2 + 1.55, 5, wpMat);
  addBox(5.2, 3.1, 0.3, -4.4, Y2 + 1.55, -5, wpMat);
  addBox(5.2, 3.1, 0.3,  4.4, Y2 + 1.55, -5, wpMat);
  addBox(0.3, 3.1, 10, -7, Y2 + 1.55, 0, wpMat);
  addBox(0.3, 3.1, 10,  7, Y2 + 1.55, 0, wpMat);

  addHangingLamp(-4.5, Y2 + 3.0, 0.5, 10, 11);
  addHangingLamp( 4.5, Y2 + 3.0, 0.5, 10, 11);
  addHangingLamp( 0.0, Y2 + 3.0, 2.5,  8, 10);

  // Start Bedroom Hideable Wardrobe (East corner near spawn)
  const w2f = addBox(1.2, 2.2, 0.72, 6.2, Y2 + 1.1, 3.2, trimMat, true);
  const hide2f = { mesh: w2f, type: 'hide', label: '[Q] Hide in Wardrobe', pos: new THREE.Vector3(5.5, Y2 + 1.55, 3.2), active: false };
  hidingSpots.push(hide2f);
  interactables.push(hide2f);

  // Bed inside Start Bedroom
  addBox(1.5, 0.52, 2.2, 5.2, Y2 + 0.26, 0.4, new THREE.MeshStandardMaterial({ color: 0x5c4a3d, roughness: 0.9 }));

  // 20-LOCKER SAFE ROOM (West half of 2F: 10 lockers West wall, 10 lockers inner divider)
  for (let i = 0; i < 20; i++) {
    const num = i + 1;
    const isWest = i < 10;
    const idx = isWest ? i : i - 10;
    const row = Math.floor(idx / 5); // 0 = lower, 1 = upper
    const col = idx % 5;
    const lx = isWest ? -6.45 : -2.65;
    const lz = -3.4 + col * 1.65;
    const ly = Y2 + (row === 0 ? 0.62 : 1.78);
    const doorFaceX = isWest ? lx + 0.34 : lx - 0.34;

    const lockerMesh = addBox(0.62, 1.02, 1.38, lx, ly, lz, ironMat, true);
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.30),
      new THREE.MeshBasicMaterial({ map: createNumberPlateTex(num) })
    );
    plate.position.set(doorFaceX + (isWest ? 0.01 : -0.01), ly + 0.22, lz);
    plate.rotation.y = isWest ? Math.PI / 2 : -Math.PI / 2;
    scene.add(plate);

    const lootSlot = lootIndices.indexOf(i);
    const loot = lootSlot !== -1 ? lootDefs[lootSlot] : null;
    const lockerObj = {
      mesh: lockerMesh,
      type: 'locker',
      num,
      code: codeArr[i],
      unlocked: false,
      loot,
      label: `[E] Locker #${String(num).padStart(2, '0')} — Enter Code`,
    };
    lockers.push(lockerObj);
    interactables.push(lockerObj);
  }

  // =========================================================================
  // 4. CONNECTING STAIRWELLS (North bay, X in [-1.9, +1.9], Z in [-5.0, -1.2])
  //    Walkable ramp slabs so walking up/down feels silky smooth!
  // =========================================================================
  addBox(4.0, 0.25, 3.8, 0, -3.2 - 0.125, -3.2, rockFloorMat, true);
  // Stairs B1 (-3.2) <-> 1F (0.0)
  for (let s = 0; s < 10; s++) {
    const t = (s + 0.5) / 10;
    addBox(1.8, 0.28, 0.42, -0.95, YB + t * 3.2, -4.6 + t * 3.6, timberMat, true);
  }
  // Stairs 1F (0.0) <-> 2F (+3.2)
  for (let s = 0; s < 10; s++) {
    const t = (s + 0.5) / 10;
    addBox(1.8, 0.28, 0.42,  0.95, 0.0 + t * 3.2, -4.6 + t * 3.6, timberMat, true);
  }

  // =========================================================================
  // 5. SCATTER 20 PASSWORD CHITS ACROSS 2F, 1F, AND B1 COAL MINE
  // =========================================================================
  const chitSpots = [
    // 2F Start Bedroom & Hall
    [5.0, Y2 + 0.55, 0.6], [4.1, Y2 + 0.04, 2.8], [2.4, Y2 + 0.04, 3.4], [0.5, Y2 + 0.04, 2.2],
    [-1.2, Y2 + 0.04, 3.8], [3.2, Y2 + 0.04, -2.5], [-4.5, Y2 + 0.04, 1.0], [-4.5, Y2 + 0.04, -1.8],
    // 1F Main Hall
    [-5.2, 0.85, 2.6], [5.2, 0.85, 2.6], [-2.5, 0.04, 3.2], [2.4, 0.04, 3.5],
    [-3.6, 0.04, -1.5], [3.8, 0.04, -1.2],
    // B1 Coal Mine Basement & Tunnel
    [-1.6, YB + 0.92, 4.35], [-3.8, YB + 0.05, 1.8], [1.8, YB + 0.05, -2.5],
    [3.2, YB + 0.05, 2.6], [8.5, YB + 0.05, -0.9], [12.0, YB + 0.05, 0.9],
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

  // Helper to spawn a carryable escape item mesh (from unlocked safe or floor)
  function spawnPickableItem(loot, pos) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.16, 0.34),
      new THREE.MeshStandardMaterial({ color: loot.color, roughness: 0.38, metalness: 0.65 })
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

  // Also add ambient hemisphere light + subtle moonlight so rooms are moody but readable
  const hemi = new THREE.HemisphereLight(0x4b5c82, 0x261a12, 0.52);
  scene.add(hemi);

  // Patrol waypoints for Granny across 1F, 2F, and B1 Coal Mine
  const waypoints = [
    new THREE.Vector3(-3.0, 0.0, 2.0),
    new THREE.Vector3( 3.2, 0.0, 2.2),
    new THREE.Vector3( 2.8, 0.0, -2.0),
    new THREE.Vector3(-3.2, 0.0, -2.2),
    new THREE.Vector3( 0.0, YB,  1.6),
    new THREE.Vector3( 4.0, YB, -1.8),
    new THREE.Vector3(-3.8, YB,  0.0),
    new THREE.Vector3( 2.5, Y2,  2.4),
    new THREE.Vector3(-4.2, Y2,  0.2),
  ];

  // Build Granny procedural horror character
  const granny = new THREE.Group();
  const dressMat = new THREE.MeshStandardMaterial({ color: 0x8f8a82, roughness: 0.92 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xbcb3a4, roughness: 0.78 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x625f5b, roughness: 0.95 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 1.18, 10), dressMat);
  body.position.y = 0.62;
  granny.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), skinMat);
  head.position.y = 1.40;
  granny.add(head);
  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), hairMat);
  bun.position.set(0, 1.42, -0.19);
  granny.add(bun);
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeMat);
  eyeL.position.set(-0.075, 1.43, 0.185);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.075;
  granny.add(eyeL, eyeR);

  // Bloody bat in right hand
  const batPivot = new THREE.Group();
  batPivot.position.set(0.32, 1.05, 0.12);
  const bat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.022, 0.85, 8),
    new THREE.MeshStandardMaterial({ color: 0x5c3622, roughness: 0.85 })
  );
  bat.position.y = 0.35;
  bat.rotation.x = 0.35;
  batPivot.add(bat);
  granny.add(batPivot);

  granny.position.set(-3.2, 0.0, 2.2);
  scene.add(granny);

  return {
    colliders,
    interactables,
    lockers,
    chits,
    hidingSpots,
    pickables,
    flickerLights,
    waypoints,
    granny,
    batPivot,
    exitObj,
    spawnPickableItem,
    brassMat,
    Y2,
    YB,
  };
}

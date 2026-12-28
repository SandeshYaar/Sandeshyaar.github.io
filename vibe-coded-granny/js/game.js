import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { buildWorld } from './world.js';
import { audio } from './audio.js';

// =========================================================================
// Scene, Renderer & Camera
// =========================================================================
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x060609);
scene.fog = new THREE.FogExp2(0x080709, 0.068);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.05, 80);
scene.add(camera);

// Headlamp attached to camera (F toggles!)
const headlamp = new THREE.SpotLight(0xfff1d6, 22, 18, Math.PI / 5.2, 0.55, 1.3);
headlamp.position.set(0, 0, 0);
const headlampTarget = new THREE.Object3D();
headlampTarget.position.set(0, -0.05, -6);
camera.add(headlamp);
camera.add(headlampTarget);
headlamp.target = headlampTarget;
let headlampOn = true;

// Right-hand held item holder (always bottom-right corner!)
const handGroup = new THREE.Group();
handGroup.position.set(0.36, -0.28, -0.58);
camera.add(handGroup);

// Build multi-floor world
let world = buildWorld(scene);

// =========================================================================
// Game State
// =========================================================================
const STATE = { LOBBY: 'lobby', PLAY: 'play', PAUSE: 'pause', KEYPAD: 'keypad', CHIT: 'chit', END: 'end' };
let mode = STATE.LOBBY;
let difficulty = 'normal';
let night = 1;
const maxNights = 5;

const player = {
  pos: new THREE.Vector3(5.0, world.Y2 + 1.55, 2.2),
  yaw: Math.PI * 0.65,
  pitch: 0,
  height: 1.55,
  radius: 0.36,
  hiding: null,
  heldItem: null,
  inventory: new Set(),
  stepTimer: 0,
};

const grannyAI = {
  pos: new THREE.Vector3(-3.2, 0.0, 2.2),
  wpIndex: 0,
  alertPos: null,
  alertTimer: 0,
  chasing: false,
  spotCooldown: 0,
};

let activeLocker = null;
let keypadInput = '';
let toastTimer = 0;

// UI refs
const elLobby = document.getElementById('lobby');
const elHud = document.getElementById('hud');
const elNight = document.getElementById('hud-night');
const elLoc = document.getElementById('hud-location');
const elPrompt = document.getElementById('hud-prompt');
const elToast = document.getElementById('hud-toast');
const elHiding = document.getElementById('hud-hiding');
const elFlash = document.getElementById('flash-overlay');
const elPause = document.getElementById('pause-modal');
const elKeypad = document.getElementById('keypad-modal');
const elKpTitle = document.getElementById('kp-title');
const elKpLcd = document.getElementById('kp-lcd');
const elKpGreen = document.getElementById('kp-led-green');
const elKpRed = document.getElementById('kp-led-red');
const elChit = document.getElementById('chit-modal');
const elChitLocker = document.getElementById('chit-locker');
const elChitCode = document.getElementById('chit-code');
const elEnd = document.getElementById('end-modal');
const elEndTitle = document.getElementById('end-title');
const elEndDesc = document.getElementById('end-desc');

function showToast(msg, dur = 2.6) {
  elToast.textContent = msg;
  elToast.classList.remove('hidden');
  toastTimer = dur;
}

function setMode(next) {
  mode = next;
  elLobby.classList.toggle('hidden', next !== STATE.LOBBY);
  elHud.classList.toggle('hidden', next !== STATE.PLAY);
  elPause.classList.toggle('hidden', next !== STATE.PAUSE);
  elKeypad.classList.toggle('hidden', next !== STATE.KEYPAD);
  elChit.classList.toggle('hidden', next !== STATE.CHIT);
  elEnd.classList.toggle('hidden', next !== STATE.END);

  if (next === STATE.PLAY) {
    canvas.requestPointerLock?.();
  } else {
    if (document.pointerLockElement) document.exitPointerLock?.();
  }
}

function updateHandVisual() {
  while (handGroup.children.length > 0) handGroup.remove(handGroup.children[0]);
  if (player.heldItem) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.11, 0.24),
      new THREE.MeshStandardMaterial({ color: player.heldItem.color, roughness: 0.35, metalness: 0.65 })
    );
    handGroup.add(m);
  }
}

function alertGranny(pos, duration = 7) {
  const hearMult = difficulty === 'hard' ? 1.5 : difficulty === 'easy' ? 0.65 : 1.0;
  if (grannyAI.pos.distanceTo(pos) <= 13 * hearMult) {
    grannyAI.alertPos = pos.clone();
    grannyAI.alertTimer = duration;
  }
}

function startNewRun() {
  audio.unlock();
  night = 1;
  player.inventory.clear();
  player.heldItem = null;
  player.hiding = null;
  updateHandVisual();
  // Reset scene cleanly
  while (scene.children.length > 0) scene.remove(scene.children[0]);
  scene.add(camera);
  world = buildWorld(scene);
  resetPositionsForNight();
  elNight.textContent = `NIGHT ${night}`;
  setMode(STATE.PLAY);
  showToast('Find escape items & explore the Coal Mine below');
}

function resetPositionsForNight() {
  player.pos.set(5.0, world.Y2 + 1.55, 2.2);
  player.yaw = Math.PI * 0.65;
  player.pitch = 0;
  player.hiding = null;
  elHiding.classList.add('hidden');
  grannyAI.pos.set(-3.2, 0.0, 2.2);
  grannyAI.chasing = false;
  grannyAI.alertPos = null;
  grannyAI.alertTimer = 0;
}

// =========================================================================
// Controls & Input
// =========================================================================
const keys = new Set();
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  keys.add(e.code);

  if (mode === STATE.PLAY) {
    if (e.code === 'KeyF') {
      headlampOn = !headlampOn;
      headlamp.visible = headlampOn;
      audio.playClick();
    } else if (e.code === 'KeyE') {
      tryInteract();
    } else if (e.code === 'KeyG') {
      dropHeldItem();
    } else if (e.code === 'KeyQ') {
      toggleHide();
    } else if (e.code === 'Escape') {
      setMode(STATE.PAUSE);
    }
  } else if (mode === STATE.KEYPAD) {
    if (e.code === 'Escape') setMode(STATE.PLAY);
    else if (e.code === 'Backspace') kpClear();
    else if (e.code === 'Enter') kpEnter();
    else if (e.key >= '0' && e.key <= '9') kpDigit(e.key);
  } else if (mode === STATE.CHIT) {
    if (e.code === 'Escape' || e.code === 'KeyE') setMode(STATE.PLAY);
  } else if (mode === STATE.PAUSE) {
    if (e.code === 'Escape') setMode(STATE.PLAY);
  }
});

window.addEventListener('keyup', (e) => keys.delete(e.code));

document.addEventListener('mousemove', (e) => {
  if (mode !== STATE.PLAY || document.pointerLockElement !== canvas) return;
  const sens = 0.0022;
  player.yaw -= e.movementX * sens;
  player.pitch = Math.max(-1.35, Math.min(1.35, player.pitch - e.movementY * sens));
});

canvas.addEventListener('click', () => {
  if (mode === STATE.PLAY && document.pointerLockElement !== canvas) {
    audio.unlock();
    canvas.requestPointerLock?.();
  }
});

document.addEventListener('pointerlockchange', () => {
  if (mode === STATE.PLAY && document.pointerLockElement !== canvas) {
    setMode(STATE.PAUSE);
  }
});

// Lobby buttons
document.querySelectorAll('.diff-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.diff-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    difficulty = btn.dataset.diff;
  });
});
document.getElementById('btn-play').addEventListener('click', startNewRun);
document.getElementById('btn-lobby-controls').addEventListener('click', () => setMode(STATE.PAUSE));
document.getElementById('btn-resume').addEventListener('click', () => {
  if (night >= 1 && !elLobby.classList.contains('was-started')) {
    setMode(STATE.PLAY);
  } else {
    setMode(STATE.PLAY);
  }
});
document.getElementById('btn-restart').addEventListener('click', startNewRun);
document.getElementById('btn-to-lobby').addEventListener('click', () => setMode(STATE.LOBBY));
document.getElementById('btn-end-retry').addEventListener('click', startNewRun);
document.getElementById('btn-end-lobby').addEventListener('click', () => setMode(STATE.LOBBY));
document.getElementById('chit-close').addEventListener('click', () => setMode(STATE.PLAY));

// =========================================================================
// Safe Room Clickable Mouse Dial Pad (CLEAR / ENTER)
// =========================================================================
function refreshKeypadUI() {
  elKpLcd.textContent = keypadInput.padEnd(5, '_');
}

function kpDigit(d) {
  if (keypadInput.length >= 5) return;
  keypadInput += d;
  audio.playKeyBeep(null);
  refreshKeypadUI();
}

function kpClear() {
  keypadInput = '';
  elKpRed.classList.add('on');
  elKpGreen.classList.remove('on');
  audio.playClick();
  refreshKeypadUI();
}

function kpEnter() {
  if (!activeLocker) return;
  if (keypadInput === activeLocker.code) {
    activeLocker.unlocked = true;
    elKpGreen.classList.add('on');
    elKpRed.classList.remove('on');
    audio.playKeyBeep(true);
    setTimeout(() => {
      if (activeLocker.loot) {
        const dropPos = activeLocker.mesh.position.clone();
        dropPos.x += activeLocker.num <= 10 ? 0.85 : -0.85;
        dropPos.y = world.Y2 + 0.16;
        world.spawnPickableItem(activeLocker.loot, dropPos);
        showToast(`Unlocked! Found ${activeLocker.loot.name}`, 3.5);
        activeLocker.label = `Locker #${String(activeLocker.num).padStart(2, '0')} (Opened)`;
      } else {
        showToast(`Locker #${String(activeLocker.num).padStart(2, '0')} is EMPTY`, 2.8);
        activeLocker.label = `Locker #${String(activeLocker.num).padStart(2, '0')} (Empty)`;
      }
      setMode(STATE.PLAY);
    }, 380);
  } else {
    elKpRed.classList.add('on');
    elKpGreen.classList.remove('on');
    audio.playKeyBeep(false);
    keypadInput = '';
    refreshKeypadUI();
    showToast('Wrong 5-digit code!', 2.0);
  }
}

document.querySelectorAll('.kp-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const val = btn.dataset.key;
    if (val === 'CLEAR') kpClear();
    else if (val === 'ENTER') kpEnter();
    else kpDigit(val);
  });
});
document.getElementById('kp-close').addEventListener('click', () => setMode(STATE.PLAY));

// =========================================================================
// Raycast Interaction, Items & Hiding
// =========================================================================
const raycaster = new THREE.Raycaster();
raycaster.far = 3.2;

function getLookTarget() {
  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
  const meshes = world.interactables.filter((i) => i.mesh.visible).map((i) => i.mesh);
  const hits = raycaster.intersectObjects(meshes, true);
  if (!hits.length) return null;
  let obj = hits[0].object;
  while (obj) {
    const found = world.interactables.find((it) => it.mesh === obj);
    if (found) return found;
    obj = obj.parent;
  }
  return null;
}

function tryInteract() {
  if (player.hiding) return;
  const target = getLookTarget();
  if (!target) return;

  if (target.type === 'chit') {
    audio.playPickup();
    elChitLocker.textContent = `LOCKER #${String(target.num).padStart(2, '0')}`;
    elChitCode.textContent = target.code;
    setMode(STATE.CHIT);
  } else if (target.type === 'locker') {
    if (target.unlocked) {
      showToast('This locker is already open.');
      return;
    }
    activeLocker = target;
    keypadInput = '';
    elKpTitle.textContent = `LOCKER #${String(target.num).padStart(2, '0')}`;
    elKpGreen.classList.remove('on');
    elKpRed.classList.add('on');
    refreshKeypadUI();
    audio.playClick();
    setMode(STATE.KEYPAD);
  } else if (target.type === 'item') {
    if (player.heldItem) {
      showToast('Drop your current item first [G]');
      return;
    }
    player.heldItem = target;
    player.inventory.add(target.id);
    target.mesh.visible = false;
    updateHandVisual();
    audio.playPickup();
    showToast(`Picked up ${target.name}`);
  } else if (target.type === 'main_exit') {
    if (player.inventory.has('bolt_cutters') && player.inventory.has('master_key')) {
      audio.playWin();
      elEndTitle.textContent = 'YOU ESCAPED!';
      elEndDesc.textContent = 'You unlocked the Main Exit Door and escaped the farm alive.';
      setMode(STATE.END);
    } else {
      audio.playDoor();
      showToast('Need Bolt Cutters + Master Gate Key from the Safe Room!');
    }
  } else if (target.type === 'mine_exit') {
    if (player.inventory.has('fuse') && player.inventory.has('mine_key')) {
      audio.playWin();
      elEndTitle.textContent = 'YOU ESCAPED!';
      elEndDesc.textContent = 'You powered the Coal Mine grate and escaped through the underground tunnel!';
      setMode(STATE.END);
    } else {
      audio.playDoor();
      showToast('Need Power Fuse + Mine Grate Key from the Safe Room!');
    }
  }
}

function dropHeldItem() {
  if (!player.heldItem) return;
  const item = player.heldItem;
  const fwd = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(0, player.yaw, 0));
  item.mesh.position.copy(player.pos).addScaledVector(fwd, 0.9);
  item.mesh.position.y -= 1.25;
  item.mesh.visible = true;
  player.heldItem = null;
  updateHandVisual();
  audio.playDrop();
  alertGranny(item.mesh.position, 8.5);
  showToast('Item dropped — Granny heard that!');
}

function toggleHide() {
  if (player.hiding) {
    player.hiding = null;
    elHiding.classList.add('hidden');
    audio.playDoor();
    return;
  }
  const target = getLookTarget();
  if (target && target.type === 'hide') {
    player.hiding = target;
    headlampOn = false;
    headlamp.visible = false;
    elHiding.classList.remove('hidden');
    audio.playDoor();
  }
}

// =========================================================================
// Physics, Collisions & Main Loop
// =========================================================================
function collidesAt(nx, ny, nz) {
  const r = player.radius;
  const feet = ny - player.height + 0.12;
  const head = ny + 0.1;
  for (const c of world.colliders) {
    if (
      nx + r > c.minX && nx - r < c.maxX &&
      nz + r > c.minZ && nz - r < c.maxZ &&
      head > c.minY && feet < c.maxY
    ) {
      return true;
    }
  }
  return false;
}

function resolveFloorY(x, curFeetY, z) {
  let best = -999;
  for (const c of world.colliders) {
    if (x >= c.minX - 0.18 && x <= c.maxX + 0.18 && z >= c.minZ - 0.18 && z <= c.maxZ + 0.18) {
      if (c.maxY <= curFeetY + 0.55 && c.maxY > best) {
        best = c.maxY;
      }
    }
  }
  return best === -999 ? curFeetY : best;
}

function handleCaught() {
  audio.playHit();
  elFlash.style.background = 'rgba(180, 0, 0, 0.72)';
  setTimeout(() => { elFlash.style.background = 'rgba(180, 0, 0, 0)'; }, 380);
  if (night >= maxNights) {
    elEndTitle.textContent = 'GAME OVER';
    elEndDesc.textContent = 'You ran out of nights. Granny caught you on Night 5.';
    setMode(STATE.END);
  } else {
    night += 1;
    elNight.textContent = `NIGHT ${night}`;
    resetPositionsForNight();
    showToast(`Granny caught you! Waking up on Night ${night}...`, 3.5);
  }
}

const clock = new THREE.Clock();
let lobbyAngle = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  // Subtle amber mine light flicker
  const t = performance.now() * 0.004;
  for (const fl of world.flickerLights) {
    fl.light.intensity = fl.base * (0.88 + 0.12 * Math.sin(t + fl.phase) * Math.cos(t * 2.3));
  }

  // Live cinematic Coal Mine backdrop camera in Lobby!
  if (mode === STATE.LOBBY) {
    lobbyAngle += dt * 0.18;
    camera.position.set(-2.5 + Math.sin(lobbyAngle) * 1.1, world.YB + 1.55, 1.4 + Math.cos(lobbyAngle) * 0.7);
    camera.lookAt(6.5, world.YB + 1.35, 0);
    renderer.render(scene, camera);
    return;
  }

  if (mode === STATE.PLAY) {
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) elToast.classList.add('hidden');
    }

    // Player Movement
    if (!player.hiding) {
      const fwd = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), player.yaw);
      const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), player.yaw);
      const move = new THREE.Vector3();
      if (keys.has('KeyW')) move.add(fwd);
      if (keys.has('KeyS')) move.sub(fwd);
      if (keys.has('KeyD')) move.add(right);
      if (keys.has('KeyA')) move.sub(right);
      if (move.lengthSq() > 0) {
        move.normalize();
        const speed = keys.has('ShiftLeft') ? 4.4 : 2.95;
        const nx = player.pos.x + move.x * speed * dt;
        const nz = player.pos.z + move.z * speed * dt;
        const floorY = resolveFloorY(nx, player.pos.y - player.height, nz);
        const ny = floorY + player.height;
        if (!collidesAt(nx, ny, player.pos.z)) player.pos.x = nx;
        if (!collidesAt(player.pos.x, ny, nz)) player.pos.z = nz;
        const targetFeet = resolveFloorY(player.pos.x, player.pos.y - player.height, player.pos.z);
        player.pos.y = THREE.MathUtils.lerp(player.pos.y, targetFeet + player.height, Math.min(1, dt * 12));

        player.stepTimer -= dt;
        if (player.stepTimer <= 0) {
          audio.playStep(player.pos.y < -1.0);
          player.stepTimer = keys.has('ShiftLeft') ? 0.32 : 0.48;
          if (keys.has('ShiftLeft')) alertGranny(player.pos, 4.5);
        }
      }
    }

    camera.position.copy(player.pos);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = player.yaw;
    camera.rotation.x = player.pitch;

    // Location badge
    if (player.pos.y < -1.5) elLoc.textContent = player.pos.x > 6.6 ? 'COAL MINE TUNNEL' : 'B1 — COAL MINE & STORAGE';
    else if (player.pos.y > 2.0) elLoc.textContent = player.pos.x < -1.5 ? '2F — 20-LOCKER SAFE ROOM' : '2F — START BEDROOM';
    else elLoc.textContent = '1F — MAIN HALL';

    // Context prompt (ONLY when aiming directly at an interactable)
    const look = getLookTarget();
    if (look && !player.hiding) {
      elPrompt.textContent = look.label;
      elPrompt.classList.remove('hidden');
    } else {
      elPrompt.classList.add('hidden');
    }

    // Granny AI
    const dist = grannyAI.pos.distanceTo(player.pos);
    const sameFloor = Math.abs(grannyAI.pos.y - (player.pos.y - player.height)) < 1.8;
    const speedBase = difficulty === 'hard' ? 2.6 : difficulty === 'easy' ? 1.55 : 2.05;
    if (grannyAI.spotCooldown > 0) grannyAI.spotCooldown -= dt;

    if (!player.hiding && sameFloor && dist < (headlampOn ? 8.2 : 4.2)) {
      if (!grannyAI.chasing && grannyAI.spotCooldown <= 0) {
        audio.playSpotSting();
        grannyAI.spotCooldown = 4.0;
      }
      grannyAI.chasing = true;
      grannyAI.alertPos = player.pos.clone();
      grannyAI.alertTimer = 5.0;
    } else if (grannyAI.alertTimer > 0) {
      grannyAI.alertTimer -= dt;
      if (grannyAI.alertTimer <= 0) {
        grannyAI.chasing = false;
        grannyAI.alertPos = null;
      }
    }

    let targetPt = world.waypoints[grannyAI.wpIndex];
    if (grannyAI.alertPos) targetPt = grannyAI.alertPos;
    const dir = new THREE.Vector3().subVectors(targetPt, grannyAI.pos);
    if (dir.length() > 0.6) {
      dir.normalize();
      const spd = grannyAI.chasing ? speedBase * 1.25 : speedBase * 0.72;
      grannyAI.pos.addScaledVector(dir, spd * dt);
      world.granny.position.copy(grannyAI.pos);
      world.granny.rotation.y = Math.atan2(dir.x, dir.z);
      world.batPivot.rotation.x = Math.sin(t * 2.5) * 0.25;
    } else if (!grannyAI.chasing) {
      grannyAI.wpIndex = (grannyAI.wpIndex + 1) % world.waypoints.length;
    }

    if (!player.hiding && sameFloor && dist < 1.25) {
      handleCaught();
    }
  }

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();

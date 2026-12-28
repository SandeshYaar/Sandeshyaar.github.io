import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function toTex(canvas, repeatX = 1, repeatY = 1) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  return t;
}

export function createWallpaperTex(rx = 2, ry = 1) {
  const [c, g] = makeCanvas(256, 256);
  g.fillStyle = '#4a4235';
  g.fillRect(0, 0, 256, 256);
  // Vertical stripes & subtle damask motifs
  for (let x = 0; x < 256; x += 32) {
    g.fillStyle = x % 64 === 0 ? 'rgba(92,82,64,0.35)' : 'rgba(42,36,28,0.35)';
    g.fillRect(x, 0, 16, 256);
  }
  g.strokeStyle = 'rgba(130, 118, 92, 0.32)';
  g.lineWidth = 2;
  for (let y = 32; y < 256; y += 64) {
    for (let x = 32; x < 256; x += 64) {
      g.beginPath();
      g.moveTo(x, y - 16);
      g.lineTo(x + 14, y);
      g.lineTo(x, y + 16);
      g.lineTo(x - 14, y);
      g.closePath();
      g.stroke();
    }
  }
  // Grime patches
  for (let i = 0; i < 180; i++) {
    g.fillStyle = `rgba(20,16,12,${Math.random() * 0.14})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 8 + Math.random() * 22, 8 + Math.random() * 22);
  }
  return toTex(c, rx, ry);
}

export function createWoodFloorTex(rx = 3, ry = 3) {
  const [c, g] = makeCanvas(256, 256);
  g.fillStyle = '#2d2015';
  g.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const tone = 38 + Math.floor(Math.random() * 24);
    g.fillStyle = `rgb(${tone + 14}, ${tone + 2}, ${tone - 10})`;
    g.fillRect(0, y + 1, 256, 30);
    for (let s = 0; s < 14; s++) {
      g.fillStyle = `rgba(18,12,8,${Math.random() * 0.25})`;
      g.fillRect(0, y + Math.random() * 30, 256, 1.5);
    }
    g.fillStyle = '#140e09';
    g.fillRect(0, y, 256, 2);
  }
  return toTex(c, rx, ry);
}

export function createCoalRockTex(rx = 3, ry = 2) {
  const [c, g] = makeCanvas(256, 256);
  g.fillStyle = '#191715';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 950; i++) {
    const v = 16 + Math.floor(Math.random() * 44);
    g.fillStyle = `rgb(${v + 4}, ${v}, ${v - 3})`;
    const w = 6 + Math.random() * 26;
    const h = 4 + Math.random() * 14;
    g.fillRect(Math.random() * 256, Math.random() * 256, w, h);
  }
  // Coal vein glints
  for (let i = 0; i < 120; i++) {
    g.fillStyle = `rgba(90, 96, 108, ${Math.random() * 0.16})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 10, 2 + Math.random() * 5);
  }
  return toTex(c, rx, ry);
}

export function createTimberTex(rx = 1, ry = 2) {
  const [c, g] = makeCanvas(128, 256);
  g.fillStyle = '#3b2819';
  g.fillRect(0, 0, 128, 256);
  for (let x = 0; x < 128; x += 2) {
    const d = Math.floor((Math.random() - 0.5) * 26);
    g.fillStyle = `rgb(${58 + d}, ${39 + Math.floor(d * 0.7)}, ${24 + Math.floor(d * 0.45)})`;
    g.fillRect(x, 0, 2, 256);
  }
  return toTex(c, rx, ry);
}

export function createCoalSignTex() {
  const [c, g] = makeCanvas(512, 128);
  g.fillStyle = '#4e3522';
  g.fillRect(0, 0, 512, 128);
  for (let y = 0; y < 128; y += 3) {
    g.fillStyle = `rgba(20,12,8,${Math.random() * 0.25})`;
    g.fillRect(0, y, 512, 2);
  }
  g.strokeStyle = '#1b110b';
  g.lineWidth = 6;
  g.strokeRect(4, 4, 504, 120);
  g.fillStyle = '#140c08';
  g.font = 'bold 58px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('COAL MINE', 256, 66);
  return toTex(c, 1, 1);
}

export function createNumberPlateTex(num) {
  const [c, g] = makeCanvas(128, 84);
  g.fillStyle = '#d8ccb2';
  g.fillRect(0, 0, 128, 84);
  g.strokeStyle = '#3b2c1d';
  g.lineWidth = 6;
  g.strokeRect(3, 3, 122, 78);
  g.fillStyle = '#1b1612';
  g.font = 'bold 48px Impact, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(num).padStart(2, '0'), 64, 45);
  return toTex(c, 1, 1);
}

export function createSackTex() {
  const [c, g] = makeCanvas(256, 256);
  g.fillStyle = '#74593d';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 4) {
    g.fillStyle = 'rgba(28,18,12,0.16)';
    g.fillRect(0, i, 256, 1.5);
    g.fillRect(i, 0, 1.5, 256);
  }
  g.fillStyle = '#17110d';
  g.font = 'bold 64px Impact, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('COAL', 128, 128);
  return toTex(c, 1, 1);
}

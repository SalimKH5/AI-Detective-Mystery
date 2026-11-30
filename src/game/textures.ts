import * as THREE from 'three';

// Procedural canvas textures (no image assets to load or miss).
const cache = new Map<string, THREE.CanvasTexture>();

export function canvasTexture(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

export const rainTexture = () =>
  canvasTexture('rain', 128, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0d1a2a');
    g.addColorStop(1, '#1b2f45');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(170,200,230,0.35)';
    c.lineWidth = 1;
    for (let i = 0; i < 90; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const l = 8 + Math.random() * 18;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x - 2, y + l);
      c.stroke();
    }
  });

export const checkerTexture = () => {
  const t = canvasTexture('checker', 256, 256, (c, w, h) => {
    const n = 4;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        c.fillStyle = (i + j) % 2 ? '#1c1d22' : '#3a3b42';
        c.fillRect((i * w) / n, (j * h) / n, w / n, h / n);
      }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 5);
  return t;
};

export const woodTexture = (key: string, base: string) => {
  const t = canvasTexture('wood' + key, 256, 256, (c, w, h) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
      c.fillStyle = `rgba(0,0,0,${0.08 + Math.random() * 0.12})`;
      c.fillRect(0, (i * h) / 16, w, 1.5);
      c.fillStyle = `rgba(255,220,170,${Math.random() * 0.04})`;
      c.fillRect(Math.random() * w, (i * h) / 16 + 2, 60 + Math.random() * 100, h / 16 - 4);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 4);
  return t;
};

export const clockFaceTexture = (h = 10, m = 42) =>
  canvasTexture(`clock-${h}-${m}`, 256, 256, (c, w) => {
    const r = w / 2;
    c.fillStyle = '#efe6d2';
    c.beginPath();
    c.arc(r, r, r - 4, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#2a1d12';
    c.lineWidth = 8;
    c.stroke();
    c.fillStyle = '#2a1d12';
    c.font = 'bold 30px serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      c.fillText(String(i), r + Math.cos(a) * (r - 34), r + Math.sin(a) * (r - 34));
    }
    const hand = (angle: number, len: number, width: number) => {
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(r, r);
      c.lineTo(r + Math.cos(angle - Math.PI / 2) * len, r + Math.sin(angle - Math.PI / 2) * len);
      c.stroke();
    };
    hand(((h + m / 60) / 12) * Math.PI * 2, r * 0.45, 9);
    hand((m / 60) * Math.PI * 2, r * 0.72, 5);
    // cracks
    c.strokeStyle = 'rgba(30,30,30,0.7)';
    c.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      c.beginPath();
      c.moveTo(r * 0.7, r * 0.6);
      c.lineTo(r * 0.7 + (Math.random() - 0.5) * r * 1.4, r * 0.6 + (Math.random() - 0.5) * r * 1.4);
      c.stroke();
    }
  });

export const paperTexture = (key: string, lines: string[], font = '20px "Special Elite", monospace') =>
  canvasTexture('paper' + key, 256, 340, (c, w, h) => {
    c.fillStyle = '#e8e3d8';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#2b2b2b';
    c.font = font;
    lines.forEach((l, i) => c.fillText(l, 18, 40 + i * 28));
  });

export const screenTexture = (key: string, title: string, lines: string[], color = '#7CFFB2') =>
  canvasTexture('screen' + key, 256, 160, (c, w, h) => {
    c.fillStyle = '#04100a';
    c.fillRect(0, 0, w, h);
    c.fillStyle = color;
    c.font = 'bold 16px monospace';
    c.fillText(title, 10, 22);
    c.font = '12px monospace';
    lines.forEach((l, i) => c.fillText(l, 10, 44 + i * 16));
    for (let y = 0; y < h; y += 3) {
      c.fillStyle = 'rgba(0,0,0,0.25)';
      c.fillRect(0, y, w, 1);
    }
  });

export const outlineTexture = () =>
  canvasTexture('outline', 256, 256, (c) => {
    c.clearRect(0, 0, 256, 256);
    c.strokeStyle = 'rgba(240,240,235,0.9)';
    c.lineWidth = 5;
    c.lineJoin = 'round';
    c.beginPath();
    // crude body silhouette
    c.arc(128, 40, 22, 0, Math.PI * 2);
    c.moveTo(108, 62);
    c.lineTo(60, 110);
    c.lineTo(70, 120);
    c.lineTo(105, 95);
    c.lineTo(100, 170);
    c.lineTo(85, 240);
    c.lineTo(110, 240);
    c.lineTo(128, 180);
    c.lineTo(146, 240);
    c.lineTo(171, 240);
    c.lineTo(156, 170);
    c.lineTo(151, 95);
    c.lineTo(196, 80);
    c.lineTo(200, 66);
    c.lineTo(148, 62);
    c.stroke();
  });

export const paintingTexture = (key: string, hue: number) =>
  canvasTexture('paint' + key, 256, 200, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, `hsl(${hue},35%,22%)`);
    g.addColorStop(1, `hsl(${hue + 30},40%,10%)`);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      c.fillStyle = `hsla(${hue + Math.random() * 60},40%,${20 + Math.random() * 30}%,0.25)`;
      c.beginPath();
      c.arc(Math.random() * w, Math.random() * h, 10 + Math.random() * 40, 0, Math.PI * 2);
      c.fill();
    }
  });

export const photoTexture = () =>
  canvasTexture('photo', 256, 200, (c, w, h) => {
    c.fillStyle = '#c9bfa8';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#3a3530';
    c.fillRect(10, 10, w - 20, h - 20);
    const person = (x: number, s: number, col: string) => {
      c.fillStyle = col;
      c.beginPath();
      c.arc(x, 80 - s * 10, 16 * s, 0, Math.PI * 2);
      c.fill();
      c.fillRect(x - 22 * s, 100 - s * 10, 44 * s, 100);
    };
    person(80, 1.1, '#b8ad97');
    person(140, 1, '#a89b84');
    person(205, 0.8, '#8d8270');
  });

// Procedural PBR-ish textures for the Art Deco noir look (no image files to download).
// Each texture is generated once on a canvas and cached.
import * as THREE from 'three';

const cache = new Map<string, THREE.Texture>();

function canvasTex(key: string, size: number, draw: (c: CanvasRenderingContext2D, s: number) => void, color = true, repeat?: [number, number]) {
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);
  const t = new THREE.CanvasTexture(canvas);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  cache.set(key, t);
  return t;
}

/** Deterministic pseudo-random so textures look the same on every load. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Chevron parquet ("point de Hongrie"): columns of planks at ±45°, per-plank colour
 * variation, grain along each plank and dark seams. Returns colour + roughness maps.
 * The tile is seamless; `repeat` tiles per 10 m room.
 */
export function parquet(key: string, base: [number, number, number], repeat = 6) {
  const draw = (rough: boolean) => (c: CanvasRenderingContext2D, S: number) => {
    const r = rng(key.length * 97 + (rough ? 7 : 3));
    c.fillStyle = rough ? '#5a5a5a' : `rgb(${base[0] * 0.35},${base[1] * 0.35},${base[2] * 0.35})`; // seams
    c.fillRect(0, 0, S, S);
    const cols = 4;
    const cw = S / cols;
    const sp = S / 12; // vertical spacing of planks inside a column
    for (let col = 0; col < cols; col++) {
      const dir = col % 2 ? 1 : -1;
      const x0 = col * cw;
      c.save();
      c.beginPath();
      c.rect(x0 + 1, 0, cw - 2, S);
      c.clip();
      for (let k = -14; k < 26; k++) {
        const y0 = k * sp;
        const poly = [
          [x0, y0 + 1.2],
          [x0 + cw, y0 + dir * cw + 1.2],
          [x0 + cw, y0 + dir * cw + sp - 1.2],
          [x0, y0 + sp - 1.2],
        ];
        const v = 0.74 + r() * 0.5;
        if (rough) {
          const g = Math.floor(80 + r() * 90);
          c.fillStyle = `rgb(${g},${g},${g})`;
        } else {
          c.fillStyle = `rgb(${Math.min(255, base[0] * v)},${Math.min(255, base[1] * v)},${Math.min(255, base[2] * v)})`;
        }
        c.beginPath();
        poly.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.closePath();
        c.fill();
        if (!rough) {
          c.save();
          c.clip();
          // grain parallel to the plank
          for (let g = 0; g < 9; g++) {
            const off = r() * sp;
            c.strokeStyle = `rgba(${r() > 0.45 ? '20,10,5' : '255,215,160'},${0.06 + r() * 0.14})`;
            c.lineWidth = 0.6 + r() * 1.4;
            c.beginPath();
            c.moveTo(x0, y0 + off);
            c.bezierCurveTo(x0 + cw * 0.33, y0 + off + dir * cw * 0.33 + (r() - 0.5) * 3, x0 + cw * 0.66, y0 + off + dir * cw * 0.66 + (r() - 0.5) * 3, x0 + cw, y0 + off + dir * cw);
            c.stroke();
          }
          c.restore();
        }
      }
      c.restore();
    }
  };
  const map = canvasTex(`pq-${key}`, 1024, draw(false), true, [repeat, repeat]);
  const roughnessMap = canvasTex(`pq-${key}-r`, 512, draw(true), false, [repeat, repeat]);
  return { map, roughnessMap };
}

/** Art Deco marble floor: black and ivory squares with brass inlay lines and soft veins. */
export function decoMarble(repeat = 5) {
  return canvasTex(
    'deco-marble',
    1024,
    (c, S) => {
      const r = rng(42);
      const n = 2;
      const t = S / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const dark = (i + j) % 2 === 0;
          c.fillStyle = dark ? '#16171b' : '#d9d2c3';
          c.fillRect(i * t, j * t, t, t);
          // veins
          for (let v = 0; v < 9; v++) {
            c.strokeStyle = dark ? `rgba(180,170,150,${0.08 + r() * 0.12})` : `rgba(90,80,70,${0.08 + r() * 0.14})`;
            c.lineWidth = 0.6 + r() * 2;
            c.beginPath();
            let x = i * t + r() * t;
            let y = j * t;
            c.moveTo(x, y);
            for (let s = 0; s < 8; s++) {
              x += (r() - 0.5) * t * 0.25;
              y += t / 8;
              c.lineTo(x, y);
            }
            c.stroke();
          }
        }
      // brass inlay grid + diamond at intersections
      c.strokeStyle = 'rgba(200,155,85,0.9)';
      c.lineWidth = 5;
      for (let i = 0; i <= n; i++) {
        c.beginPath();
        c.moveTo(i * t, 0);
        c.lineTo(i * t, S);
        c.moveTo(0, i * t);
        c.lineTo(S, i * t);
        c.stroke();
      }
      c.fillStyle = '#c89b55';
      for (let i = 0; i <= n; i++)
        for (let j = 0; j <= n; j++) {
          c.beginPath();
          c.moveTo(i * t, j * t - 22);
          c.lineTo(i * t + 22, j * t);
          c.lineTo(i * t, j * t + 22);
          c.lineTo(i * t - 22, j * t);
          c.closePath();
          c.fill();
        }
    },
    true,
    [repeat, repeat],
  );
}

/** Dark slate tiles for the security room. */
export function slateTiles(repeat = 6) {
  return canvasTex(
    'slate',
    512,
    (c, S) => {
      const r = rng(9);
      const n = 4;
      const t = S / n;
      c.fillStyle = '#0d0f12';
      c.fillRect(0, 0, S, S);
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const g = 38 + r() * 14;
          c.fillStyle = `rgb(${g},${g + 3},${g + 8})`;
          c.fillRect(i * t + 2, j * t + 2, t - 4, t - 4);
          for (let k = 0; k < 40; k++) {
            c.fillStyle = `rgba(255,255,255,${r() * 0.04})`;
            c.fillRect(i * t + r() * t, j * t + r() * t, 2 + r() * 6, 1 + r() * 2);
          }
        }
    },
    true,
    [repeat, repeat],
  );
}

/** Damask wallpaper: muted Art Deco fan motif on a dark ground. */
export function damask(key: string, ground: string, ink: string, repeat: [number, number] = [6, 2]) {
  return canvasTex(
    `damask-${key}`,
    512,
    (c, S) => {
      c.fillStyle = ground;
      c.fillRect(0, 0, S, S);
      const cell = S / 4;
      c.strokeStyle = ink;
      c.fillStyle = ink;
      c.lineWidth = 2.2;
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++) {
          const cx = i * cell + (j % 2 ? cell / 2 : 0);
          const cy = j * cell + cell * 0.75;
          // Art Deco fan (sunburst)
          for (let a = 0; a < 7; a++) {
            const ang = Math.PI + (a / 6) * Math.PI;
            c.beginPath();
            c.moveTo(cx, cy);
            c.lineTo(cx + Math.cos(ang) * cell * 0.42, cy + Math.sin(ang) * cell * 0.42);
            c.stroke();
          }
          c.beginPath();
          c.arc(cx, cy, cell * 0.42, Math.PI, Math.PI * 2);
          c.stroke();
          c.beginPath();
          c.arc(cx, cy, cell * 0.28, Math.PI, Math.PI * 2);
          c.stroke();
          c.beginPath();
          c.arc(cx, cy, 3.5, 0, Math.PI * 2);
          c.fill();
        }
      // subtle paper noise
      const r = rng(key.length + 11);
      for (let k = 0; k < 1800; k++) {
        c.fillStyle = `rgba(${r() > 0.5 ? 255 : 0},${r() > 0.5 ? 255 : 0},${r() > 0.5 ? 255 : 0},0.03)`;
        c.fillRect(r() * S, r() * S, 1.5, 1.5);
      }
    },
    true,
    repeat,
  );
}

/** Persian-style burgundy carpet with border, medallion and fringes (alpha). */
export function carpet(key: string, w: number, h: number, main = '#5a1520', accent = '#c89b55', dark = '#1c0b0e') {
  const ratio = w / h;
  return canvasTex(
    `carpet-${key}`,
    1024,
    (c, S) => {
      const r = rng(key.length * 13);
      const W = S;
      const H = S;
      c.clearRect(0, 0, W, H);
      const fr = 0.035 * H; // fringe length
      // body
      c.fillStyle = main;
      c.fillRect(0, fr, W, H - fr * 2);
      // fabric weave noise
      for (let k = 0; k < 9000; k++) {
        c.fillStyle = `rgba(${r() > 0.5 ? '255,200,180' : '0,0,0'},${0.025 + r() * 0.04})`;
        c.fillRect(r() * W, fr + r() * (H - fr * 2), 2, 2);
      }
      // borders
      const b1 = W * 0.06;
      c.strokeStyle = dark;
      c.lineWidth = b1;
      c.strokeRect(b1 / 2, fr + b1 / 2, W - b1, H - fr * 2 - b1);
      c.strokeStyle = accent;
      c.lineWidth = 4;
      c.strokeRect(b1, fr + b1, W - b1 * 2, H - fr * 2 - b1 * 2);
      c.strokeRect(b1 * 0.35, fr + b1 * 0.35, W - b1 * 0.7, H - fr * 2 - b1 * 0.7);
      // border motif: small diamonds
      c.fillStyle = accent;
      const step = 34;
      for (let x = b1; x < W - b1; x += step) {
        for (const y of [fr + b1 / 2, H - fr - b1 / 2]) {
          c.beginPath();
          c.moveTo(x, y - 7);
          c.lineTo(x + 7, y);
          c.lineTo(x, y + 7);
          c.lineTo(x - 7, y);
          c.fill();
        }
      }
      for (let y = fr + b1; y < H - fr - b1; y += step / ratio) {
        for (const x of [b1 / 2, W - b1 / 2]) {
          c.beginPath();
          c.moveTo(x, y - 7);
          c.lineTo(x + 7, y);
          c.lineTo(x, y + 7);
          c.lineTo(x - 7, y);
          c.fill();
        }
      }
      // central medallion
      const cx = W / 2;
      const cy = H / 2;
      c.save();
      c.translate(cx, cy);
      c.scale(1, ratio);
      c.fillStyle = dark;
      c.beginPath();
      c.ellipse(0, 0, W * 0.2, W * 0.2, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = accent;
      c.lineWidth = 3;
      for (let k = 0; k < 16; k++) {
        c.rotate(Math.PI / 8);
        c.beginPath();
        c.moveTo(0, W * 0.05);
        c.quadraticCurveTo(W * 0.05, W * 0.12, 0, W * 0.19);
        c.quadraticCurveTo(-W * 0.05, W * 0.12, 0, W * 0.05);
        c.stroke();
      }
      c.beginPath();
      c.arc(0, 0, W * 0.04, 0, Math.PI * 2);
      c.fillStyle = accent;
      c.fill();
      c.restore();
      // corner fans
      c.strokeStyle = accent;
      c.lineWidth = 2.5;
      for (const [x, y, a] of [
        [b1 * 1.4, fr + b1 * 1.4, 0],
        [W - b1 * 1.4, fr + b1 * 1.4, Math.PI / 2],
        [W - b1 * 1.4, H - fr - b1 * 1.4, Math.PI],
        [b1 * 1.4, H - fr - b1 * 1.4, -Math.PI / 2],
      ] as const) {
        for (let k = 0; k < 5; k++) {
          c.beginPath();
          c.arc(x, y, 30 + k * 12, a, a + Math.PI / 2);
          c.stroke();
        }
      }
      // fringes (short ends)
      c.strokeStyle = '#d8cdb3';
      c.lineWidth = 2;
      for (let x = 4; x < W; x += 7) {
        c.beginPath();
        c.moveTo(x, fr);
        c.lineTo(x + (r() - 0.5) * 3, fr * 0.1);
        c.moveTo(x, H - fr);
        c.lineTo(x + (r() - 0.5) * 3, H - fr * 0.1);
        c.stroke();
      }
    },
    true,
  );
}

/** Mahogany / walnut wood grain for furniture (tileable vertically). */
export function woodGrain(key: string, base: string, dark: string) {
  return canvasTex(
    `grain-${key}`,
    512,
    (c, S) => {
      const r = rng(key.length * 31);
      c.fillStyle = base;
      c.fillRect(0, 0, S, S);
      for (let i = 0; i < 160; i++) {
        c.strokeStyle = i % 3 === 0 ? dark : `rgba(0,0,0,${0.05 + r() * 0.12})`;
        c.globalAlpha = i % 3 === 0 ? 0.25 + r() * 0.2 : 1;
        c.lineWidth = 0.6 + r() * 2.4;
        c.beginPath();
        const y0 = r() * S;
        c.moveTo(0, y0);
        for (let x = 0; x <= S; x += 32) c.lineTo(x, y0 + Math.sin(x / 60 + i) * 6 + (r() - 0.5) * 3);
        c.stroke();
      }
      c.globalAlpha = 1;
      // a couple of knots
      for (let k = 0; k < 2; k++) {
        const x = r() * S;
        const y = r() * S;
        for (let ring = 1; ring < 7; ring++) {
          c.strokeStyle = `rgba(0,0,0,${0.18 - ring * 0.02})`;
          c.beginPath();
          c.ellipse(x, y, ring * 5, ring * 2.2, 0, 0, Math.PI * 2);
          c.stroke();
        }
      }
    },
    true,
    [1, 1],
  );
}

/** Soft fabric noise (velvet / wool) used as a bump-like roughness variation. */
export function fabricNoise(key: string) {
  return canvasTex(
    `fabric-${key}`,
    256,
    (c, S) => {
      const r = rng(key.length * 7 + 1);
      c.fillStyle = '#9a9a9a';
      c.fillRect(0, 0, S, S);
      for (let k = 0; k < 6000; k++) {
        const g = Math.floor(110 + r() * 110);
        c.fillStyle = `rgb(${g},${g},${g})`;
        c.fillRect(r() * S, r() * S, 1, 1 + r() * 2);
      }
    },
    false,
    [4, 4],
  );
}
